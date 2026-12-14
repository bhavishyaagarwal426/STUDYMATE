import { createHash } from 'node:crypto';
import { optionsSchema, type Structure, type Page } from '@studymate/core/material';
import { makeStructure, chunkPages } from '@studymate/ingest/text';
import { validateSignature, extractDocument } from '@studymate/ingest/files';
import { extractPdf } from '@studymate/ingest/pdf';
import { ocrImage } from '@studymate/ingest/ocr';
import { extractWeb } from '@studymate/ingest/web';
import { scanFile } from '@studymate/ingest/scan';
import { service, bucket } from './storage';
const safeErrors = new Set(['fileMissing', 'fileSizeMismatch', 'fileTypeMismatch', 'imageTooLarge', 'pdfTooLong', 'invalidPages', 'ocrPageLimit', 'passwordProtected', 'emptyOcr', 'invalidImage', 'emptySource', 'sourceTooLarge', 'scannerUnavailable', 'unsafeFile', 'publicHttpsOnly', 'blockedUrl', 'urlRestricted', 'urlUnavailable', 'unsupportedWebPage', 'webTooLarge', 'urlTimeout', 'tooManyRedirects', 'youtubeNeedsTranscript', 'documentTooComplex', 'invalidDocument']);
export async function processMaterial(materialId: string, leaseToken: string, shutdown: AbortSignal) {
    const db = service(), controller = new AbortController();
    const stop = () => controller.abort();
    shutdown.addEventListener('abort', stop, { once: true });
    const timeout = setTimeout(stop, 300000);
    let heartbeatBusy = false;
    const heartbeat = setInterval(async () => {
        if (heartbeatBusy)
            return;
        heartbeatBusy = true;
        try {
            const { data, error } = await db.rpc('heartbeat_material', { p_id: materialId, p_token: leaseToken });
            if (error || !data)
                controller.abort();
        }
        catch {
            controller.abort();
        }
        finally {
            heartbeatBusy = false;
        }
    }, 15000);
    async function advance(status: string, extra: Record<string, unknown> = {}) {
        controller.signal.throwIfAborted();
        const { data, error } = await db.rpc('advance_material', { p_id: materialId, p_token: leaseToken, p_status: status, ...extra });
        if (error || !data)
            throw new Error('leaseLost');
    }
    let filePath: string | null = null;
    try {
        const { data: material, error } = await db.from('materials').select('*').eq('id', materialId).single();
        if (error || !material)
            throw new Error('leaseLost');
        filePath = material.file_path;
        const options = optionsSchema.parse(material.options);
        let pages: Page[] = [], warnings: string[] = [], title = material.title;
        let sourceType: Structure['sourceType'] = material.kind, hash: string | undefined;
        if (material.file_path) {
            await advance('scanning');
            const { data: file, error: downloadError } = await db.storage.from(bucket).download(material.file_path);
            if (downloadError || !file)
                throw new Error('fileMissing');
            if (file.size !== Number(material.declared_size) || file.size > 104857600)
                throw new Error('fileSizeMismatch');
            const bytes = Buffer.from(await file.arrayBuffer()), extension = material.file_path.split('.').pop()!;
            if (['png', 'jpg', 'jpeg', 'webp'].includes(extension) && bytes.length > 20971520)
                throw new Error('imageTooLarge');
            await scanFile(bytes, controller.signal);
            validateSignature(bytes, extension);
            hash = createHash('sha256').update(bytes).digest('hex');
            const { data: cached } = await db.from('materials').select('structure').eq('user_id', material.user_id).eq('file_hash', hash).eq('kind', material.kind).eq('status', 'ready').eq('options', JSON.stringify(options)).is('deleted_at', null).limit(1).maybeSingle();
            if (cached?.structure) {
                const reused: Structure = { ...cached.structure, title: title || cached.structure.title };
                await advance('structuring');
                await advance('ready', { p_structure: reused, p_chunks: chunkPages(reused.pages), p_hash: hash });
                return;
            }
            await advance('extracting');
            if (extension === 'pdf') {
                const result = await extractPdf(bytes, options, controller.signal);
                pages = result.pages;
                warnings = result.warnings;
                sourceType = 'pdf';
            }
            else if (['png', 'jpg', 'jpeg', 'webp'].includes(extension)) {
                const result = await ocrImage(bytes, options, controller.signal);
                pages = [{ number: 1, text: result.text }];
                sourceType = 'image';
                if (result.lowConfidence)
                    warnings.push('lowOcrQuality');
            }
            else {
                pages = await extractDocument(bytes, extension, controller.signal);
                sourceType = 'document';
                warnings.push('layoutSimplified');
            }
        }
        else {
            await advance('extracting');
            if (material.kind === 'url') {
                const result = await extractWeb(material.input, controller.signal);
                pages = [{ number: 1, text: result.text }];
                title = title || result.title;
                sourceType = 'web';
            }
            else {
                pages = [{ number: 1, text: material.input }];
                sourceType = material.kind === 'topic' ? 'topic' : 'text';
                if (sourceType === 'topic')
                    warnings.push('topicOnly');
            }
            hash = createHash('sha256').update(material.input).digest('hex');
        }
        if (!pages.some(page => page.text.trim()))
            throw new Error('emptySource');
        if (pages.reduce((sum, page) => sum + Buffer.byteLength(page.text), 0) > 2 * 1024 * 1024)
            throw new Error('sourceTooLarge');
        await advance('structuring');
        const structure = makeStructure(pages, sourceType, title, warnings);
        await advance('ready', { p_structure: structure, p_chunks: chunkPages(structure.pages), p_hash: hash });
        console.log(JSON.stringify({ event: 'material_ready', materialId }));
    }
    catch (error) {
        if (shutdown.aborted)
            return; // Leave the lease for recovery by another worker.
        const code = controller.signal.aborted ? 'processingTimeout' : error instanceof Error && safeErrors.has(error.message) ? error.message : 'extractionFailed';
        // A stale/cancelled lease cannot publish a result or overwrite cancellation.
        const { data: failed } = await db.rpc('advance_material', { p_id: materialId, p_token: leaseToken, p_status: 'failed', p_error: code });
        if (failed && filePath)
            await db.from('storage_cleanup').insert({ object_path: filePath });
        console.error(JSON.stringify({ event: 'material_failed', materialId, code }));
    }
    finally {
        clearInterval(heartbeat);
        clearTimeout(timeout);
        shutdown.removeEventListener('abort', stop);
    }
}
