import 'server-only';
import { supabase } from './supabase';
import { ApiError } from './http';
export async function account(requireConsent = true) {
    const db = await supabase();
    const { data: { user }, error } = await db.auth.getUser();
    if (error || !user)
        throw new ApiError(401, 'signInRequired');
    const { data: record, error: readError } = await db.from('users').select('*').eq('id', user.id).is('deleted_at', null).single();
    if (readError || !record)
        throw new ApiError(403, 'accountUnavailable');
    if (requireConsent && record.consent_status !== 'approved')
        throw new ApiError(403, 'consentRequired');
    return { db, user, record };
}
