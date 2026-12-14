import {useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {NextIntlClientProvider} from 'next-intl';
import {Providers} from '../../apps/web/src/components/providers';
import {Header,MobileNav} from '../../apps/web/src/components/header';
import {Landing} from '../../apps/web/src/components/landing';
import {TeacherSession} from '../../apps/web/src/components/teacher-session';
import {OnboardingWizard} from '../../apps/web/src/components/onboarding-wizard';
import {MaterialInput} from '../../apps/web/src/components/material-input';
import {AccountForm} from '../../apps/web/src/components/account-form';
import {Dashboard} from '../../apps/web/src/components/dashboard';
import {messages} from './catalogues';

// The standalone preview intentionally has no network-backed account or file operations.
window.fetch=async(input)=>new Response(JSON.stringify({data:String(input).includes('/api/materials')?{items:[],total:0,page:1,pageSize:20}:String(input).includes('/api/lessons')?[]:{},requestId:'local-preview'}),{headers:{'Content-Type':'application/json'}});
function Preview(){
 const [route,setRoute]=useState(location.hash.slice(1)||'landing'),[locale,setLocale]=useState('en'),[landing,setLanding]=useState<React.ReactNode>(null);
 useEffect(()=>{const change=()=>{setRoute(location.hash.slice(1)||'landing');window.scrollTo(0,0);};const language=(event:Event)=>setLocale((event as CustomEvent).detail);window.addEventListener('hashchange',change);window.addEventListener('preview-locale',language);return()=>{window.removeEventListener('hashchange',change);window.removeEventListener('preview-locale',language);};},[]);
 useEffect(()=>{document.documentElement.lang=locale;document.documentElement.dir=locale==='ur'?'rtl':'ltr';void Landing({locale}).then(setLanding);},[locale]);
 const screen=route.split('?')[0],query=new URLSearchParams(route.split('?')[1]||''),section=query.get('section');
 useEffect(()=>{if(screen==='landing'&&section)setTimeout(()=>document.getElementById(section)?.scrollIntoView(),50);},[route,landing,screen,section]);
 return <NextIntlClientProvider locale={locale} messages={messages[locale]||messages.en}><Providers>
  <div className="preview-banner"><strong>StudyMate AI · Local UI preview</strong><span>Example dashboard · Authored teacher demo · Accounts/uploads disconnected · Formulas use a text fallback</span><nav aria-label="Preview screens">{[['landing','Website'],['dashboard','Dashboard'],['lesson','Lesson'],['onboarding','Onboarding'],['materials','Add material'],['account','Account']].map(([key,label])=><a key={key} href={'#'+key} aria-current={screen===key?'page':undefined}>{label}</a>)}</nav></div>
  <Header/>
  {screen==='landing'?landing:screen==='dashboard'?<main id="main" className="page-width dashboard-page"><Dashboard name="Demo learner" dailyGoal={30}/></main>:screen==='lesson'?<TeacherSession demo/>:screen==='onboarding'?<main id="main" className="page-width account-page"><OnboardingWizard demo/></main>:screen==='materials'?<main id="main" className="page-width material-page"><div className="account-heading"><h1>What are we learning today?</h1></div><MaterialInput key={route} tool={(['learn','exam','notes','homework','test'].includes(query.get('tool')||'')?query.get('tool'):'learn') as 'learn'} demo/></main>:<main id="main" className="page-width account-page"><AccountForm configured={false}/></main>}
  <MobileNav/>
 </Providers></NextIntlClientProvider>;
}
createRoot(document.getElementById('root')!).render(<Preview/>);
