import 'server-only';
import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
export class ApiError extends Error {
    constructor(public status: number, public code: string) { super(code); }
}
export function origin() { const value = process.env.APP_ORIGIN; if (!value)
    throw new ApiError(503, 'notConfigured'); return new URL(value).origin; }
export function protect(request: Request) {
    if (request.headers.get('origin') !== origin())
        throw new ApiError(403, 'originDenied');
    if (!request.headers.get('content-type')?.startsWith('application/json'))
        throw new ApiError(415, 'jsonRequired');
}
export async function body(request: Request, maxBytes = 16384) {
    // Read a bounded stream instead of trusting Content-Length.
    const reader = request.body?.getReader();
    if (!reader)
        throw new ApiError(400, 'invalidInput');
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
        const { done, value } = await reader.read();
        if (done)
            break;
        size += value.byteLength;
        if (size > maxBytes) {
            await reader.cancel();
            throw new ApiError(413, 'tooLarge');
        }
        chunks.push(value);
    }
    try {
        return JSON.parse(Buffer.concat(chunks).toString('utf8'));
    }
    catch {
        throw new ApiError(400, 'invalidInput');
    }
}
export async function api(work: () => Promise<unknown>) {
    const requestId = crypto.randomUUID();
    try {
        return NextResponse.json({ data: await work(), requestId }, { headers: { 'Cache-Control': 'no-store', 'X-Request-ID': requestId } });
    }
    catch (error) {
        const status = error instanceof ApiError ? error.status : error instanceof ZodError ? 422 : 500;
        const code = error instanceof ApiError ? error.code : error instanceof ZodError ? 'invalidInput' : 'tryAgain';
        // Do not log request bodies, credentials, email addresses, or SDK error messages.
        console.error(JSON.stringify({ requestId, status, code }));
        return NextResponse.json({ error: { code }, requestId }, { status, headers: { 'Cache-Control': 'no-store', 'X-Request-ID': requestId } });
    }
}
