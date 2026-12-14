import {AccountForm} from '@/components/account-form';
import {configured} from '@/server/supabase';
import {account} from '@/server/account';
import {redirect} from 'next/navigation';
export const dynamic='force-dynamic';

export default async function Page({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{mode?:string;notice?:string}>}){
  const {locale}=await params,query=await searchParams;
  const session=configured()?await account(false).catch(()=>null):null;
  if(session&&query.mode!=='reset'&&session.record.age_years!==null&&session.record.consent_status==='approved')redirect(`/${locale}/${session.record.onboarding_step===6?'home':'onboarding'}`);
  const stage=session?(session.record.age_years===null?'age':'consent'):'guest';
  return <main id="main" className="account-page page-width"><AccountForm configured={configured()} stage={query.mode==='reset'?'guest':stage} recovery={query.mode==='reset'} captchaKey={process.env.TURNSTILE_SITE_KEY} notice={query.notice==='verificationFailed'?'verificationFailed':''} /></main>;
}
