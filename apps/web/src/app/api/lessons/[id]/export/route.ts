import { api, ApiError } from '@/server/http';
import { lessonExport } from '@/server/study-tools';
import { account } from '@/server/account';
import { rateLimit } from '@/server/rate-limit';
type Context = { params: Promise<{ id: string }> };
export async function GET(request: Request, { params }: Context) {
  const { id } = await params, format = new URL(request.url).searchParams.get('format') || 'markdown';
  if (!['markdown','json'].includes(format)) return api(async () => { throw new ApiError(422, 'invalidInput'); });
  try {
    const { user } = await account();
    await rateLimit(request, 'lesson-read', user.id);
    const data = await lessonExport(id);
    if (format === 'json') return new Response(JSON.stringify(data, null, 2), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="studymate-${id}.json"`, 'Cache-Control': 'no-store' } });
    const lines = [`# ${data.title}`, '', `Exported ${data.exportedAt}`, '', '## Lesson outline', '', ...((data.outline?.concepts || []).map((concept: { title: string }, index: number) => `${index + 1}. ${concept.title}`)), ''];
    for (const row of data.steps) {
      const content = row.content as { title?: string; explanation?: string; example?: string; citations?: Array<{ quote: string }> };
      lines.push(`## ${content.title || `Concept ${row.ordinal + 1}`}`, '', content.explanation || '', '', `Example: ${content.example || ''}`, '');
      for (const citation of content.citations || []) lines.push(`> ${citation.quote}`, '');
    }
    if (data.progress?.notes?.length) lines.push('## My notes', '', ...data.progress.notes.map((note: { step: number; text: string }) => `- Concept ${note.step + 1}: ${note.text}`), '');
    if (data.flashcards.length) lines.push('## Flashcards', '', ...data.flashcards.flatMap((card: { front: string; back: string }) => [`**Q:** ${card.front}`, '', `**A:** ${card.back}`, '']), '');
    for (const [quizIndex, quiz] of data.quizzes.entries()) {
      lines.push(`## Practice quiz ${quizIndex + 1}`, '');
      for (const [questionIndex, question] of (quiz.questions as Array<{ prompt: string; options: string[]; answer: string; explanation: string; citations?: Array<{ quote: string }> }>).entries()) {
        lines.push(`${questionIndex + 1}. ${question.prompt}`, '', ...question.options.map((option: string) => `- ${option}`), '', `Answer: ${question.answer}`, '', question.explanation, '');
        for (const citation of question.citations || []) lines.push(`> ${citation.quote}`, '');
      }
    }
    if (data.quizAttempts.length) lines.push('## Quiz attempts', '', ...data.quizAttempts.map((attempt: { score: number; total: number; created_at: string }) => `- ${attempt.score}/${attempt.total} · ${attempt.created_at}`), '');
    return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/markdown; charset=utf-8', 'Content-Disposition': `attachment; filename="studymate-${id}.md"`, 'Cache-Control': 'no-store' } });
  } catch (error) {
    return api(async () => { throw error; });
  }
}
