import 'server-only';
import { redirect } from 'next/navigation';
import { account } from './account';
import { emptyProfile, aboutSchema, educationSchema, languageSchema, referralSchema, studySchema, type Profile } from '@studymate/core/account';
export async function loadProfile(locale: string) {
    const session = await account(false).catch(() => null);
    if (!session)
        redirect(`/${locale}/account`);
    const { db, record } = session;
    if (record.age_years === null || record.consent_status !== 'approved')
        redirect(`/${locale}/account`);
    const [p, r] = await Promise.all([db.from('profiles').select('education,languages,study').single(), db.from('referral_sources').select('*').single()]);
    if (p.error || r.error)
        throw new Error('PROFILE_UNAVAILABLE');
    const about = aboutSchema.safeParse({ name: record.name, nickname: record.nickname, gender: record.gender, avatar: record.avatar });
    const profile: Profile = { about: about.success ? about.data : emptyProfile.about,
        education: educationSchema.parse(p.data.education), language: languageSchema.parse(p.data.languages),
        referral: referralSchema.parse({ source: r.data.source, detail: r.data.detail, code: r.data.referral_code_used }), study: studySchema.parse(p.data.study) };
    return { profile, record };
}
