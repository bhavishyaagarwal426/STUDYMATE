import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createWorker } from 'tesseract.js';
import type { MaterialOptions } from '@studymate/core/material';
const ocrLanguages: Record<string, string> = { en: 'eng', hi: 'hin', mr: 'mar', bn: 'ben', ta: 'tam', te: 'tel', kn: 'kan', ml: 'mal', gu: 'guj', pa: 'pan', or: 'ori', ur: 'urd' };
export async function ocrImage(bytes: Buffer, options: MaterialOptions, signal: AbortSignal) {
    signal.throwIfAborted();
    let image = sharp(bytes, { limitInputPixels: 40000000, failOn: 'error' }).rotate();
    const metadata = await image.metadata();
    if (!metadata.width || !metadata.height || metadata.pages && metadata.pages > 1)
        throw new Error('invalidImage');
    // Normalize EXIF orientation before applying the student's crop and rotation.
    const normalized = await image.png().toBuffer();
    image = sharp(normalized, { limitInputPixels: 40000000 });
    const size = await image.metadata(), w = size.width!, h = size.height!;
    if (options.crop !== 'full') {
        const width = ['left', 'right'].includes(options.crop) ? Math.floor(w / 2) : w;
        const height = ['top', 'bottom'].includes(options.crop) ? Math.floor(h / 2) : h;
        image = image.extract({ left: options.crop === 'right' ? w - width : 0, top: options.crop === 'bottom' ? h - height : 0, width, height });
    }
    const prepared = await image.rotate(options.rotation).resize({ width: 2500, height: 2500, fit: 'inside', withoutEnlargement: true }).greyscale().normalize().png().toBuffer();
    const lang = ocrLanguages[options.language] || 'eng';
    const cachePath = join(tmpdir(), 'studymate-ocr-models');
    await mkdir(cachePath, { recursive: true });
    const worker = await createWorker(lang === 'eng' ? 'eng' : `${lang}+eng`, 1, {
        cachePath,
        ...(process.env.OCR_LANG_PATH ? { langPath: process.env.OCR_LANG_PATH } : {}),
        errorHandler: () => { } // Avoid logging private OCR input or worker message contents.
    });
    const abort = () => { void worker.terminate(); };
    signal.addEventListener('abort', abort, { once: true });
    try {
        signal.throwIfAborted();
        const { data } = await worker.recognize(prepared);
        if (!data.text.trim())
            throw new Error('emptyOcr');
        return { text: data.text, lowConfidence: data.confidence < 65 };
    }
    finally {
        signal.removeEventListener('abort', abort);
        await worker.terminate().catch(() => { });
    }
}
