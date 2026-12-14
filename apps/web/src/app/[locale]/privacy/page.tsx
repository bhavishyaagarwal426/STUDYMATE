import {getTranslations} from 'next-intl/server';
export default async function Page(){const t=await getTranslations();return <main id="main" className="page-width section-block"><article className="reading"><h1 className="text-3xl">{t('privacyHeading')}</h1><p className="mt-6">{t('privacyBody')}</p></article></main>;}
