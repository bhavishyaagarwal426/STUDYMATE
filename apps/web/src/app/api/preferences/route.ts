import { z } from 'zod';
import { account } from '@/server/account';
import { api, ApiError, protect, body } from '@/server/http';
import { rateLimit } from '@/server/rate-limit';
const schema = z.object({ theme: z.enum(['light', 'dark', 'amoled', 'sepia', 'night', 'contrast', 'system', 'schedule']), darkStart: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), lightStart: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), fontSize: z.number().min(14).max(28), font: z.enum(['default', 'serif', 'lexend']), lineHeight: z.number().min(1.6).max(2.2), letterSpacing: z.number().min(0).max(.12), reduceMotion: z.boolean(), textAlign:z.enum(['left','justify']).default('left'),readingTint:z.enum(['none','paper','mint','rose']).default('none'),warmTint:z.number().min(0).max(1).default(0),focusMode:z.boolean().default(false),readingRuler:z.boolean().default(false),bionic:z.boolean().default(false) }).strict();
export async function GET() { return api(async () => { const { db } = await account(); const { data, error } = await db.from('preferences').select('comfort').single(); if (error)
    throw new ApiError(500, 'tryAgain'); return data.comfort; }); }
export async function PATCH(request: Request) {
    return api(async () => {
        protect(request);
        const { db, user } = await account();
        await rateLimit(request, 'preferences', user.id);
        const parsed = schema.parse(await body(request));
        const { error } = await db.from('preferences').update({ comfort: parsed, updated_at: new Date().toISOString() }).eq('user_id', user.id);
        if (error)
            throw new ApiError(409, 'saveFailed');
        return parsed;
    });
}
