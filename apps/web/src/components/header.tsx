'use client';

import {useLocale, useTranslations} from 'next-intl';
import {ArrowUpRight, BookOpen, Globe2, Home, Play, Sparkles,UserRound} from 'lucide-react';
import {Link, usePathname, useRouter} from '@/i18n/navigation';
import {languageNames, routing} from '@/i18n/routing';
import {Button} from '@studymate/ui/button';
import {SettingsPanel} from './settings-panel';

export function Header() {
  const t = useTranslations(), locale = useLocale(), pathname = usePathname(), router = useRouter();
  return <>
    <a href="#main" className="skip-link">{t('skipContent')}</a>
    <header className="site-header">
      <div className="page-width header-inner">
        <Link href="/" className="brand" aria-label={t('brandHome')}><span className="brand-mark"><BookOpen size={21} aria-hidden="true" /></span><span>StudyMate<span className="brand-ai"> AI</span></span></Link>
        <nav aria-label={t('mainNav')} className="desktop-nav">
          <Link href="/#how-it-works">{t('howItWorks')}</Link><Link href="/#tools">{t('tools')}</Link><Link href="/#pricing">{t('pricing')}</Link>
        </nav>
        <div className="header-actions">
          <label className="language-picker"><Globe2 size={17} aria-hidden="true" /><span className="sr-only">{t('language')}</span>
            <select value={locale} onChange={e => router.replace(pathname, {locale: e.target.value as (typeof routing.locales)[number]})}>
              {routing.locales.map(code => <option key={code} value={code} lang={code}>{languageNames[code]}</option>)}
            </select>
          </label>
          <SettingsPanel />
          <Button asChild variant="ghost" className="icon-button"><Link href="/account" aria-label={t('profileSettings')}><UserRound size={18} aria-hidden="true" /></Link></Button>
          <Button asChild className="header-cta"><Link href="/account">{t('getStarted')}<ArrowUpRight size={16} aria-hidden="true" /></Link></Button>
        </div>
      </div>
    </header>
  </>;
}

export function MobileNav() {
  const t = useTranslations(), pathname = usePathname();
  return <nav className="mobile-nav" aria-label={t('mainNav')}>
    <Link href="/home" aria-current={pathname === '/home' ? 'page' : undefined}><Home size={20} aria-hidden="true" />{t('home')}</Link>
    <Link href="/#tools"><Sparkles size={20} aria-hidden="true" />{t('tools')}</Link>
    <Link href="/demo" aria-current={pathname === '/demo' ? 'page' : undefined}><Play size={20} aria-hidden="true" />{t('tryDemo')}</Link>
    <SettingsPanel comfort />
  </nav>;
}
