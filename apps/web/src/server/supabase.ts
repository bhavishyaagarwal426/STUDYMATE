import 'server-only';
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
export function configured() { return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY && process.env.APP_ORIGIN); }
export async function supabase() {
    if (!configured())
        throw new Error('AUTH_NOT_CONFIGURED');
    const jar = await cookies();
    return createServerClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
        cookieOptions: { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/' },
        cookies: { getAll: () => jar.getAll(), setAll: values => {
                // Server components cannot mutate cookies; API handlers and the proxy refresh them.
                try {
                    values.forEach(({ name, value, options }) => jar.set(name, value, options));
                }
                catch { /* Read-only render. */ }
            } }
    });
}
