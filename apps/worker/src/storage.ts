import { createClient } from '@supabase/supabase-js';
export const bucket = 'materials-quarantine';
export function service() {
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY)
        throw new Error('Worker Supabase credentials are missing.');
    return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.any([AbortSignal.timeout(60000), ...(init?.signal ? [init.signal] : [])]) }) } });
}
export async function cleanStorage() {
    const db = service(), now = new Date().toISOString();
    const { data: items, error } = await db.from('storage_cleanup').select('*').lte('available_at', now).limit(20);
    if (error)
        throw new Error('cleanupUnavailable');
    for (const item of items || []) {
        const { error: removeError } = await db.storage.from(bucket).remove([item.object_path]);
        if (removeError)
            continue;
        if (Date.parse(item.final_after) <= Date.now())
            await db.from('storage_cleanup').delete().eq('id', item.id);
        else
            await db.from('storage_cleanup').update({ available_at: new Date(Date.now() + 300000).toISOString() }).eq('id', item.id);
    }
    // Abandoned reservations remain visible as actionable failures and are also cleaned.
    const { data: expired } = await db.from('materials').select('id,file_path').eq('status', 'awaiting_upload').lt('created_at', new Date(Date.now() - 7200000).toISOString()).limit(20);
    for (const row of expired || []) {
        const { data: changed } = await db.from('materials').update({ status: 'failed', error: 'uploadExpired', updated_at: now }).eq('id', row.id).eq('status', 'awaiting_upload').select('id');
        if (changed?.length && row.file_path)
            await db.from('storage_cleanup').insert({ object_path: row.file_path });
    }
}
