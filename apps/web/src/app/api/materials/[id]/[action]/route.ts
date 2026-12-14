import { z } from 'zod';
import { api, ApiError, body, protect } from '@/server/http';
import { rateLimit } from '@/server/rate-limit';
import { ownedMaterial, storageAdmin, bucket } from '@/server/materials';
type Context = {
    params: Promise<{
        id: string;
        action: string;
    }>;
};
export async function GET(request: Request, { params }: Context) {
    return api(async () => {
        const { id, action } = await params;
        const { material, user } = await ownedMaterial(id);
        await rateLimit(request, 'material-poll', user.id);
        if (action === 'status')
            return { id, status: material.status, title: material.title, error: material.error, confirmed: material.confirmed, kind: material.kind, tool: material.tool, createdAt: material.created_at, updatedAt: material.updated_at };
        if (action === 'structure') {
            if (material.status !== 'ready')
                throw new ApiError(409, 'notReady');
            return material.structure;
        }
        if (action === 'source') {
            if (material.status !== 'ready' || !material.file_path)
                throw new ApiError(409, 'notReady');
            const { data, error } = await storageAdmin().storage.from(bucket).createSignedUrl(material.file_path, 60, { download: true });
            if (error || !data)
                throw new ApiError(503, 'tryAgain');
            return { url: data.signedUrl };
        }
        throw new ApiError(404, 'notFoundTitle');
    });
}
export async function POST(request: Request, { params }: Context) {
    return api(async () => {
        protect(request);
        const { id, action } = await params;
        const { db, user } = await ownedMaterial(id);
        await rateLimit(request, 'material-write', user.id);
        let error;
        if (action === 'commit')
            ({ error } = await db.rpc('commit_material_upload', { p_id: id }));
        else if (action === 'cancel' || action === 'delete')
            ({ error } = await db.rpc('change_material', { p_id: id, p_action: action }));
        else if (action === 'confirm') {
            const parsed = z.object({ title: z.string().trim().min(1).max(160), sections: z.array(z.object({ id: z.string().max(80), title: z.string().trim().min(1).max(160), pageStart: z.number().int().positive().max(500), pageEnd: z.number().int().positive().max(500) }).strict()).max(100) }).strict().parse(await body(request, 131072));
            ({ error } = await db.rpc('confirm_material', { p_id: id, p_title: parsed.title, p_sections: parsed.sections }));
        }
        else
            throw new ApiError(404, 'notFoundTitle');
        if (error)
            throw new ApiError(409, 'materialActionFailed');
        return { ok: true };
    });
}
