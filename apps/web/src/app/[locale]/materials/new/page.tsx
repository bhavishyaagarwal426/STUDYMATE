import { getTranslations } from 'next-intl/server';
import { loadProfile } from '@/server/load-profile';
import { MaterialInput } from '@/components/material-input';
import { tools, type Tool } from '@studymate/core/material';
import { Link } from '@/i18n/navigation';
export const dynamic = 'force-dynamic';
export default async function Page({ params, searchParams }: {
    params: Promise<{
        locale: string;
    }>;
    searchParams: Promise<{
        tool?: string;
    }>;
}) {
    const { locale } = await params, query = await searchParams, { profile } = await loadProfile(locale), t = await getTranslations();
    const tool: Tool = tools.find(value => value === query.tool) || 'learn';
    return <main id="main" className="page-width material-page"><Link className="back-link" href="/home">{t('backToDashboard')}</Link><div className="account-heading"><span className="eyebrow">{t(`toolName_${tool}`)}</span><h1>{t('bringWhatYouHave')}</h1></div><MaterialInput tool={tool} language={profile.language.teachingLanguage}/></main>;
}
