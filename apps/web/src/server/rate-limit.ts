import 'server-only';
import { createHash } from 'node:crypto';
import { ApiError } from './http';
const local = new Map<string, {
    count: number;
    until: number;
}>();
export async function rateLimit(request: Request, bucket: string, userId = 'anonymous') {
    // Trust the platform header only when explicitly configured for that deployment.
    const ip = process.env.TRUST_PROXY === 'true' ? request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown' : 'local';
    const window = Math.floor(Date.now() / 600000);
    const identities = [`ip:${ip}`, ...(userId === 'anonymous' ? [] : [`user:${userId}`])];
    const keys = identities.map(identity => 'studymate:' + createHash('sha256').update(`${bucket}:${identity}:${window}`).digest('hex'));
    for (const key of keys) {
        const limit = bucket === 'auth' ? 12 : bucket === 'material-poll' ? 600 : bucket === 'material-read' ? 180 : bucket === 'lesson-write' || bucket === 'lesson-read' ? 300 : 60;
        if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
            const response = await fetch(process.env.UPSTASH_REDIS_REST_URL, { method: 'POST', headers: { Authorization: `Bearer ${process.env.UPSTASH_REDIS_REST_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify(['EVAL', "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],660) end; return n", '1', key]), signal: AbortSignal.timeout(4000), cache: 'no-store' });
            if (!response.ok)
                throw new ApiError(503, 'tryAgain');
            const result = await response.json();
            if (typeof result.result !== 'number')
                throw new ApiError(503, 'tryAgain');
            if (result.result > limit)
                throw new ApiError(429, 'tooMany');
            continue;
        }
        if (process.env.NODE_ENV === 'production')
            throw new ApiError(503, 'rateLimitRequired');
        for (const [k, v] of local)
            if (v.until < Date.now())
                local.delete(k);
        const entry = local.get(key) || { count: 0, until: Date.now() + 660000 };
        entry.count++;
        local.set(key, entry);
        if (entry.count > limit)
            throw new ApiError(429, 'tooMany');
    }
}
