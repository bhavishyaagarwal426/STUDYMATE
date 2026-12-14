import {OnboardingWizard} from '@/components/onboarding-wizard';
import {PreferenceSync} from '@/components/profile-settings';
import {loadProfile} from '@/server/load-profile';
export const dynamic='force-dynamic';
export default async function Page({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{edit?:string}>}){
  const {locale}=await params,{edit}=await searchParams;const {profile,record}=await loadProfile(locale);
  return <main id="main" className="page-width account-page"><OnboardingWizard initial={profile} initialStep={edit==='1'?1:record.onboarding_step} /><PreferenceSync /></main>;
}
