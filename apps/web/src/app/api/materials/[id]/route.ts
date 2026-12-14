import { api, ApiError, protect } from '@/server/http';
import { createMaterialRequest, ownedMaterial } from '@/server/materials';
import { rateLimit } from '@/server/rate-limit';
type Context = {
    params: Promise<{
        id: string;
    }>;
};
// Named creation aliases share the same validator, quotas and idempotency behavior.
export async function POST(request: Request, { params }: Context) {
    return api(async () => {
        const { id } = await params;
        if (id !== 'text' && id !== 'topic' && id !== 'url')
            throw new ApiError(404, 'notFoundTitle');
        return createMaterialRequest(request, id);
    });
}
export async function DELETE(request: Request, { params }: Context) {
    return api(async () => {
        protect(request);
        const { id } = await params, { db, user } = await ownedMaterial(id);
        await rateLimit(request, 'material-write', user.id);
        const { error } = await db.rpc('change_material', { p_id: id, p_action: 'delete' });
        if (error)
            throw new ApiError(409, 'materialActionFailed');
        return { ok: true };
    });
}
