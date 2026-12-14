import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { account } from './account';
import { ApiError, body, protect } from './http';
import { materialSchema } from '@studymate/core/material';
import { rateLimit } from './rate-limit';
export const bucket = 'materials-quarantine';
export const listColumns = 'id,tool,kind,title,status,error,created_at,updated_at,confirmed,declared_size';
export function storageAdmin() {
    if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.SUPABASE_URL)
        throw new ApiError(503, 'notConfigured');
    return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
}
export function idempotency(request: Request) { return z.string().uuid().parse(request.headers.get('Idempotency-Key')); }
export async function ownedMaterial(id: string) {
    z.string().uuid().parse(id);
    const session = await account();
    const { data, error } = await session.db.from('materials').select('*').eq('id', id).eq('user_id', session.user.id).is('deleted_at', null).single();
    if (error || !data)
        throw new ApiError(404, 'materialNotFound');
    return { ...session, material: data };
}
export async function createMaterialRequest(request: Request, kind?: 'text' | 'topic' | 'url') {
    protect(request);
    const { db, user } = await account();
    await rateLimit(request, 'material-write', user.id);
    const raw = await body(request, 65536), parsed = materialSchema.parse(kind ? { ...raw, kind } : raw);
    const { data, error } = await db.rpc('create_material', { p_key: idempotency(request), p_tool: parsed.tool, p_kind: parsed.kind, p_title: parsed.title, p_input: parsed.input, p_options: parsed.options });
    if (error)
        throw new ApiError(409, 'materialQuota');
    return { id: data };
}
