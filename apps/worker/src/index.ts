import { config } from 'dotenv';
import { setTimeout as delay } from 'node:timers/promises';
import { service, cleanStorage } from './storage';
import { supervise } from './supervisor';
config({ path: new URL('../../../.env.worker', import.meta.url) });
const shutdown = new AbortController();
for (const signal of ['SIGINT', 'SIGTERM'] as const)
    process.on(signal, () => shutdown.abort());
if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.log('Worker not configured. Public demos still run. Configure .env.worker to enable background ingestion.');
}
else {
    const db = service();
    let lastCleanup = 0;
    console.log(JSON.stringify({ event: 'worker_started', concurrency: 1 }));
    while (!shutdown.signal.aborted) {
        try {
            if (Date.now() - lastCleanup > 60000) {
                await cleanStorage();
                lastCleanup = Date.now();
            }
            const { data, error } = await db.rpc('claim_material_job');
            if (error)
                throw new Error('queueUnavailable');
            if (data)
                await supervise(data.materialId, data.leaseToken, shutdown.signal);
            else
                await delay(2000, undefined, { signal: shutdown.signal });
        }
        catch {
            if (!shutdown.signal.aborted) {
                console.error(JSON.stringify({ event: 'worker_retry' }));
                await delay(5000, undefined, { signal: shutdown.signal }).catch(() => { });
            }
        }
    }
}
