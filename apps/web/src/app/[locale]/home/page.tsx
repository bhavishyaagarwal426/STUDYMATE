import { redirect } from 'next/navigation';
import { loadProfile } from '@/server/load-profile';
import { Dashboard } from '@/components/dashboard';
export const dynamic = 'force-dynamic';
export default async function Page({ params }: {
    params: Promise<{
        locale: string;
    }>;
}) {
    const { locale } = await params, { profile, record } = await loadProfile(locale);
    if (record.onboarding_step < 6)
        redirect(`/${locale}/onboarding`);
    return <main id="main" className="page-width dashboard-page"><Dashboard name={profile.about.nickname || profile.about.name} dailyGoal={profile.study.dailyGoal}/></main>;
}
