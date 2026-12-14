import { z } from 'zod';
import { account } from '@/server/account';
import { api, ApiError } from '@/server/http';
import { rateLimit } from '@/server/rate-limit';
import { createMaterialRequest, listColumns } from '@/server/materials';
export async function POST(request: Request) { return api(() => createMaterialRequest(request)); }
export async function GET(request: Request) {
    return api(async () => {
        const { db, user } = await account();
        await rateLimit(request, 'material-read', user.id);
        const url = new URL(request.url), page = z.coerce.number().int().min(1).max(10000).parse(url.searchParams.get('page') || 1);
        const { data, error, count } = await db.from('materials').select(listColumns, { count: 'exact' }).eq('user_id', user.id).is('deleted_at', null).order('created_at', { ascending: false }).range((page - 1) * 20, page * 20 - 1);
        if (error)
            throw new ApiError(500, 'tryAgain');
        return { items: data, total: count, page, pageSize: 20 };
    });
}
