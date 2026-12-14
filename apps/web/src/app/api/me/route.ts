import { aboutSchema } from '@studymate/core/account';
import { account } from '@/server/account';
import { api, ApiError, protect, body } from '@/server/http';
import { rateLimit } from '@/server/rate-limit';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
export async function GET() {
    return api(async () => {
        const { db, record } = await account();
        const [profile, referral] = await Promise.all([db.from('profiles').select('education,languages,study').single(), db.from('referral_sources').select('source,detail,referral_code_used').single()]);
        if (profile.error || referral.error)
            throw new ApiError(500, 'tryAgain');
        return { user: record, profile: profile.data, referral: referral.data };
    });
}
export async function DELETE(request: Request) {
    return api(async () => {
        protect(request);
        const { db, user } = await account(false);
        await rateLimit(request, 'profile', user.id);
        z.object({ confirmation: z.literal('DELETE') }).parse(await body(request));
        if (!user.last_sign_in_at || Date.now() - Date.parse(user.last_sign_in_at) > 300000)
            throw new ApiError(403, 'recentLoginRequired');
        if (!process.env.SUPABASE_SERVICE_ROLE_KEY)
            throw new ApiError(503, 'notConfigured');
        const admin = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
        const { error } = await admin.auth.admin.deleteUser(user.id);
        if (error)
            throw new ApiError(500, 'tryAgain');
        await db.auth.signOut();
        return { ok: true };
    });
}
export async function PATCH(request: Request) {
    return api(async () => {
        protect(request);
        const { db, user } = await account();
        await rateLimit(request, 'profile', user.id);
        const parsed = aboutSchema.parse(await body(request));
        const { error } = await db.rpc('save_onboarding', { p_step: 1, p_data: parsed });
        if (error)
            throw new ApiError(409, 'saveFailed');
        return { ok: true };
    });
}
