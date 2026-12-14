import { uploadSchema } from '@studymate/core/material';
import { account } from '@/server/account';
import { api, ApiError, body, protect } from '@/server/http';
import { rateLimit } from '@/server/rate-limit';
import { idempotency, storageAdmin, bucket } from '@/server/materials';
export async function POST(request: Request) {
    return api(async () => {
        protect(request);
        const { db, user } = await account();
        await rateLimit(request, 'material-write', user.id);
        const parsed = uploadSchema.parse(await body(request)), extension = parsed.name.split('.').pop()!.toLowerCase();
        const kind = extension === 'pdf' ? 'pdf' : ['png', 'jpg', 'jpeg', 'webp'].includes(extension) ? 'image' : 'document';
        const { data: id, error } = await db.rpc('create_material', { p_key: idempotency(request), p_tool: parsed.tool, p_kind: kind, p_title: parsed.name.slice(0, 160), p_input: '', p_options: parsed.options, p_extension: extension, p_size: parsed.size });
        if (error)
            throw new ApiError(409, 'materialQuota');
        const { data: material, error: readError } = await db.from('materials').select('file_path,status,declared_size').eq('id', id).single();
        if (readError || !material || !material.file_path)
            throw new ApiError(409, 'idempotencyConflict');
        if (material.status !== 'awaiting_upload')
            return { id, uploaded: true };
        if (Number(material.declared_size) !== parsed.size)
            throw new ApiError(409, 'idempotencyConflict');
        const admin = storageAdmin();
        const { data: existing, error: listError } = await admin.storage.from(bucket).list(user.id, { search: material.file_path.split('/').pop(), limit: 2 });
        if (listError)
            throw new ApiError(503, 'uploadUnavailable');
        if (existing?.some(item => item.name === material.file_path.split('/').pop())) {
            const { error: commitError } = await db.rpc('commit_material_upload', { p_id: id });
            if (commitError)
                throw new ApiError(409, 'materialActionFailed');
            return { id, uploaded: true };
        }
        const { data, error: signError } = await admin.storage.from(bucket).createSignedUploadUrl(material.file_path, { upsert: false });
        if (signError || !data)
            throw new ApiError(503, 'uploadUnavailable');
        return { id, signedUrl: data.signedUrl, publicKey: process.env.SUPABASE_ANON_KEY };
    });
}
