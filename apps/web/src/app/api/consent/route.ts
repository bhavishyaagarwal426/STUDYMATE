import { createHash, randomBytes } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { email, locales } from '@studymate/core/account';
import { account } from '@/server/account';
import { api, ApiError, body, protect, origin } from '@/server/http';
import { rateLimit } from '@/server/rate-limit';
function admin() { if (!process.env.SUPABASE_SERVICE_ROLE_KEY)
    throw new ApiError(503, 'notConfigured'); return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } }); }
export async function POST(request: Request) {
    return api(async () => {
        protect(request);
        await rateLimit(request, 'auth');
        const raw = await body(request);
        if (raw.action === 'approve' || raw.action === 'revoke') {
            const parsed = (raw.action === 'approve' ? z.object({ token: z.string().regex(/^[a-f0-9]{64}$/), adult: z.literal(true), responsible: z.literal(true), permission: z.literal(true) }) : z.object({ token: z.string().regex(/^[a-f0-9]{64}$/) })).parse(raw);
            const { data, error } = await admin().rpc(raw.action === 'approve' ? 'approve_guardian' : 'revoke_guardian', { p_hash: createHash('sha256').update(parsed.token).digest('hex') });
            if (error || !data)
                throw new ApiError(410, 'consentExpired');
            return { message: raw.action === 'approve' ? 'consentApproved' : 'consentRevoked' };
        }
        const { user, record } = await account(false);
        if (record.age_years === null || record.consent_status !== 'pending')
            throw new ApiError(409, 'invalidInput');
        const guardian = email.parse(raw.guardianEmail);
        if (guardian === user.email?.toLowerCase())
            throw new ApiError(422, 'guardianRequired');
        if (!process.env.RESEND_API_KEY || !process.env.MAIL_FROM)
            throw new ApiError(503, 'emailNotConfigured');
        const locale = z.enum(locales).catch('en').parse(raw.locale), token = randomBytes(32).toString('hex'), db = admin();
        const { error } = await db.from('guardian_consents').insert({ user_id: user.id, guardian_email: guardian, token_hash: createHash('sha256').update(token).digest('hex'), expires_at: new Date(Date.now() + 86400000).toISOString() });
        if (error)
            throw new ApiError(500, 'tryAgain');
        const link = `${origin()}/${locale}/guardian#${token}`;
        const sent = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: process.env.MAIL_FROM, to: guardian, subject: 'StudyMate AI: guardian permission request', text: `A student asked for permission to use StudyMate AI. If you are their parent or legal guardian, review the request at ${link}\nThis link expires in 24 hours. Do not forward it. If you did not expect this request, ignore it. No profile or learning access is enabled until approval.` }), signal: AbortSignal.timeout(10000) });
        if (!sent.ok) {
            await db.from('guardian_consents').delete().eq('token_hash', createHash('sha256').update(token).digest('hex'));
            throw new ApiError(503, 'emailNotConfigured');
        }
        return { message: 'guardianSent' };
    });
}
