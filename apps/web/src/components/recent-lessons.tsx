'use client';
import {useEffect,useState} from 'react';
import {useTranslations} from 'next-intl';
import {ArrowUpRight,BookOpen} from 'lucide-react';
import {Link} from '@/i18n/navigation';
type Item={id:string;title:string;source_offset:number;status:string};
export function RecentLessons(){
  const t=useTranslations(),[items,setItems]=useState<Item[]>([]);
  useEffect(()=>{const controller=new AbortController();void fetch('/api/lessons',{cache:'no-store',signal:controller.signal}).then(async response=>{if(response.ok){const result=await response.json();setItems(result.data.filter((item:Item)=>item.status==='ready').slice(0,3));}}).catch(()=>{});return()=>controller.abort();},[]);
  if(!items.length)return null;
  return <section className="recent-lessons"><div className="dashboard-section-title"><h2>{t('continueLessons')}</h2></div><ul className="recent-material-list">{items.map(item=><li key={item.id}><Link href={`/lessons/${item.id}`}><span className="recent-file-icon"><BookOpen size={22} aria-hidden="true"/></span><div><h3>{item.title}</h3><p>{t('lessonPart',{number:Math.floor(item.source_offset/12)+1})}</p></div><span>{t('resumeLesson')}</span><ArrowUpRight size={17} aria-hidden="true"/></Link></li>)}</ul></section>;
}
