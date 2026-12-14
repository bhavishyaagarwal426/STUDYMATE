import {getTranslations} from 'next-intl/server';
import {ArrowRight, ArrowUpRight, BookOpen, Check, ChevronDown, FileText, GraduationCap, Heart, Languages, Leaf, Lightbulb, ListChecks, LockKeyhole, Play, ScanText, Sparkles, Target, Upload, WandSparkles} from 'lucide-react';
import {Link} from '@/i18n/navigation';
import {languageNames, routing} from '@/i18n/routing';
import {Button} from '@studymate/ui/button';
import {LessonDemo} from './lesson-demo';

const toolIcons = [BookOpen, Target, FileText, Lightbulb, ListChecks];
const stepIcons = [Upload, WandSparkles, GraduationCap];
const inputFormats = [{icon: FileText, label: 'pdfs'}, {icon: ScanText, label: 'photos'}, {icon: BookOpen, label: 'articles'}, {icon: Play, label: 'videos'}, {icon: Lightbulb, label: 'anyTopic'}];

export async function Landing({locale}: {locale: string}) {
  const t = await getTranslations();
  return <>
    <main id="main">
      {locale !== 'en' && locale !== 'hi' && <div className="translation-notice page-width" role="status">{t('translationPreview')}</div>}
      <section className="page-width hero">
        <div className="hero-copy">
          <div className="hero-badge"><span className="badge-dot" />{t('heroBadge')}</div>
          <h1>{t('heroTitle')}<br /><span>{t('heroTitleAccent')}</span><svg className="title-underline" viewBox="0 0 350 15" aria-hidden="true"><path d="M4 10 Q170 -1 345 8" /></svg></h1>
          <p className="hero-description">{t('heroDescription')}</p>
          <div className="hero-actions"><Button asChild><Link href="/account">{t('getStartedFree')}<ArrowUpRight size={18} aria-hidden="true" /></Link></Button><Button asChild variant="secondary"><Link href="/demo"><Play size={16} aria-hidden="true" />{t('seeDemo')}</Link></Button></div>
          <p className="hero-note"><Check size={14} aria-hidden="true" />{t('noCard')}<span aria-hidden="true">·</span>{t('yourPace')}</p>
          <div className="hero-social"><div className="learner-avatars" aria-hidden="true"><span>अ</span><span>A</span><span>ক</span><span>அ</span></div><p><strong>{t('madeForLearners')}</strong><br /><span>{t('acrossLanguages')}</span></p></div>
        </div>
        <div className="hero-demo-wrap"><div className="demo-caption"><Sparkles size={15} aria-hidden="true" />{t('littlePreview')}<span aria-hidden="true">↴</span></div><LessonDemo compact />
          <div className="floating-note"><span className="floating-icon"><Leaf size={19} aria-hidden="true" /></span><span><strong>{t('smallSteps')}</strong><span>{t('bigUnderstanding')}</span></span><Check size={17} aria-hidden="true" /></div>
        </div>
      </section>
      <section className="format-strip" aria-label={t('supportedInputs')}><div className="page-width"><span>{t('bringMaterial')}</span><div>{inputFormats.map(({icon: Icon, label}) => <span key={label}><Icon size={18} aria-hidden="true" />{t(label)}</span>)}</div></div></section>

      <section id="how-it-works" className="page-width section-block">
        <div className="section-heading"><span className="eyebrow">{t('lessOverwhelm')}</span><h2>{t('howHeading')}</h2><p>{t('howDescription')}</p></div>
        <div className="steps-grid">{stepIcons.map((Icon,index) => <article key={index} className="how-card"><div className="how-top"><span className={`step-icon step-icon-${index}`}><Icon size={24} strokeWidth={1.6} aria-hidden="true" /></span><span className="step-number">0{index + 1}</span></div><h3>{t(`how${index + 1}Title`)}</h3><p>{t(`how${index + 1}Text`)}</p></article>)}</div>
      </section>

      <section id="tools" className="tools-section"><div className="page-width section-block"><div className="section-row"><div><span className="eyebrow">{t('studyToolkit')}</span><h2>{t('toolsHeading')}</h2><p className="muted mt-3">{t('toolsDescription')}</p></div><span className="small-label"><Sparkles size={15} aria-hidden="true" />{t('fiveTools')}</span></div>
        <div className="tools-grid">{toolIcons.map((Icon,index) => <Link href="/demo" key={index} className="tool-card"><span className={`tool-icon tool-icon-${index}`}><Icon size={23} strokeWidth={1.7} aria-hidden="true" /></span><h3>{t(`tool${index}Title`)}</h3><p>{t(`tool${index}Text`)}</p><span className="tool-link">{t('previewTool')}<ArrowUpRight size={17} aria-hidden="true" /></span></Link>)}</div>
      </div></section>

      <section className="page-width language-section section-block"><div className="language-copy"><span className="eyebrow"><Languages size={16} aria-hidden="true" />{t('languageEyebrow')}</span><h2>{t('languageHeading')}</h2><p>{t('languageDescription')}</p><span className="small-label"><Heart size={15} aria-hidden="true" />{t('indiaFirst')}</span></div><div className="language-cloud">{Object.entries(languageNames).map(([code,name]) => <Link key={code} href="/" locale={code as (typeof routing.locales)[number]} lang={code} className="language-chip">{name}{code === locale && <Check size={14} aria-hidden="true" />}</Link>)}</div></section>

      <section className="page-width values-strip" aria-label={t('ourPromise')}><div><LockKeyhole size={20} aria-hidden="true" /><span>{t('privateMaterials')}</span></div><div><Heart size={20} aria-hidden="true" /><span>{t('noPressure')}</span></div><div><Languages size={20} aria-hidden="true" /><span>{t('languageChoice')}</span></div></section>

      <section className="page-width section-block"><div className="section-heading"><span className="eyebrow">{t('learningMoments')}</span><h2>{t('testimonialHeading')}</h2><p>{t('testimonialDisclosure')}</p></div><div className="quotes-grid">{[0,1,2].map(i => <figure key={i} className="quote-card"><span className="quote-mark" aria-hidden="true">“</span><blockquote>{t(`quote${i}`)}</blockquote><figcaption><span className="quote-avatar" aria-hidden="true">{['A','S','M'][i]}</span><span><strong>{t(`quote${i}Name`)}</strong><span>{t(`quote${i}Role`)}</span></span><span className="sample-label">{t('sample')}</span></figcaption></figure>)}</div></section>

      <section id="pricing" className="page-width section-block pricing-section"><div className="section-heading"><span className="eyebrow">{t('simplePlans')}</span><h2>{t('pricingHeading')}</h2><p>{t('pricingDescription')}</p></div><div className="pricing-grid">{['free','plus','family'].map((plan,index) => <article key={plan} className={`price-card ${index === 0 ? 'price-featured' : ''}`}><div className="flex justify-between items-center gap-2"><h3>{t(`plan_${plan}`)}</h3><span className="sample-label">{t(index === 0 ? 'demoAvailable' : 'planned')}</span></div><p className="price">{t(`price_${plan}`)}</p><p className="muted">{t(`plan_${plan}_description`)}</p><ul>{[0,1,2].map(i => <li key={i}><Check size={16} aria-hidden="true" />{t(`plan_${plan}_${i}`)}</li>)}</ul><Button asChild variant={index === 0 ? 'primary' : 'secondary'}><Link href="/demo">{t(index === 0 ? 'tryFreeDemo' : 'explorePreview')}<ArrowRight size={16} aria-hidden="true" /></Link></Button></article>)}</div><p className="pricing-note">{t('pricingNote')}</p></section>

      <section id="faq" className="page-width section-block faq-section"><div><span className="eyebrow">{t('goodQuestions')}</span><h2>{t('faqHeading')}</h2><p className="muted mt-4">{t('faqDescription')}</p></div><div className="faq-list">{[0,1,2,3,4].map(i => <details key={i}><summary>{t(`faq${i}Q`)}<ChevronDown size={18} aria-hidden="true" /></summary><p>{t(`faq${i}A`)}</p></details>)}</div></section>

      <section className="page-width final-cta"><span className="eyebrow"><Sparkles size={16} aria-hidden="true" />{t('oneConcept')}</span><h2>{t('ctaHeading')}</h2><p>{t('ctaDescription')}</p><Button asChild><Link href="/demo">{t('startLearning')}<ArrowUpRight size={18} aria-hidden="true" /></Link></Button><p className="text-sm muted">{t('demoExplanation')}</p></section>
    </main>
    <footer className="site-footer page-width"><div className="footer-main"><Link href="/" className="brand"><span className="brand-mark"><BookOpen size={20} aria-hidden="true" /></span>StudyMate<span className="brand-ai">AI</span></Link><p>{t('footerTagline')}</p><nav aria-label={t('footerNav')}><Link href="/#how-it-works">{t('howItWorks')}</Link><Link href="/#faq">{t('faq')}</Link><Link href="/demo">{t('seeDemo')}</Link></nav></div><div className="footer-bottom"><span>{t('footerCopyright')}</span><span>{t('aiDisclosure')}</span></div></footer>
  </>;
}
