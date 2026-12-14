import createMiddleware from 'next-intl/middleware';
import { routing } from './src/i18n/routing';
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import type { NextRequest } from 'next/server';
const intl = createMiddleware(routing);
export default async function proxy(request: NextRequest) {
    const updates: Array<{
        name: string;
        value: string;
        options?: CookieOptions;
    }> = [];
    const signedIn = request.cookies.getAll().some(cookie => cookie.name.startsWith('sb-') && cookie.name.includes('auth-token'));
    if (signedIn && process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY) {
        const client = createServerClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, {
            cookieOptions: { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/' },
            cookies: { getAll: () => request.cookies.getAll(), setAll: values => { values.forEach(cookie => { request.cookies.set(cookie.name, cookie.value); updates.push(cookie); }); } }
        });
        await client.auth.getUser();
    }
    const response = intl(request);
    updates.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
    if (signedIn)
        response.headers.set('Cache-Control', 'private, no-store');
    return response;
}
export const config = { matcher: ['/((?!api|_next|_vercel|.*\\..*).*)'] };
