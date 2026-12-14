import { schemas } from '@studymate/core/account';
import { account } from '@/server/account';
import { api, ApiError, protect, body } from '@/server/http';
import { rateLimit } from '@/server/rate-limit';
export async function POST(request: Request, { params }: {
    params: Promise<{
        step: string;
    }>;
}) {
    return api(async () => {
        protect(request);
        const { db, user } = await account();
        await rateLimit(request, 'profile', user.id);
        const { step } = await params;
        const number = Number(step);
        if (!Number.isInteger(number) || number < 1 || number > 5)
            throw new ApiError(404, 'invalidInput');
        const data = schemas[number - 1].parse(await body(request));
        const { error } = await db.rpc('save_onboarding', { p_step: number, p_data: data });
        if (error)
            throw new ApiError(409, 'saveFailed');
        return { step: Math.min(6, number + 1) };
    });
}
