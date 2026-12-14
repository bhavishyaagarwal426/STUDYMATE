import {createTranslator} from 'next-intl';
import {messages} from './catalogues';
export async function getTranslations(){const locale=document.documentElement.lang||'en';return createTranslator({locale,messages:messages[locale]||messages.en});}
