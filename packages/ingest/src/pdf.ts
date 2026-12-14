import { createCanvas, DOMMatrix, ImageData, Path2D } from '@napi-rs/canvas';
import type { MaterialOptions, Page } from '@studymate/core/material';
import { ocrImage } from './ocr';
export async function extractPdf(bytes: Buffer, options: MaterialOptions, signal: AbortSignal) {
    // PDF.js needs these DOM geometry primitives in the Node worker, not in the web bundle.
    Object.assign(globalThis, { DOMMatrix, ImageData, Path2D });
    const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
    signal.throwIfAborted();
    const task = getDocument({ data: new Uint8Array(bytes), useSystemFonts: true, disableFontFace: true, stopAtErrors: true });
    const abort = () => { void task.destroy(); };
    signal.addEventListener('abort', abort, { once: true });
    const pages: Page[] = [], warnings = new Set<string>();
    let ocrPages = 0;
    try {
        const pdf = await task.promise;
        if (pdf.numPages > 500)
            throw new Error('pdfTooLong');
        if (options.pageStart > pdf.numPages || (options.pageEnd !== null && options.pageEnd > pdf.numPages))
            throw new Error('invalidPages');
        const end = options.pageEnd ?? pdf.numPages;
        for (let number = options.pageStart; number <= end; number++) {
            signal.throwIfAborted();
            const page = await pdf.getPage(number);
            const content = await page.getTextContent();
            let text = '';
            for (const item of content.items)
                if ('str' in item)
                    text += item.str + (item.hasEOL ? '\n' : ' ');
            if (text.trim().length < 30) {
                if (++ocrPages > 20)
                    throw new Error('ocrPageLimit');
                const initial = page.getViewport({ scale: 1 });
                const scale = Math.min(2, 2500 / Math.max(initial.width, initial.height));
                const viewport = page.getViewport({ scale });
                const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
                const render = page.render({ canvasContext: canvas.getContext('2d'), canvas, viewport } as unknown as Parameters<typeof page.render>[0]);
                await render.promise;
                const ocr = await ocrImage(canvas.toBuffer('image/png'), { ...options, rotation: 0, crop: 'full' }, signal);
                text = ocr.text;
                warnings.add('scannedPdf');
                if (ocr.lowConfidence)
                    warnings.add('lowOcrQuality');
            }
            pages.push({ number, text });
            page.cleanup();
        }
        return { pages, warnings: [...warnings] };
    }
    catch (error) {
        if (error instanceof Error && error.name === 'PasswordException')
            throw new Error('passwordProtected');
        throw error;
    }
    finally {
        signal.removeEventListener('abort', abort);
        await task.destroy().catch(() => { });
    }
}
