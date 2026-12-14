import 'server-only';
import { z } from 'zod';
import { quizSchema, reviewRatingSchema, stepSchema, progressSchema } from '@studymate/core/lesson';
import { prompt } from '@studymate/ai/prompts';
import { validatedGeneration } from '@studymate/ai/generation';
import { validateCitations } from '@studymate/ai/grounding';
import { ApiError } from './http';
import { storageAdmin } from './materials';
import { account } from './account';
import { ownedLesson, sourceChunks, provider, hooks, moderate, verify } from './teaching';

const quizSubmissionSchema = z.array(z.object({ questionId: z.string().min(1).max(40), answer: z.string().max(300).nullable() }).strict()).min(5).max(10);

export async function lessonFlashcards(id: string) {
  const { db, user, lesson } = await ownedLesson(id);
  const now = new Date().toISOString();
  const { data: existing, error } = await db.from('lesson_flashcards').select('*').eq('lesson_id', id).lte('due_at', now).order('ordinal');
  if (error) throw new ApiError(503, 'studyDataUnavailable');
  if (existing?.length) return existing;

  const { data: saved } = await db.from('lesson_progress').select('progress').eq('lesson_id', id).eq('user_id', user.id).maybeSingle();
  const parsedProgress = progressSchema.safeParse(saved?.progress);
  if (!parsedProgress.success || !parsedProgress.data.completedSteps.length) throw new ApiError(409, 'finishConceptFirst');
  const { data: rows, error: stepsError } = await db.from('lesson_steps').select('ordinal,content').eq('lesson_id', id).eq('language', parsedProgress.data.language).eq('approach', 'standard').eq('status', 'ready').order('ordinal');
  if (stepsError || !rows?.length) throw new ApiError(409, 'finishConceptFirst');
  const chunks = await sourceChunks(db, lesson.material_id);
  const inserts = rows.filter(row => parsedProgress.data.completedSteps.includes(row.ordinal)).map(row => {
    const step = stepSchema.parse(row.content);
    validateCitations(step, chunks, false);
    return { lesson_id: id, ordinal: row.ordinal, front: step.check.question, back: step.check.answer, citations: step.citations };
  });
  if (!inserts.length) throw new ApiError(409, 'finishConceptFirst');
  const admin = storageAdmin();
  const { error: saveError } = await admin.from('lesson_flashcards').upsert(inserts, { onConflict: 'lesson_id,ordinal', ignoreDuplicates: true });
  if (saveError) throw new ApiError(503, 'studyDataUnavailable');
  const { data: cards, error: readError } = await db.from('lesson_flashcards').select('*').eq('lesson_id', id).lte('due_at', new Date().toISOString()).order('ordinal');
  if (readError || !cards) throw new ApiError(503, 'studyDataUnavailable');
  return cards;
}

export async function getLessonFlashcards(id: string) {
  const { db } = await ownedLesson(id);
  const { data, error } = await db.from('lesson_flashcards').select('*').eq('lesson_id', id).order('ordinal');
  if (error) throw new ApiError(503, 'studyDataUnavailable');
  return data || [];
}

export async function dueFlashcards() {
  const { db, user } = await account();
  const { data: lessons, error: lessonError } = await db.from('lessons').select('id,title').eq('user_id', user.id).eq('status', 'ready').order('created_at', { ascending: false });
  if (lessonError) throw new ApiError(503, 'studyDataUnavailable');
  if (!lessons?.length) return [];
  const { data: cards, error } = await db.from('lesson_flashcards').select('*').in('lesson_id', lessons.map(item => item.id)).lte('due_at', new Date().toISOString()).order('due_at').limit(100);
  if (error) throw new ApiError(503, 'studyDataUnavailable');
  const titles = new Map<string,string>(lessons.map(item => [item.id, item.title] as [string,string]));
  return (cards || []).map(card => ({ ...card, lesson_title: titles.get(card.lesson_id) || '' }));
}

export async function reviewFlashcard(cardId: string, rating: string) {
  const id = z.string().uuid().parse(cardId), value = reviewRatingSchema.parse(rating);
  const { db } = await account();
  const { data, error } = await db.rpc('review_lesson_flashcard', { p_id: id, p_rating: value });
  if (error || !data) throw new ApiError(404, 'flashcardNotFound');
  return { dueAt: data };
}

export async function lessonQuiz(id: string, create = false) {
  const { db, user, lesson } = await ownedLesson(id);
  const admin = storageAdmin();
  const { data: saved, error } = await admin.from('lesson_quizzes').select('id,questions,created_at').eq('lesson_id', id).order('created_at', { ascending: false }).limit(1).maybeSingle();
  if (error) throw new ApiError(503, 'studyDataUnavailable');
  let quizId = saved?.id as string | undefined, quiz = saved ? quizSchema.parse({ questions: saved.questions }) : null;
  if (create && !quiz) {
    const outline = z.object({ title: z.string(), concepts: z.array(z.object({ title: z.string(), chunkIds: z.array(z.string()) })) }).parse(lesson.outline);
    const allChunks = await sourceChunks(db, lesson.material_id), referenced = new Set(outline.concepts.flatMap(item => item.chunkIds));
    const chunks = allChunks.filter(chunk => referenced.has(chunk.id)), context = chunks.map(chunk => ({ ...chunk, text: chunk.text.slice(0, 2500) }));
    if (!chunks.length) throw new ApiError(409, 'quizSourceUnavailable');
    const signal = AbortSignal.timeout(180000), model = provider();
    await moderate(user.id, { task: 'Create a safe source-based practice quiz', untrustedSources: context }, signal);
    quiz = await validatedGeneration({ provider: model, schema: quizSchema, system: prompt('test_generator') + '\nFor this lesson, return exactly eight single-choice questions. Every question needs exactly four distinct options, with answer copied exactly from the correct option. Use only source-supported questions and one or more exact source citations per question. Keep each question focused and age-appropriate.', data: { title: lesson.title, concepts: outline.concepts, untrustedSources: context }, maxTokens: 2800, hooks: hooks(user.id, 'quiz'), signal, validate: async value => {
      for (const question of value.questions) validateCitations({ citations: question.citations, grounding: 'source' }, chunks, true);
      await verify(user.id, value, context, signal);
      await moderate(user.id, { candidate: value }, signal);
    } });
    const { data: inserted, error: saveError } = await admin.from('lesson_quizzes').insert({ lesson_id: id, questions: quiz.questions }).select('id').single();
    if (saveError || !inserted) {
      const { data: raced } = await admin.from('lesson_quizzes').select('id,questions').eq('lesson_id', id).maybeSingle();
      if (!raced) throw new ApiError(409, 'studyDataUnavailable');
      quiz = quizSchema.parse({ questions: raced.questions });
      quizId = raced.id;
    } else quizId = inserted.id;
  }
  if (!quiz || !quizId) return null;
  return { id: quizId, createdAt: saved?.created_at || new Date().toISOString(), questions: quiz.questions.map(({ id: questionId, type, prompt: questionPrompt, options, difficulty, topic, citations }) => ({ id: questionId, type, prompt: questionPrompt, options, difficulty, topic, citations })) };
}

export async function submitQuiz(id: string, quizId: string, rawAnswers: unknown) {
  const { db, user } = await ownedLesson(id), quizKey = z.string().uuid().parse(quizId), answers = quizSubmissionSchema.parse(rawAnswers);
  const admin = storageAdmin();
  const { data: stored, error } = await admin.from('lesson_quizzes').select('id,questions').eq('id', quizKey).eq('lesson_id', id).single();
  if (error || !stored) throw new ApiError(404, 'quizNotFound');
  const quiz = quizSchema.parse({ questions: stored.questions });
  if (answers.length !== quiz.questions.length || new Set(answers.map(item => item.questionId)).size !== answers.length) throw new ApiError(422, 'invalidInput');
  if (answers.some(item => !quiz.questions.some(question => question.id === item.questionId) || (item.answer !== null && !quiz.questions.find(question => question.id === item.questionId)!.options.includes(item.answer)))) throw new ApiError(422, 'invalidInput');
  if (answers.some(item => item.answer === null)) throw new ApiError(422, 'answerEveryQuestion');
  const byId = new Map(answers.map(item => [item.questionId, item.answer]));
  const results = quiz.questions.map(question => {
    const answer = byId.get(question.id) ?? null;
    return { questionId: question.id, answer, correct: answer === question.answer };
  });
  const score = results.filter(item => item.correct).length;
  const { error: saveError } = await admin.from('quiz_attempts').insert({ quiz_id: quizKey, lesson_id: id, user_id: user.id, score, total: quiz.questions.length, answers: results });
  if (saveError) throw new ApiError(503, 'studyDataUnavailable');
  return { score, total: quiz.questions.length, results: results.map(result => ({ ...result, correctAnswer: quiz.questions.find(question => question.id === result.questionId)!.answer, explanation: quiz.questions.find(question => question.id === result.questionId)!.explanation })) };
}

export async function lessonExport(id: string) {
  const { db, lesson } = await ownedLesson(id);
  const admin = storageAdmin();
  const [progressResult, stepsResult, cardsResult, quizzesResult, attemptsResult] = await Promise.all([
    db.from('lesson_progress').select('progress,updated_at').eq('lesson_id', id).maybeSingle(),
    db.from('lesson_steps').select('ordinal,language,approach,content').eq('lesson_id', id).eq('status', 'ready').order('ordinal'),
    db.from('lesson_flashcards').select('ordinal,front,back,citations,due_at,last_rating').eq('lesson_id', id).order('ordinal'),
    admin.from('lesson_quizzes').select('id,questions,created_at').eq('lesson_id', id).order('created_at'),
    db.from('quiz_attempts').select('quiz_id,score,total,answers,created_at').eq('lesson_id', id).order('created_at')
  ]);
  if (progressResult.error || stepsResult.error || cardsResult.error || quizzesResult.error || attemptsResult.error) throw new ApiError(503, 'studyDataUnavailable');
  return { title: lesson.title, exportedAt: new Date().toISOString(), outline: lesson.outline, progress: progressResult.data?.progress || null, progressUpdatedAt: progressResult.data?.updated_at || null, steps: stepsResult.data || [], flashcards: cardsResult.data || [], quizzes: quizzesResult.data || [], quizAttempts: attemptsResult.data || [] };
}

