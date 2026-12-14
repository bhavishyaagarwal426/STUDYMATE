import {getTranslations} from 'next-intl/server';
import {ProfileSettings} from '@/components/profile-settings';
import {loadProfile} from '@/server/load-profile';
export const dynamic='force-dynamic';
export default async function Page({params}:{params:Promise<{locale:string}>}){
  const {locale}=await params,{profile,record}=await loadProfile(locale),t=await getTranslations();
  return <main id="main" className="page-width account-page"><div className="account-heading"><span className="eyebrow">{t('yourSpace')}</span><h1>{t('profileSettings')}</h1></div><ProfileSettings profile={profile} email={record.email} /></main>;
}
