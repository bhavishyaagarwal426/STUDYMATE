import { fromBuffer, type ZipFile } from 'yauzl';
import { XMLParser } from 'fast-xml-parser';
import type { Page } from '@studymate/core/material';
export function validateSignature(bytes: Buffer, extension: string) {
    const ext = extension.toLowerCase(), head = bytes.subarray(0, 16);
    if (ext === 'pdf' && head.subarray(0, 5).toString() === '%PDF-')
        return;
    if (ext === 'png' && head.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])))
        return;
    if (['jpg', 'jpeg'].includes(ext) && head[0] === 255 && head[1] === 216 && head[2] === 255)
        return;
    if (ext === 'webp' && head.subarray(0, 4).toString() === 'RIFF' && head.subarray(8, 12).toString() === 'WEBP')
        return;
    if (['docx', 'pptx'].includes(ext) && head[0] === 80 && head[1] === 75 && head[2] === 3 && head[3] === 4)
        return;
    if (['txt', 'md'].includes(ext) && !bytes.includes(0)) {
        try {
            new TextDecoder('utf-8', { fatal: true }).decode(bytes);
            return;
        }
        catch { /* Reject binary or invalid UTF-8 masquerading as text. */ }
    }
    throw new Error('fileTypeMismatch');
}
function zipParts(bytes: Buffer, extension: string, signal: AbortSignal) {
    return new Promise<Map<string, Buffer>>((resolve, reject) => {
        fromBuffer(bytes, { lazyEntries: true, validateEntrySizes: true }, (error, zip) => {
            if (error || !zip) {
                reject(new Error('invalidDocument'));
                return;
            }
            let count = 0, total = 0, actualTotal = 0, done = false;
            const parts = new Map<string, Buffer>();
            const finish = (error?: Error) => { if (done)
                return; done = true; signal.removeEventListener('abort', abort); zip.close(); if (error)
                reject(error);
            else
                resolve(parts); };
            const abort = () => finish(new Error('cancelled'));
            signal.addEventListener('abort', abort, { once: true });
            const next = (file: ZipFile) => { if (signal.aborted)
                abort();
            else
                file.readEntry(); };
            zip.on('error', () => finish(new Error('invalidDocument')));
            zip.on('end', () => finish());
            zip.on('entry', entry => {
                count++;
                total += entry.uncompressedSize;
                if (count > 3000 || total > 20 * 1024 * 1024 || entry.uncompressedSize > 4 * 1024 * 1024 || entry.fileName.includes('..') || entry.generalPurposeBitFlag & 1) {
                    finish(new Error('documentTooComplex'));
                    return;
                }
                const keep = extension === 'docx' ? entry.fileName === 'word/document.xml' : /^ppt\/slides\/slide\d+\.xml$/.test(entry.fileName);
                if (!keep) {
                    next(zip);
                    return;
                }
                zip.openReadStream(entry, (error, stream) => {
                    if (error || !stream) {
                        finish(new Error('invalidDocument'));
                        return;
                    }
                    const chunks: Buffer[] = [];
                    stream.on('data', (chunk: Buffer) => { actualTotal += chunk.length; if (actualTotal > 20 * 1024 * 1024) {
                        stream.destroy();
                        finish(new Error('documentTooComplex'));
                    }
                    else
                        chunks.push(chunk); });
                    stream.on('error', () => finish(new Error('invalidDocument')));
                    stream.on('end', () => { if (done)
                        return; parts.set(entry.fileName, Buffer.concat(chunks)); next(zip); });
                });
            });
            next(zip);
        });
    });
}
function xmlText(xml: string): string {
    if (/<!DOCTYPE|<!ENTITY/i.test(xml))
        throw new Error('invalidDocument');
    const parser = new XMLParser({ ignoreAttributes: true, processEntities: false, trimValues: false, preserveOrder: true });
    const collect = (value: unknown): string => {
        if (Array.isArray(value))
            return value.map(collect).join('');
        if (!value || typeof value !== 'object')
            return '';
        return Object.entries(value).map(([key, item]) => key === '#text' ? String(item) : collect(item) + (/(^|:)(p|br|tr)$/.test(key) ? '\n' : '')).join('');
    };
    return collect(parser.parse(xml));
}
export async function extractDocument(bytes: Buffer, extension: string, signal: AbortSignal): Promise<Page[]> {
    if (['txt', 'md'].includes(extension))
        return [{ number: 1, text: new TextDecoder('utf-8', { fatal: true }).decode(bytes) }];
    const parts = await zipParts(bytes, extension, signal);
    const names = [...parts.keys()].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    if (!names.length || names.length > 500)
        throw new Error('invalidDocument');
    return names.map((name, index) => ({ number: index + 1, text: xmlText(parts.get(name)!.toString('utf8')) }));
}
