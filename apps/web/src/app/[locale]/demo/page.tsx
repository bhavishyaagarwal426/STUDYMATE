import {getTranslations, setRequestLocale} from 'next-intl/server';
import {ArrowLeft, BookOpen} from 'lucide-react';
import {Link} from '@/i18n/navigation';
import {DemoOutline, LessonDemo} from '@/components/lesson-demo';

export default async function DemoPage({params}: {params: Promise<{locale: string}>}) {
  const {locale} = await params; setRequestLocale(locale);
  const t = await getTranslations();
  return <main id="main" className="page-width demo-page" lang={locale === 'hi' ? 'hi' : 'en'}><Link href="/" className="back-link"><ArrowLeft size={16} className="rtl-flip" aria-hidden="true" />{t('backHome')}</Link>
    <div className="demo-page-heading"><div><span className="eyebrow"><BookOpen size={15} aria-hidden="true" />{t('interactiveDemo')}</span><h1>{t('learnOneIdea')}</h1><p className="muted mt-3">{t('demoIntro')}</p></div><span className="small-label">{t('noAccount')}</span></div>
    <div className="lesson-layout"><DemoOutline /><LessonDemo /></div>
    <p className="demo-disclaimer">{t('demoLimitations')}</p>
  </main>;
}
