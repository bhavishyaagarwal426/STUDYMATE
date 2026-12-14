'use client';
import {useRouter as useAppRouter} from 'next/navigation';
import {useRef,useState} from 'react';
import {useLocale,useTranslations} from 'next-intl';
import {Button} from '@studymate/ui/button';
import {Link} from '@/i18n/navigation';
export function StartLesson({materialId,confirmed,providerName,offset=0}:{materialId:string;confirmed:boolean;providerName:string;offset?:number}){
  const router=useAppRouter();const t=useTranslations(),locale=useLocale(),key=useRef<string|null>(null);const [busy,setBusy]=useState(false),[error,setError]=useState('');
  async function start(){
    setBusy(true);setError('');key.current??=crypto.randomUUID();
    try{const response=await fetch('/api/lessons',{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':key.current},body:JSON.stringify({materialId,offset})}),result=await response.json();if(!response.ok){setError(result.error?.code||'teacherUnavailable');return;}router.push(`/${locale}/lessons/${result.data.id}`);}
    catch{setError('networkError');}finally{setBusy(false);}
  }
  return <section className="start-teaching"><h3>{t('readyToUnderstand')}</h3><p>{t('aiSharingNotice',{provider:providerName||t('providerNotConfigured')})}</p>{!confirmed&&<p className="field-hint">{t('confirmSourceFirst')}</p>}<div className="flex flex-wrap gap-3 mt-4"><Button disabled={!confirmed||!providerName||busy} onClick={()=>void start()}>{t(busy?'planningLesson':offset?'continueNextPart':'startAITeacher')}</Button><Button variant="secondary" asChild><Link href="/demo/teacher">{t('tryAuthoredTeacher')}</Link></Button></div>{error&&<p role="alert" className="form-error">{t(t.has(error)?error:'teacherUnavailable')}</p>}</section>;
}
