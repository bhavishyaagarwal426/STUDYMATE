'use client';
import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowUpRight, BookOpen, FileText, FolderOpen, GraduationCap, LayoutDashboard, ListChecks, Settings, Target, Lightbulb, Plus, ShieldCheck, Repeat2 } from 'lucide-react';
import { Button } from '@studymate/ui/button';
import { tools } from '@studymate/core/material';
import { Link } from '@/i18n/navigation';
import {RecentLessons} from './recent-lessons';
import { PreferenceSync } from './profile-settings';
type Item = {
    id: string;
    title: string;
    tool: string;
    kind: string;
    status: string;
    created_at: string;
    confirmed: boolean;
};
const icons = [BookOpen, Target, FileText, Lightbulb, ListChecks];
export function Dashboard({ name, dailyGoal }: {
    name: string;
    dailyGoal: number;
}) {
    const t = useTranslations(), locale = useLocale();
    const [items, setItems] = useState<Item[]>([]), [total, setTotal] = useState(0), [page, setPage] = useState(1), [busy, setBusy] = useState(true), [error, setError] = useState('');
    useEffect(() => { let active = true; const controller = new AbortController(); setBusy(true); fetch(`/api/materials?page=${page}`, { signal: controller.signal, cache: 'no-store' }).then(async (response) => { const result = await response.json(); if (!response.ok)
        throw new Error(result.error?.code || 'tryAgain'); if (active) {
        setItems(result.data.items);
        setTotal(result.data.total);
        setError('');
    } }).catch(() => { if (active)
        setError('dashboardUnavailable'); }).finally(() => { if (active)
        setBusy(false); }); return () => { active = false; controller.abort(); }; }, [page]);
    return <div className="student-shell"><aside className="student-sidebar"><span className="eyebrow">{t('yourSpace')}</span><nav aria-label={t('studentNavigation')}><Link href="/home" aria-current="page"><LayoutDashboard size={18}/>{t('home')}</Link><Link href="/revision"><Repeat2 size={18}/>{t('revisionHeading')}</Link><a href="#recent-materials"><FolderOpen size={18}/>{t('recentMaterials')}</a><Link href="/materials/new"><Plus size={18}/>{t('addMaterial')}</Link><Link href="/settings"><Settings size={18}/>{t('profileSettings')}</Link></nav><div className="sidebar-tip"><ShieldCheck size={19} aria-hidden="true"/><p>{t('dashboardPrivacy')}</p></div></aside>
    <div className="dashboard-main"><div className="dashboard-heading"><div><span className="eyebrow">{t('aLittleProgress')}</span><h1>{t('dashboardGreeting', { name })}</h1><p>{t('dashboardIntro')}</p></div><span className="goal-chip"><GraduationCap size={20} aria-hidden="true"/>{t('dailyGoalMinutes', { minutes: dailyGoal })}</span></div>
      <section className="dashboard-start"><div><span className="eyebrow">{t('startWhereYouAre')}</span><h2>{t('dashboardStartHeading')}</h2><p>{t('dashboardStartText')}</p><Button asChild><Link href="/materials/new">{t('addMaterial')}<ArrowUpRight size={17} aria-hidden="true"/></Link></Button></div><div className="dashboard-start-art" aria-hidden="true"><BookOpen size={74} strokeWidth={1.1}/><span>✦</span><span>✧</span></div></section>
      <RecentLessons/><section className="dashboard-tools" aria-labelledby="dashboard-tools-title"><div className="dashboard-section-title"><h2 id="dashboard-tools-title">{t('chooseYourTool')}</h2><span>{t('sameMaterialFiveWays')}</span></div><div className="tools-grid">{tools.map((tool, index) => { const Icon = icons[index]; return <Link href={`/materials/new?tool=${tool}`} className="tool-card" key={tool}><span className={`tool-icon tool-icon-${index}`}><Icon size={23} aria-hidden="true"/></span><h3>{t(`tool${index}Title`)}</h3><p>{t(`tool${index}Text`)}</p><span className="tool-link">{t('addMaterial')}<ArrowUpRight size={16} aria-hidden="true"/></span></Link>; })}</div></section>
      <section id="recent-materials" className="recent-section"><div className="dashboard-section-title"><h2>{t('recentMaterials')}</h2><span>{t('materialsTotal', { count: total })}</span></div>
        {busy ? <div className="material-skeleton" aria-label={t('loadingMaterial')}><div /><div /><div /></div> : error ? <p role="alert" className="form-error">{t(error)}</p> : items.length ? <ul className="recent-material-list">{items.map(item => <li key={item.id}><Link href={`/materials/${item.id}`}><span className="recent-file-icon"><FileText size={23} aria-hidden="true"/></span><div><h3>{item.title || t('untitledMaterial')}</h3><p>{t(`input_${item.kind}`)} · {new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(new Date(item.created_at))}</p></div><span className="material-state">{t(`stage_${item.status}`)}</span><ArrowUpRight size={18} aria-hidden="true"/></Link></li>)}</ul> : <div className="dashboard-empty"><FolderOpen size={31} aria-hidden="true"/><h3>{t('noMaterialsYet')}</h3><p>{t('noMaterialsHint')}</p><Button asChild variant="secondary"><Link href="/materials/new">{t('addFirstMaterial')}</Link></Button></div>}
        {total > 20 && <div className="pagination"><Button variant="secondary" disabled={page === 1 || busy} onClick={() => setPage(page - 1)}>{t('previous')}</Button><span>{t('pageNumber', { number: page })}</span><Button variant="secondary" disabled={page * 20 >= total || busy} onClick={() => setPage(page + 1)}>{t('next')}</Button></div>}
      </section><div className="dashboard-boundary"><p>{t('dashboardTrackingBoundary')}</p><Link href="/settings">{t('profileSettings')}</Link></div><PreferenceSync />
    </div>
  </div>;
}
