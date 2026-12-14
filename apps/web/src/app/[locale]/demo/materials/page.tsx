import { getTranslations } from 'next-intl/server';
import { MaterialInput } from '@/components/material-input';
export default async function Page() {
    const t = await getTranslations();
    return <main id="main" className="page-width material-page"><div className="account-heading"><span className="eyebrow">{t('materialPreview')}</span><h1>{t('bringWhatYouHave')}</h1></div><MaterialInput tool="learn" demo/></main>;
}
