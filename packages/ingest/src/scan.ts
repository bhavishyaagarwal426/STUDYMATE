import { createConnection } from 'node:net';
export async function scanFile(bytes: Buffer, signal: AbortSignal) {
    signal.throwIfAborted();
    if (!process.env.CLAMAV_HOST)
        throw new Error('scannerUnavailable');
    await new Promise<void>((resolve, reject) => {
        const socket = createConnection({ host: process.env.CLAMAV_HOST!, port: Number(process.env.CLAMAV_PORT || 3310) });
        let answer = '', done = false;
        const finish = (error?: Error) => { if (done)
            return; done = true; socket.destroy(); signal.removeEventListener('abort', abort); if (error)
            reject(error);
        else
            resolve(); };
        const abort = () => finish(new Error('cancelled'));
        signal.addEventListener('abort', abort, { once: true });
        socket.setTimeout(30000, () => finish(new Error('scannerUnavailable')));
        socket.on('error', () => finish(new Error('scannerUnavailable')));
        socket.on('connect', async () => {
            try {
                socket.write('zINSTREAM\0');
                for (let offset = 0; offset < bytes.length; offset += 65536) {
                    signal.throwIfAborted();
                    const piece = bytes.subarray(offset, offset + 65536), length = Buffer.alloc(4);
                    length.writeUInt32BE(piece.length);
                    socket.write(length);
                    if (!socket.write(piece))
                        await new Promise<void>((yes, no) => { const drain = () => { cleanup(); yes(); }; const failed = () => { cleanup(); no(new Error('scannerUnavailable')); }; const cleanup = () => { socket.off('drain', drain); socket.off('close', failed); }; socket.once('drain', drain); socket.once('close', failed); });
                }
                socket.write(Buffer.alloc(4));
            }
            catch {
                finish(new Error(signal.aborted ? 'cancelled' : 'scannerUnavailable'));
            }
        });
        socket.on('data', (chunk: Buffer) => {
            answer += chunk.toString();
            if (answer.length > 2048) {
                finish(new Error('scannerUnavailable'));
                return;
            }
            if (answer.includes('\0') || answer.includes('\n'))
                finish(/: OK[\0\n]/.test(answer) ? undefined : new Error(answer.includes('FOUND') ? 'unsafeFile' : 'scannerUnavailable'));
        });
        socket.on('end', () => { if (!done)
            finish(new Error('scannerUnavailable')); });
    });
}
