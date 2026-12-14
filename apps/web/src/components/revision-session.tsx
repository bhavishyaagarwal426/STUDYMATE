'use client';
import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@studymate/ui/button';
import { Link } from '@/i18n/navigation';

type Card = { id: string; lesson_id: string; lesson_title: string; front: string; back: string; due_at: string; citations: Array<{ quote: string }> };
export function RevisionSession() {
  const t = useTranslations();
  const [cards, setCards] = useState<Card[]>([]), [index, setIndex] = useState(0), [revealed, setRevealed] = useState(false), [loading, setLoading] = useState(true), [saving, setSaving] = useState(false), [error, setError] = useState('');
  useEffect(() => { const controller = new AbortController(); void fetch('/api/revision', { cache: 'no-store', signal: controller.signal }).then(async response => { const result = await response.json(); if (!response.ok) throw new Error(result.error?.code || 'studyDataUnavailable'); setCards(result.data); }).catch(reason => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'studyDataUnavailable'); }).finally(() => { if (!controller.signal.aborted) setLoading(false); }); return () => controller.abort(); }, []);
  async function rate(rating: 'again'|'hard'|'good'|'easy') {
    const card = cards[index]; if (!card || saving) return;
    setSaving(true); setError('');
    try {
      const response = await fetch('/api/revision', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cardId: card.id, rating }) });
      if (!response.ok) { const result = await response.json(); throw new Error(result.error?.code || 'saveFailed'); }
      setCards(value => value.filter(item => item.id !== card.id)); setIndex(0); setRevealed(false);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'saveFailed'); }
    finally { setSaving(false); }
  }
  const card = cards[index];
  return <section className="revision-session" aria-labelledby="revision-title">
    <span className="eyebrow">{t('revisionEyebrow')}</span><h1 id="revision-title">{t('revisionHeading')}</h1><p>{t('revisionIntro')}</p>
    {loading ? <p role="status">{t('loadingRevision')}</p> : error ? <p role="alert" className="form-error">{t(t.has(error) ? error : 'studyDataUnavailable')}</p> : card ? <div className="revision-card">
      <p className="small-label">{t('revisionCount', { current: index + 1, total: cards.length })} · {card.lesson_title}</p>
      <h2>{card.front}</h2>
      {revealed ? <><div className="revision-answer"><span className="eyebrow">{t('answer')}</span><p className="reading">{card.back}</p>{card.citations?.map((citation,index)=><blockquote key={index}>{citation.quote}</blockquote>)}</div><p className="field-hint">{t('rateRecall')}</p><div className="flex flex-wrap gap-2">{(['again','hard','good','easy'] as const).map(rating => <Button key={rating} variant={rating === 'good' ? 'primary' : 'secondary'} disabled={saving} onClick={() => void rate(rating)}>{t(`rating_${rating}`)}</Button>)}</div></> : <Button disabled={saving} onClick={() => setRevealed(true)}>{t('showAnswer')}</Button>}
    </div> : <div className="dashboard-empty"><h2>{t('allCaughtUp')}</h2><p>{t('noRevisionDue')}</p></div>}
    {!loading && !error && !card && <Button variant="secondary" asChild><Link href="/home">{t('backToDashboard')}</Link></Button>}
  </section>;
}
