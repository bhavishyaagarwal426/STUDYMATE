'use client';
import {useRouter as useAppRouter} from 'next/navigation';
import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Check, Clock, FileText, ArrowLeft, Trash2 } from 'lucide-react';
import { Button } from '@studymate/ui/button';
import type { Section, Structure } from '@studymate/core/material';
import { Link } from '@/i18n/navigation';
import {StartLesson} from './start-lesson';
type Status = {
    id: string;
    status: string;
    title: string;
    error: string | null;
    confirmed: boolean;
    kind: string;
    tool: string;
    updatedAt: string;
};
const progressStages = ['queued', 'scanning', 'extracting', 'structuring', 'ready'];
export function MaterialStatus({ id, providerName = '' }: {
    id: string; providerName?:string;
}) {
    const router=useAppRouter();const t = useTranslations(), locale = useLocale();
    const [status, setStatus] = useState<Status | null>(null), [structure, setStructure] = useState<Structure | null>(null), [title, setTitle] = useState(''), [sections, setSections] = useState<Section[]>([]), [error, setError] = useState(''), [busy, setBusy] = useState(false), [notice, setNotice] = useState('');
    useEffect(() => {
        let active = true, timer: ReturnType<typeof setTimeout>;
        const controller = new AbortController();
        async function poll() {
            try {
                const response = await fetch(`/api/materials/${id}/status`, { cache: 'no-store', signal: controller.signal });
                const result = await response.json();
                if (!response.ok) {
                    if (active)
                        setError(result.error?.code || 'tryAgain');
                    return;
                }
                if (!active)
                    return;
                setError('');
                setStatus(result.data);
                if (result.data.status === 'ready') {
                    const response = await fetch(`/api/materials/${id}/structure`, { cache: 'no-store', signal: controller.signal });
                    const result = await response.json();
                    if (!active)
                        return;
                    if (!response.ok) {
                        setError(result.error?.code || 'tryAgain');
                        return;
                    }
                    setStructure(result.data);
                    setTitle(result.data.title);
                    setSections(result.data.sections);
                    return;
                }
                if (!['failed', 'cancelled', 'deleted', 'awaiting_upload'].includes(result.data.status))
                    timer = setTimeout(poll, 5000);
            }
            catch {
                if (active) {
                    setError('statusConnection');
                    timer = setTimeout(poll, 10000);
                }
            }
        }
        void poll();
        return () => { active = false; clearTimeout(timer); controller.abort(); };
    }, [id]);
    async function action(name: string, payload: unknown = {}) {
        setBusy(true);
        setError('');
        try {
            const response = await fetch(`/api/materials/${id}/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
            const result = await response.json();
            if (!response.ok)
                throw new Error(result.error?.code || 'tryAgain');
            if (name === 'delete')
                router.push(`/${locale}/home`);
            else if (name === 'cancel')
                setStatus(current => current ? { ...current, status: 'cancelled' } : current);
            else {
                setStatus(current => current ? { ...current, confirmed: true } : current);
                setNotice('structureConfirmed');
            }
        }
        catch (reason) {
            setError(reason instanceof TypeError ? 'networkError' : reason instanceof Error ? reason.message : 'tryAgain');
        }
        finally {
            setBusy(false);
        }
    }
    async function source() { setBusy(true); try {
        const response = await fetch(`/api/materials/${id}/source`);
        const result = await response.json();
        if (!response.ok)
            throw new Error();
        window.location.assign(result.data.url);
    }
    catch {
        setError('sourceUnavailable');
    }
    finally {
        setBusy(false);
    } }
    return <section className="material-status-card">
    <div className="material-status-heading"><span className="account-symbol"><FileText size={24} aria-hidden="true"/></span><div><span className="eyebrow">{t('yourMaterial')}</span><h1>{status?.title || t('preparingMaterial')}</h1></div></div>
    {!status && !error && <div className="material-skeleton" aria-label={t('loadingMaterial')}><div /><div /><div /></div>}
    {error && <p role="alert" className="form-error mt-5">{t(error)} <button className="text-link" onClick={() => window.location.reload()}>{t('reloadStatus')}</button></p>}
    {status && <>
      <p className="status-live" role="status" aria-live="polite">{t(`stage_${status.status}`)}</p>
      {!['failed', 'cancelled', 'awaiting_upload'].includes(status.status) && <ol className="processing-stages" aria-label={t('processingStages')}>{progressStages.map((stage, index) => {
                    const current = progressStages.indexOf(status.status), skipScan = status.kind === 'text' || status.kind === 'topic' || status.kind === 'url';
                    if (stage === 'scanning' && skipScan)
                        return null;
                    return <li key={stage} data-complete={index < current} aria-current={stage === status.status ? 'step' : undefined}><span>{index < current ? <Check size={17} aria-hidden="true"/> : index + 1}</span><div><strong>{t(`stage_${stage}`)}</strong>{stage === status.status && stage !== 'ready' && <p>{t(`stageHint_${stage}`)}</p>}</div></li>;
                })}</ol>}
      {status.status === 'failed' && <div className="account-notice" role="alert">{t(status.error || 'extractionFailed')}<p className="mt-3">{t('materialFailureFix')}</p></div>}
      {status.status === 'awaiting_upload' && <p className="account-notice">{t('waitingUploadFix')}</p>}
      {structure && <form className="account-form" onSubmit={event => { event.preventDefault(); void action('confirm', { title, sections }); }}>
        <div className="material-facts"><span>{t('pagesCount', { count: structure.pages.length })}</span><span>{t('wordCount', { count: structure.words })}</span><span><Clock size={15} aria-hidden="true"/>{t('readingEstimate', { minutes: structure.estimatedMinutes })}</span></div>
        {structure.warnings.map(warning => <p className="account-notice" key={warning}>{t(warning)}</p>)}
        <label className="field-label">{t('materialTitle')}<input value={title} onChange={event => setTitle(event.target.value)} maxLength={160} required/></label>
        <fieldset><legend className="field-label">{t('reviewSections')}</legend>{sections.map((section, index) => <label className="section-edit" key={section.id}><span>{t('sourcePages', { start: section.pageStart, end: section.pageEnd })}</span><input value={section.title} aria-label={t('sectionNumber', { number: index + 1 })} maxLength={160} required onChange={event => setSections(current => current.map((item, i) => i === index ? { ...item, title: event.target.value } : item))}/></label>)}</fieldset>
        <details className="material-extracted"><summary>{t('reviewExtractedText')}</summary>{structure.pages.map(page => <section key={page.number}><h3>{t('pageNumber', { number: page.number })}</h3><p className="reading">{page.text}</p></section>)}</details>
        <Button type="submit" disabled={busy}>{t('confirmStructure')}</Button><p className="field-hint">{t('phaseFourBoundary')}</p>{notice && <p role="status" className="form-success">{t(notice)}</p>}
      </form>}
      {structure&&<StartLesson materialId={id} confirmed={status.confirmed} providerName={providerName}/>}
      <div className="material-footer-actions"><Button variant="secondary" asChild><Link href="/home"><ArrowLeft size={16} aria-hidden="true"/>{t('backToDashboard')}</Link></Button>
        {status.status === 'ready' && !['text', 'topic', 'url'].includes(status.kind) && <Button variant="secondary" onClick={() => void source()} disabled={busy}>{t('downloadSource')}</Button>}
        {!['ready', 'failed', 'cancelled'].includes(status.status) && <Button variant="secondary" disabled={busy} onClick={() => void action('cancel')}>{t('cancelProcessing')}</Button>}
        <details className="delete-material"><summary>{t('deleteMaterial')}</summary><p className="field-hint">{t('deleteMaterialConfirm')}</p><Button variant="secondary" disabled={busy} onClick={() => void action('delete')}><Trash2 size={16} aria-hidden="true"/>{t('confirmDeleteMaterial')}</Button></details>
      </div>
    </>}
  </section>;
}
