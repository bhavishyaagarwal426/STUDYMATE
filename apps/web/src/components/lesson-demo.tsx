'use client';

import {useEffect, useRef, useState} from 'react';
import {useLocale, useTranslations} from 'next-intl';
import {ArrowLeft, ArrowRight, BookOpen, Check, ChevronRight, FileText, Leaf, Pause, Play, RotateCcw, Sun, Volume2, VolumeX} from 'lucide-react';
import {Button} from '@studymate/ui/button';
import {SettingsPanel} from './settings-panel';

// This authored lesson is deliberately deterministic: no API key or AI claim is needed.
const stepKeys = ['hook', 'word', 'process', 'sunlight', 'check'] as const;

export function PlantVisual({compact = false}: {compact?: boolean}) {
  const t = useTranslations();
  return <div className={`plant-visual ${compact ? 'plant-compact' : ''}`}>
    <span className="sun-label"><Sun size={compact ? 28 : 36} strokeWidth={1.5} aria-hidden="true" />{t('sunlight')}</span>
    <svg viewBox="0 0 360 260" role="img" aria-label={t('plantAlt')} className="plant-svg">
      <path d="M180 225 Q175 165 186 115" fill="none" stroke="var(--accent)" strokeWidth="7" strokeLinecap="round" />
      <path d="M180 180 C120 190 91 141 98 103 C150 102 185 135 180 180Z" fill="var(--primary-soft)" stroke="var(--accent)" strokeWidth="2.5" />
      <path d="M182 154 C183 106 218 74 266 81 C264 128 235 158 182 154Z" fill="var(--primary-soft)" stroke="var(--accent)" strokeWidth="2.5" />
      <path d="M112 119 L179 178 M249 95 L185 150" stroke="var(--accent)" strokeWidth="2" fill="none" />
      <path d="M149 225 L213 225 L205 253 L158 253 Z" fill="var(--primary-soft)" stroke="var(--primary)" strokeWidth="2" />
      <path d="M67 190 Q105 222 140 216 M255 180 Q250 205 225 215" stroke="var(--text-muted)" strokeWidth="1.5" fill="none" strokeDasharray="4 5" />
      <path d="M135 211 L142 216 L134 221 M230 207 L224 216 L235 216" stroke="var(--text-muted)" fill="none" strokeWidth="1.5" />
      <circle cx="304" cy="154" r="5" fill="var(--accent)" opacity=".6" />
      <circle cx="66" cy="73" r="4" fill="var(--primary)" opacity=".4" />
    </svg>
    <span className="plant-water">{t('water')}</span><span className="plant-air">{t('air')}</span>
    <span className="plant-food"><Leaf size={16} aria-hidden="true" />{t('plantFood')}</span>
  </div>;
}

export function LessonDemo({compact = false}: {compact?: boolean}) {
  const t = useTranslations(), locale = useLocale();
  const [step, setStep] = useState(0), [playing, setPlaying] = useState(false), [voice, setVoice] = useState(false);
  const [feedback, setFeedback] = useState(''), [speechStatus, setSpeechStatus] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const key = stepKeys[step];
  const narration = t(`demo_${key}_text`);

  useEffect(() => {
    if (!playing || voice || key === 'check') return;
    timer.current = setTimeout(() => setStep(current => Math.min(current + 1, stepKeys.length - 1)), 9000);
    return () => {if (timer.current) clearTimeout(timer.current);};
  }, [playing, step, key, voice]);

  useEffect(() => {
    if (!voice || !playing) return;
    if (!('speechSynthesis' in window)) return;
    const speech = window.speechSynthesis;
    const utterance = new SpeechSynthesisUtterance(narration);
    let cancelled = false;
    // Scaffold locales inherit English lesson text until translated.
    utterance.lang = locale === 'hi' ? 'hi-IN' : 'en-IN';
    utterance.rate = 0.85;
    utterance.onend = () => {if (!cancelled && key !== 'check') setStep(current => Math.min(current + 1, stepKeys.length - 1));};
    utterance.onerror = () => {if (!cancelled) {setSpeechStatus(t('voiceUnavailable')); setVoice(false);}};
    speech.speak(utterance);
    return () => {cancelled = true; speech.cancel();};
  }, [voice, playing, narration, locale, t, key]);

  function go(next: number) {setStep(Math.max(0, Math.min(next, stepKeys.length - 1))); setFeedback(''); setSpeechStatus('');}
  function toggleVoice() {
    if (!('speechSynthesis' in window)) {setSpeechStatus(t('voiceUnavailable')); return;}
    setVoice(!voice);
  }

  return <section className={`lesson-demo ${compact ? 'compact-demo' : ''}`} aria-label={t('lessonPreview')}>
    <div className="demo-topline"><span className="flex items-center gap-2"><span className="demo-status-dot" />{t('yourLearningSpace')}</span><span className="demo-tag">{t('demoBadge')}</span></div>
    <div className="demo-subline"><span className="flex items-center gap-2"><FileText size={16} aria-hidden="true" />{t('scienceChapter')}</span><span>{t('classNine')}</span></div>
    <div className="demo-body">
      <aside className="source-pane" aria-label={t('source')}>
        <span className="eyebrow">{t('source')}</span><h3>{t('photosynthesis')}</h3>
        <p className="reading source-sentence">{t.rich('sourceSentence', {
          word: chunks => <mark className={step === 1 ? 'active-word' : ''}>{chunks}</mark>,
          process: chunks => <mark className={step === 2 ? 'active-word' : 'inactive-word'}>{chunks}</mark>,
          sunlight: chunks => <mark className={step === 3 ? 'active-word' : 'inactive-word'}>{chunks}</mark>
        })}</p>
        <div className="source-page"><BookOpen size={14} aria-hidden="true" />{t('demoSource')}</div>
      </aside>
      <div className="whiteboard"><div className="board-label"><span>{t('letsMakeSense')}</span><span aria-hidden="true">✧</span></div><PlantVisual compact={compact} />
        <div className="equation"><span>{t('sunlight')}</span><span aria-hidden="true">+</span><span>{t('waterAndAir')}</span><ArrowRight size={16} className="rtl-flip" aria-hidden="true" /><strong>{t('food')}</strong></div>
      </div>
    </div>
    <div className="teacher-strip">
      <span className="teacher-avatar" aria-hidden="true">✦</span>
      <div className="min-w-0"><span className="teacher-name">{t('yourTeacher')}<ChevronRight size={12} aria-hidden="true" />{t(`demo_${key}_title`)}</span>
        <p className="reading" aria-live="polite" aria-atomic="true">{narration}</p></div>
    </div>
    {key === 'check' && <div className="micro-check">
      <p className="font-semibold">{t('checkQuestion')}</p>
      <div className="flex flex-wrap gap-2 mt-3">{['yes', 'slightly', 'no'].map(answer => <Button key={answer} variant="secondary" onClick={() => {setPlaying(false);setFeedback(t(`feedback_${answer}`));}}>{t(answer)}</Button>)}</div>
      {feedback && <p role="status" className="reading mt-4">{feedback}</p>}
    </div>}
    {speechStatus && <p role="status" className="notice">{speechStatus}</p>}
    <div className="demo-controls">
      <div className="flex items-center gap-2">
        <Button className="icon-button play-button" onClick={() => setPlaying(!playing)} aria-label={t(playing ? 'pause' : 'play')} aria-pressed={playing}>{playing ? <Pause size={17} aria-hidden="true" /> : <Play size={17} fill="currentColor" aria-hidden="true" />}</Button>
        <Button variant="ghost" className="icon-button" disabled={step === 0} onClick={() => go(step - 1)} aria-label={t('previous')}><ArrowLeft size={17} className="rtl-flip" aria-hidden="true" /></Button>
        <Button variant="ghost" className="icon-button" disabled={step === stepKeys.length - 1} onClick={() => go(step + 1)} aria-label={t('next')}><ArrowRight size={17} className="rtl-flip" aria-hidden="true" /></Button>
      </div>
      <div className="demo-progress"><span>{t('stepCount', {current: step + 1, total: stepKeys.length})}</span><progress value={step + 1} max={stepKeys.length} aria-label={t('lessonProgress')} /></div>
      <Button variant="ghost" className="icon-button" onClick={toggleVoice} aria-label={t(voice ? 'voiceOff' : 'voiceOn')} aria-pressed={voice}>{voice ? <Volume2 size={18} aria-hidden="true" /> : <VolumeX size={18} aria-hidden="true" />}</Button>
      {!compact && <Button variant="ghost" className="icon-button" onClick={() => {go(0);setPlaying(false);}} aria-label={t('restart')}><RotateCcw size={17} aria-hidden="true" /></Button>}
    </div>
    {!compact && <div className="lesson-comfort"><SettingsPanel comfort /><span className="muted text-sm">{t('demoExplanation')}</span></div>}
  </section>;
}

export function DemoOutline() {
  const t = useTranslations();
  return <aside className="lesson-sidebar"><span className="eyebrow">{t('lessonOutline')}</span><h2>{t('photosynthesis')}</h2><p className="muted text-sm">{t('demoExplanation')}</p>
    <ol>{stepKeys.map((key, index) => <li key={key}><span>{index + 1}</span>{t(`demo_${key}_title`)}</li>)}</ol>
    <div className="sidebar-tip"><Check size={18} aria-hidden="true" /><p>{t('ownPace')}</p></div>
  </aside>;
}
