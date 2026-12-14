import {getTranslations} from 'next-intl/server';
import {Link} from '@/i18n/navigation';

export default async function NotFound() {
  const t = await getTranslations();
  return <main id="main" className="page-width section-block"><span className="eyebrow">404</span><h1 className="mt-4">{t('notFoundTitle')}</h1><p className="muted mt-4 mb-6">{t('notFoundText')}</p><Link href="/" className="button button-primary">{t('backHome')}</Link></main>;
}
