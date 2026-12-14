import {getRequestConfig} from 'next-intl/server';
import {hasLocale} from 'next-intl';
import {routing} from './routing';

export default getRequestConfig(async ({requestLocale}) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;
  const base = (await import('../../messages/en.json')).default;
  const translated = (await import(`../../messages/${locale}.json`)).default;
  // Incomplete scaffold catalogues explicitly inherit English, never expose missing keys.
  return {locale, messages: {...base, ...translated}};
});
