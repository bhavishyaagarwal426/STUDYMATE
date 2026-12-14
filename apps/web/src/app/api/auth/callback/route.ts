import { NextResponse } from 'next/server';
import { supabase } from '@/server/supabase';
import { origin } from '@/server/http';
import { locales } from '@studymate/core/account';
export async function GET(request: Request) {
    const url = new URL(request.url);
    const requested = url.searchParams.get('locale');
    const locale = locales.find(value => value === requested) || 'en';
    const db = await supabase();
    const code = url.searchParams.get('code'), hash = url.searchParams.get('token_hash');
    const { error } = code ? await db.auth.exchangeCodeForSession(code) : hash ? await db.auth.verifyOtp({ token_hash: hash, type: 'email' }) : { error: true };
    const destination = error ? `/${locale}/account?notice=verificationFailed` : url.searchParams.get('recovery') === '1' ? `/${locale}/account?mode=reset` : `/${locale}/account`;
    return NextResponse.redirect(new URL(destination, origin()), { headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
}
