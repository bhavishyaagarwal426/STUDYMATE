import type {Metadata} from 'next';
import {hasLocale, NextIntlClientProvider} from 'next-intl';
import {getMessages, getTranslations, setRequestLocale} from 'next-intl/server';
import {notFound} from 'next/navigation';
import {routing} from '@/i18n/routing';
import {Providers} from '@/components/providers';
import {Header, MobileNav} from '@/components/header';
import {themeBootstrap} from '@studymate/core/preferences';
import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/literata/wght.css';
import '@fontsource-variable/lexend/wght.css';
import 'katex/dist/katex.min.css';
import '../globals.css';

type Props = {children: React.ReactNode; params: Promise<{locale: string}>};
export function generateStaticParams() {return routing.locales.map(locale => ({locale}));}
export async function generateMetadata({params}: Omit<Props, 'children'>): Promise<Metadata> {
  const {locale} = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({locale});
  return {title: {default: 'StudyMate AI — ' + t('heroTitle'), template: '%s | StudyMate AI'}, description: t('heroDescription'), applicationName: 'StudyMate AI'};
}

export default async function LocaleLayout({children, params}: Props) {
  const {locale} = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const messages = await getMessages();
  return <html lang={locale} dir={locale === 'ur' ? 'rtl' : 'ltr'} data-theme="light" suppressHydrationWarning>
    <head><script dangerouslySetInnerHTML={{__html: themeBootstrap}} /></head>
    <body><NextIntlClientProvider messages={messages}><Providers><Header />{children}<MobileNav /></Providers></NextIntlClientProvider></body>
  </html>;
}
