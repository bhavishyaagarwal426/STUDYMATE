import { z } from 'zod';
import { email, password, locales, signupSchema } from '@studymate/core/account';
import { supabase } from '@/server/supabase';
import { api, ApiError, body, protect, origin } from '@/server/http';
import { rateLimit } from '@/server/rate-limit';
import { account } from '@/server/account';
export async function POST(request: Request, { params }: {
    params: Promise<{
        action: string;
    }>;
}) {
    return api(async () => {
        protect(request);
        await rateLimit(request, 'auth');
        const { action } = await params;
        const raw = await body(request);
        const locale = z.enum(locales).catch('en').parse(raw.locale);
        const db = await supabase();
        const captchaToken = z.string().max(4096).optional().parse(raw.captchaToken);
        if (process.env.NODE_ENV === 'production' && ['signup', 'login', 'forgot'].includes(action) && !process.env.TURNSTILE_SITE_KEY)
            throw new ApiError(503, 'notConfigured');
        if (['signup', 'login', 'forgot'].includes(action) && process.env.TURNSTILE_SITE_KEY && !captchaToken)
            throw new ApiError(422, 'captchaRequired');
        if (action === 'signup') {
            const { locale: _locale, captchaToken: _captcha, ...input } = raw;
            void _locale;
            void _captcha;
            const parsed = signupSchema.parse(input);
            const { error } = await db.auth.signUp({ email: parsed.email, password: parsed.password, options: { emailRedirectTo: `${origin()}/api/auth/callback?locale=${locale}`, captchaToken } });
            if (error)
                throw new ApiError(400, 'signupFailed');
            return { message: 'checkEmail' };
        }
        if (action === 'login') {
            const parsed = z.object({ email, password: z.string().min(1).max(128) }).parse(raw);
            const { error } = await db.auth.signInWithPassword({ ...parsed, options: { captchaToken } });
            if (error)
                throw new ApiError(401, 'loginFailed');
            return { redirect: `/${locale}/account` };
        }
        if (action === 'google') {
            const { data, error } = await db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${origin()}/api/auth/callback?locale=${locale}` } });
            if (error || !data.url)
                throw new ApiError(400, 'tryAgain');
            return { redirect: data.url };
        }
        if (action === 'forgot') {
            const parsed = email.parse(raw.email);
            await db.auth.resetPasswordForEmail(parsed, { redirectTo: `${origin()}/api/auth/callback?locale=${locale}&recovery=1`, captchaToken });
            // Intentionally return the same message for existing and unknown addresses.
            return { message: 'recoverySent' };
        }
        if (action === 'reset') {
            const { user } = await account(false);
            void user;
            const { error } = await db.auth.updateUser({ password: password.parse(raw.password) });
            if (error)
                throw new ApiError(400, 'tryAgain');
            await db.auth.signOut({ scope: 'global' });
            return { redirect: `/${locale}/account` };
        }
        if (action === 'declare-age') {
            await account(false);
            const parsed = z.object({ age: z.number().int().min(5).max(120), terms: z.literal(true) }).parse(raw);
            const { error } = await db.rpc('declare_age', { p_age: parsed.age });
            if (error)
                throw new ApiError(409, 'ageAlreadyDeclared');
            return { redirect: `/${locale}/account` };
        }
        if (action === 'logout') {
            await db.auth.signOut();
            return { redirect: `/${locale}/account` };
        }
        if (action === 'refresh') {
            const { error } = await db.auth.refreshSession();
            if (error)
                throw new ApiError(401, 'signInRequired');
            return { ok: true };
        }
        throw new ApiError(404, 'notFoundTitle');
    });
}
