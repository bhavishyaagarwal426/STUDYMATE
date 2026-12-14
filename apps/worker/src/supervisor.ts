import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { service } from './storage';
// Keep parsing out of the queue process. A blocked parser cannot prevent the
// parent from renewing a lease, enforcing a deadline, or stopping a cancelled job.
export async function supervise(materialId: string, leaseToken: string, shutdown: AbortSignal) {
    const db = service();
    await new Promise<void>(resolve => {
        const child = spawn(process.execPath, ['--max-old-space-size=512', '--import', 'tsx', fileURLToPath(new URL('./run-job.ts', import.meta.url)), materialId, leaseToken], { stdio: ['ignore', 'inherit', 'inherit'], env: process.env });
        let stopping = false, pulsing = false, killTimer: ReturnType<typeof setTimeout> | undefined;
        const stop = () => { if (stopping)
            return; stopping = true; child.kill('SIGTERM'); killTimer = setTimeout(() => child.kill('SIGKILL'), 3000); };
        const deadline = setTimeout(async () => {
            stop();
            await db.rpc('advance_material', { p_id: materialId, p_token: leaseToken, p_status: 'failed', p_error: 'processingTimeout' });
        }, 310000);
        const heartbeat = setInterval(async () => {
            if (pulsing || stopping)
                return;
            pulsing = true;
            try {
                const { data, error } = await db.rpc('heartbeat_material', { p_id: materialId, p_token: leaseToken });
                if (error || !data)
                    stop();
            }
            catch {
                stop();
            }
            finally {
                pulsing = false;
            }
        }, 15000);
        shutdown.addEventListener('abort', stop, { once: true });
        let finished = false;
        const finish = () => { if (finished)
            return; finished = true; clearInterval(heartbeat); clearTimeout(deadline); clearTimeout(killTimer); shutdown.removeEventListener('abort', stop); resolve(); };
        child.once('error', finish);
        child.once('exit', finish);
        if (shutdown.aborted)
            stop();
    });
}
