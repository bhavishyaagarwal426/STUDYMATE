import { z } from 'zod';
import { api, body, protect } from '@/server/http';
import { dueFlashcards, reviewFlashcard } from '@/server/study-tools';
import { rateLimit } from '@/server/rate-limit';
import { account } from '@/server/account';
export async function GET(request: Request) { return api(async () => {
  const { user } = await account();
  await rateLimit(request, 'lesson-read', user.id);
  return dueFlashcards();
}); }
export async function POST(request: Request) { return api(async () => {
  protect(request);
  const { user } = await account();
  await rateLimit(request, 'lesson-write', user.id);
  const input = z.object({ cardId: z.string().uuid(), rating: z.enum(['again','hard','good','easy']) }).strict().parse(await body(request));
  return reviewFlashcard(input.cardId, input.rating);
}); }
