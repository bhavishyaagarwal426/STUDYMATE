'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import type { FormEvent } from 'react';
import { Button } from '@studymate/ui/button';
import { Link } from '@/i18n/navigation';
type Card = { id: string; front: string; back: string; due_at: string; citations: Array<{ quote: string }> };
type Question = { id: string; prompt: string; options: string[]; difficulty: string; topic: string; citations: Array<{ quote: string }> };
type Quiz = { id: string; questions: Question[] };
type Result = { score: number; total: number; results: Array<{ questionId: string; answer: string|null; correct: boolean; correctAnswer: string; explanation: string }> };
export function StudyTools({ lessonId }: { lessonId: string }) {
  const t = useTranslations();
  const [cards, setCards] = useState<Card[]>([]), [cardIndex, setCardIndex] = useState(0), [revealed, setRevealed] = useState(false);
  const [quiz, setQuiz] = useState<Quiz|null>(null), [answers, setAnswers] = useState<Record<string,string>>({}), [result, setResult] = useState<Result|null>(null);
  const [busy, setBusy] = useState(''), [error, setError] = useState('');
  async function request(path: string, method = 'GET', body?: unknown) {
    const response = await fetch(path, { method, headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' });
    const payload = await response.json(); if (!response.ok) throw new Error(payload.error?.code || 'tryAgain'); return payload.data;
  }
  async function makeCards() {
    setBusy('flashcards'); setError('');
    try { const rows = await request(`/api/lessons/${lessonId}/flashcards`, 'POST', {}); setCards(rows); setCardIndex(0); setRevealed(false); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'studyDataUnavailable'); }
    finally { setBusy(''); }
  }
  async function makeQuiz() {
    setBusy('quiz'); setError('');
    try { const value = await request(`/api/lessons/${lessonId}/quiz`, 'POST', {}); setQuiz(value); setAnswers({}); setResult(null); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'studyDataUnavailable'); }
    finally { setBusy(''); }
  }
  async function submitQuiz(event: FormEvent) {
    event.preventDefault(); if (!quiz) return;
    setBusy('submit'); setError('');
    try { const value = await request(`/api/lessons/${lessonId}/quiz-attempt`, 'POST', { quizId: quiz.id, answers: quiz.questions.map(question => ({ questionId: question.id, answer: answers[question.id] || null })) }); setResult(value); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'saveFailed'); }
    finally { setBusy(''); }
  }
  async function rateCard(rating: 'again'|'hard'|'good'|'easy') {
    const card = cards[cardIndex]; if (!card) return;
    setBusy('review'); setError('');
    try { await request(`/api/lessons/${lessonId}/review`, 'POST', { cardId: card.id, rating }); setCards(value => value.filter(item => item.id !== card.id)); setCardIndex(0); setRevealed(false); }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'saveFailed'); }
    finally { setBusy(''); }
  }
  async function download(format: 'markdown'|'json') {
    setBusy(format); setError('');
    try {
      const response = await fetch(`/api/lessons/${lessonId}/export?format=${format}`, { cache: 'no-store' });
      if (!response.ok) { const payload = await response.json(); throw new Error(payload.error?.code || 'exportFailed'); }
      const url = URL.createObjectURL(await response.blob()), link = document.createElement('a'); link.href = url; link.download = `studymate-${lessonId}.${format === 'markdown' ? 'md' : 'json'}`; document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'exportFailed'); }
    finally { setBusy(''); }
  }
  const card = cards[cardIndex];
  return <section className="study-tools" aria-labelledby="study-tools-title">
    <span className="eyebrow">{t('studyToolsEyebrow')}</span><h2 id="study-tools-title">{t('studyToolsHeading')}</h2><p>{t('studyToolsIntro')}</p>
    <div className="flex flex-wrap gap-3"><Button variant="secondary" disabled={!!busy} onClick={() => void makeCards()}>{t(busy === 'flashcards' ? 'preparingFlashcards' : 'createFlashcards')}</Button><Button disabled={!!busy} onClick={() => void makeQuiz()}>{t(busy === 'quiz' ? 'preparingQuiz' : 'startFullQuiz')}</Button><Button variant="secondary" disabled={!!busy} onClick={() => void download('markdown')}>{t('exportMarkdown')}</Button><Button variant="secondary" disabled={!!busy} onClick={() => void download('json')}>{t('exportJson')}</Button></div><p className="field-hint mt-3">{t('quizSharingNotice')}</p>
    {error && <p role="alert" className="form-error">{t(t.has(error) ? error : 'studyDataUnavailable')}</p>}
    {card && <div className="study-card"><p className="small-label">{t('flashcardCount', { current: cardIndex + 1, total: cards.length })}</p><h3>{card.front}</h3>{revealed ? <><div className="revision-answer"><span className="eyebrow">{t('answer')}</span><p className="reading">{card.back}</p>{card.citations.map((citation,index)=><blockquote key={index}>{citation.quote}</blockquote>)}</div><p className="field-hint">{t('rateRecall')}</p><div className="flex flex-wrap gap-2">{(['again','hard','good','easy'] as const).map(rating=><Button key={rating} variant={rating==='good'?'primary':'secondary'} disabled={!!busy} onClick={()=>void rateCard(rating)}>{t(`rating_${rating}`)}</Button>)}</div></> : <Button onClick={()=>setRevealed(true)}>{t('showAnswer')}</Button>}</div>}
    {!card && cards.length===0 && busy!=='flashcards' && <p className="field-hint">{t('flashcardsReadyHint')}</p>}
    {!!cards.length && <p className="field-hint"><Link href="/revision">{t('openRevisionQueue')}</Link></p>}
    {quiz && <form className="study-quiz" onSubmit={submitQuiz}><h3>{t('quizHeading')}</h3>{quiz.questions.map((question,index)=>{const graded=result?.results.find(item=>item.questionId===question.id);return <fieldset className="quiz-question" key={question.id}>
      <legend>{index+1}. {question.prompt}</legend><p className="small-label">{question.topic} · {t(`difficulty_${question.difficulty}`)}</p>
      {question.options.map(option=><label className="checkbox-label" key={option}><input type="radio" name={question.id} value={option} checked={answers[question.id]===option} disabled={!!result} onChange={()=>setAnswers(value=>({...value,[question.id]:option}))}/>{option}</label>)}
      {graded&&<div className="quiz-feedback" role="status"><strong>{graded.correct?t('quizCorrect'):t('quizReview')}</strong><p>{t('correctAnswer',{answer:graded.correctAnswer})}</p><p>{graded.explanation}</p>{question.citations.map((citation,citationIndex)=><blockquote key={citationIndex}>{citation.quote}</blockquote>)}</div>}
    </fieldset>;})}
      {result ? <p className="quiz-score" role="status">{t('quizScore',{score:result.score,total:result.total})}</p> : <><p className="field-hint">{t('answerEveryQuestion')}</p><Button type="submit" disabled={!!busy||quiz.questions.some(question=>!answers[question.id])}>{t(busy==='submit'?'checkingQuiz':'submitQuiz')}</Button></>}
    </form>}
  </section>;
}
