'use client';
import {useRouter as useAppRouter} from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowRight, BookOpen, Camera, FileText, Globe, Link2, Mic, Upload, X } from 'lucide-react';
import { Button } from '@studymate/ui/button';
import { materialSchema, optionsSchema, uploadSchema, type Tool, type Structure } from '@studymate/core/material';
import { makeStructure } from '@studymate/ingest/text';
import { languageNames } from '@/i18n/routing';
import { Link } from '@/i18n/navigation';
type SpeechResult = {
    results: ArrayLike<ArrayLike<{
        transcript: string;
    }>>;
};
type Recognition = {
    lang: string;
    onresult: ((event: SpeechResult) => void) | null;
    onerror: (() => void) | null;
    onend: (() => void) | null;
    start: () => void;
    abort: () => void;
};
declare global {
    interface Window {
        SpeechRecognition?: new () => Recognition;
        webkitSpeechRecognition?: new () => Recognition;
    }
}
const methods = [{ key: 'topic', icon: BookOpen }, { key: 'text', icon: FileText }, { key: 'url', icon: Globe }, { key: 'pdf', icon: Upload }, { key: 'image', icon: Camera }, { key: 'document', icon: FileText }] as const;
export function MaterialInput({ tool, demo = false, language = 'en' }: {
    tool: Tool;
    demo?: boolean;
    language?: string;
}) {
    const router=useAppRouter();const t = useTranslations(), locale = useLocale();
    const [kind, setKind] = useState<typeof methods[number]['key']>('topic'), [input, setInput] = useState(''), [file, setFile] = useState<File | null>(null);
    const [options, setOptions] = useState(optionsSchema.parse({ language })), [busy, setBusy] = useState(false), [error, setError] = useState(''), [upload, setUpload] = useState(0), [local, setLocal] = useState<Structure | null>(null), [dragging, setDragging] = useState(false), [listening, setListening] = useState(false), [canSpeak, setCanSpeak] = useState(false);
    const key = useRef<string | null>(null), activeId = useRef<string | null>(null), xhr = useRef<XMLHttpRequest | null>(null), recognition = useRef<Recognition | null>(null), abort = useRef<AbortController | null>(null);
    useEffect(() => { setCanSpeak(Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)); return () => { recognition.current?.abort(); xhr.current?.abort(); abort.current?.abort(); }; }, []);
    function changed() { key.current = null; setError(''); setLocal(null); }
    function selectFile(value: File | null) { changed(); setFile(value); if (value) {
        const result = uploadSchema.safeParse({ tool, name: value.name, size: value.size, options });
        if (!result.success)
            setError('invalidFile');
    } }
    async function send(url: string, value: unknown, signal?: AbortSignal) {
        const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key.current! }, body: JSON.stringify(value), signal });
        const result = await response.json();
        if (!response.ok)
            throw new Error(result.error?.code || 'tryAgain');
        return result.data;
    }
    function transfer(url: string, publicKey: string, selected: File) {
        return new Promise<void>((resolve, reject) => {
            const request = new XMLHttpRequest();
            xhr.current = request;
            request.open('PUT', url);
            request.setRequestHeader('Content-Type', selected.type || 'application/octet-stream');
            request.setRequestHeader('apikey', publicKey);
            request.upload.onprogress = event => { if (event.lengthComputable)
                setUpload(Math.round(event.loaded / event.total * 100)); };
            request.onload = () => request.status >= 200 && request.status < 300 || request.status === 409 ? resolve() : reject(new Error('uploadUnavailable'));
            request.onerror = () => reject(new Error('networkError'));
            request.onabort = () => reject(new Error('uploadCancelled'));
            request.send(selected);
        });
    }
    async function submit(event: React.FormEvent) {
        event.preventDefault();
        setError('');
        setLocal(null);
        setUpload(0);
        if (demo) {
            if (!['text', 'topic'].includes(kind)) {
                setError('demoTextOnly');
                return;
            }
            const result = materialSchema.safeParse({ tool, kind, input, options });
            if (!result.success) {
                setError('invalidMaterial');
                return;
            }
            setLocal(makeStructure([{ number: 1, text: input }], kind === 'topic' ? 'topic' : 'text', '', kind === 'topic' ? ['topicOnly'] : []));
            return;
        }
        setBusy(true);
        abort.current = new AbortController();
        key.current ??= crypto.randomUUID();
        try {
            let result: {
                id: string;
            };
            if (['pdf', 'image', 'document'].includes(kind)) {
                if (!file)
                    throw new Error('chooseFile');
                const value = uploadSchema.safeParse({ tool, name: file.name, size: file.size, options });
                if (!value.success)
                    throw new Error('invalidFile');
                const prepared = await send('/api/materials/upload', value.data, abort.current.signal);
                activeId.current = prepared.id;
                if (!prepared.uploaded) {
                    await transfer(prepared.signedUrl, prepared.publicKey, file);
                    await send(`/api/materials/${prepared.id}/commit`, {}, abort.current.signal);
                }
                result = prepared;
            }
            else {
                const value = materialSchema.safeParse({ tool, kind, input, options });
                if (!value.success)
                    throw new Error('invalidMaterial');
                result = await send('/api/materials', value.data, abort.current.signal);
            }
            router.push(`/${locale}/materials/${result.id}`);
        }
        catch (reason) {
            setError(reason instanceof TypeError ? 'networkError' : reason instanceof Error && reason.name !== 'AbortError' ? reason.message : 'uploadCancelled');
        }
        finally {
            setBusy(false);
        }
    }
    async function cancel() { abort.current?.abort(); xhr.current?.abort(); if (activeId.current) {
        try {
            await send(`/api/materials/${activeId.current}/cancel`, {});
        }
        catch { /* Reservation expires if cancellation cannot reach the server. */ }
    } setBusy(false); }
    function speak() {
        const Constructor = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!Constructor)
            return;
        if (listening) {
            recognition.current?.abort();
            return;
        }
        const instance = new Constructor();
        recognition.current = instance;
        instance.lang = options.language === 'en' ? 'en-IN' : `${options.language}-IN`;
        instance.onresult = event => { changed(); setKind('topic'); setInput(Array.from(event.results).map(result => result[0].transcript).join(' ')); };
        instance.onerror = () => { setListening(false); setError('speechUnavailable'); };
        instance.onend = () => setListening(false);
        try {
            instance.start();
            setListening(true);
        }
        catch {
            setError('speechUnavailable');
        }
    }
    return <div className="material-input-layout"><section className="material-input-card">
    {demo && <p className="account-notice">{t('materialDemoNotice')}</p>}
    <h2>{t('addYourMaterial')}</h2><p className="muted mt-3">{t(`toolHint_${tool}`)}</p>
    <div className="input-methods" role="group" aria-label={t('inputMethod')}>{methods.map(({ key: method, icon: Icon }) => <button key={method} aria-pressed={kind === method} disabled={busy} onClick={() => { changed(); setKind(method); setInput(''); setFile(null); }}><Icon size={19} aria-hidden="true"/>{t(`input_${method}`)}</button>)}</div>
    <form onSubmit={submit} className="account-form" aria-busy={busy}><fieldset className="material-fields" disabled={busy}>
      {['topic', 'text', 'url'].includes(kind) ? <>
        <label className="field-label">{t(`label_${kind}`)}{kind === 'text' ? <textarea value={input} onChange={event => { changed(); setInput(event.target.value); }} maxLength={12000} rows={9} disabled={busy} required/> : <input type={kind === 'url' ? 'url' : 'text'} value={input} onChange={event => { changed(); setInput(event.target.value); }} maxLength={kind === 'topic' ? 300 : 2000} placeholder={t(`placeholder_${kind}`)} disabled={busy} required/>}</label>
        {kind === 'text' && <p className="field-hint">{t('wordCount', { count: input.trim() ? input.trim().split(/\s+/).length : 0 })} · {input.length}/12000</p>}
        {kind === 'topic' && <div className="topic-suggestions">{['photosynthesis', 'fractions', 'newton'].map(topic => <button type="button" key={topic} disabled={busy} onClick={() => { changed(); setInput(t(`suggestion_${topic}`)); }}>{t(`suggestion_${topic}`)}</button>)}</div>}
        {kind === 'url' && <p className="field-hint">{t('urlInputHint')}</p>}
      </> : <div className={`file-drop ${dragging ? 'is-dragging' : ''}`} onDragOver={event => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={event => { event.preventDefault(); setDragging(false); if (!busy)
            selectFile(event.dataTransfer.files[0] || null); }}>
        <Upload size={30} aria-hidden="true"/><label className="field-label">{t('dropFile')}<input type="file" key={kind} accept={kind === 'pdf' ? '.pdf' : kind === 'image' ? 'image/png,image/jpeg,image/webp' : '.txt,.md,.docx,.pptx'} capture={kind === 'image' ? 'environment' : undefined} disabled={busy} onChange={event => selectFile(event.target.files?.[0] || null)}/></label><p className="field-hint">{t(`fileHint_${kind}`)}</p>
        {file && <p className="selected-file">{file.name}<span>{t('fileSize', { size: (file.size / 1048576).toFixed(2) })}</span></p>}
      </div>}
      {kind === 'image' && <div className="form-grid"><label className="field-label">{t('rotateImage')}<select value={options.rotation} onChange={event => { changed(); setOptions({ ...options, rotation: Number(event.target.value) as 0 | 90 | 180 | 270 }); }}>{[0, 90, 180, 270].map(rotation => <option key={rotation} value={rotation}>{rotation}°</option>)}</select></label><label className="field-label">{t('cropImage')}<select value={options.crop} onChange={event => { changed(); setOptions({ ...options, crop: event.target.value as typeof options.crop }); }}>{['full', 'top', 'bottom', 'left', 'right'].map(crop => <option key={crop} value={crop}>{t(`crop_${crop}`)}</option>)}</select></label></div>}
      {kind === 'pdf' && <div className="form-grid"><label className="field-label">{t('firstPage')}<input type="number" min={1} max={500} value={options.pageStart} onChange={event => { changed(); setOptions({ ...options, pageStart: Number(event.target.value) }); }}/></label><label className="field-label">{t('lastPage')}<input type="number" min={options.pageStart} max={500} value={options.pageEnd ?? ''} placeholder={t('allPages')} onChange={event => { changed(); setOptions({ ...options, pageEnd: event.target.value ? Number(event.target.value) : null }); }}/></label></div>}
      <details className="material-options"><summary>{t('lessonOptions')}</summary><div className="form-grid">
        <label className="field-label">{t('lessonDepth')}<select value={options.depth} onChange={event => { changed(); setOptions({ ...options, depth: event.target.value as typeof options.depth }); }}>{['overview', 'standard', 'deep'].map(value => <option key={value} value={value}>{t(`depth_${value}`)}</option>)}</select></label>
        <label className="field-label">{t('lessonLevel')}<select value={options.level} onChange={event => { changed(); setOptions({ ...options, level: event.target.value as typeof options.level }); }}>{['auto', 'beginner', 'intermediate', 'advanced'].map(value => <option key={value} value={value}>{t(`level_${value}`)}</option>)}</select></label>
        <label className="field-label">{t('teachingLanguage')}<select value={options.language} onChange={event => { changed(); setOptions({ ...options, language: event.target.value as typeof options.language }); }}>{Object.entries(languageNames).map(([code, name]) => <option value={code} key={code} lang={code}>{name}</option>)}</select></label>
      </div><label className="field-label mt-4">{t('materialObjective')}<textarea rows={2} maxLength={500} value={options.objective} onChange={event => { changed(); setOptions({ ...options, objective: event.target.value }); }}/></label></details>
      </fieldset>{busy && file && <div role="status"><p>{t('uploadProgress', { percent: upload })}</p><progress value={upload} max={100} aria-label={t('uploadProgressLabel')}/></div>}
      {error && <p role="alert" className="form-error">{t(error)}</p>}
      <div className="material-submit"><Button type="submit" disabled={busy}>{t(busy ? 'saving' : demo ? 'previewStructure' : 'prepareMaterial')}<ArrowRight size={17} aria-hidden="true"/></Button>{busy ? <Button variant="secondary" onClick={() => void cancel()}><X size={16} aria-hidden="true"/>{t('cancel')}</Button> : <Button variant="secondary" onClick={speak} disabled={!canSpeak} aria-pressed={listening}><Mic size={17} aria-hidden="true"/>{t(listening ? 'stopListening' : 'speakTopic')}</Button>}</div><p className="field-hint">{t('voicePrivacy')}</p>
    </form>
    {local && <section className="local-structure" aria-live="polite"><h3>{local.title}</h3><p>{t('materialStats', { pages: local.pages.length, words: local.words, minutes: local.estimatedMinutes })}</p>{local.warnings.map(warning => <p key={warning} className="account-notice">{t(warning)}</p>)}<ol>{local.sections.map(section => <li key={section.id}>{section.title}</li>)}</ol><pre>{local.pages[0]?.text}</pre><p className="field-hint">{t('demoStructureOnly')}</p></section>}
  </section><aside className="material-help"><span className="eyebrow"><Link2 size={15} aria-hidden="true"/>{t('aGoodPlaceToStart')}</span><h3>{t('materialHelpTitle')}</h3><p>{t('materialHelpText')}</p><ul>{['privateUpload', 'sourceFirst', 'reviewBeforeTeaching'].map(key => <li key={key}>{t(key)}</li>)}</ul><Link href={demo ? '/account' : '/home'} className="back-link">{t(demo ? 'createAccount' : 'backToDashboard')}</Link></aside></div>;
}
