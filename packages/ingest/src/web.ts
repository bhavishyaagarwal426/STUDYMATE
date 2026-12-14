import { request } from 'node:https';
import { JSDOM } from 'jsdom';
import { Readability } from '@mozilla/readability';
import { publicUrl, resolvePublic } from './safe-url';
import { cleanText } from './text';
async function requestPage(url: URL, signal: AbortSignal): Promise<{
    redirect?: string;
    html?: string;
    type?: string;
}> {
    const address = await resolvePublic(url);
    signal.throwIfAborted();
    return new Promise((resolve, reject) => {
        let settled = false;
        const timer: { id?: ReturnType<typeof setTimeout> } = {};
        const done = (error?: Error, value?: {
            redirect?: string;
            html?: string;
            type?: string;
        }) => { if (settled)
            return; settled = true; if (timer.id)
            clearTimeout(timer.id); signal.removeEventListener('abort', abort); if (error)
            reject(error);
        else
            resolve(value!); };
        // Resolve once and pin this public IP for the request. TLS still validates the original host.
        const req = request(url, { agent: false, lookup: (_host, _options, callback) => callback(null, address.address, address.family),
            headers: { 'User-Agent': 'StudyMateIngest/0.1', 'Accept': 'text/html,text/plain', 'Accept-Encoding': 'identity' } }, res => {
            if ([301, 302, 303, 307, 308].includes(res.statusCode || 0)) {
                res.destroy();
                done(undefined, { redirect: res.headers.location });
                return;
            }
            if (res.statusCode !== 200) {
                res.destroy();
                done(new Error(res.statusCode === 401 || res.statusCode === 403 ? 'urlRestricted' : 'urlUnavailable'));
                return;
            }
            const type = res.headers['content-type']?.split(';')[0].trim() || '';
            if (!['text/html', 'text/plain', 'application/xhtml+xml'].includes(type) || !['identity', undefined].includes(res.headers['content-encoding'])) {
                res.destroy();
                done(new Error('unsupportedWebPage'));
                return;
            }
            let size = 0;
            const chunks: Buffer[] = [];
            res.on('data', (chunk: Buffer) => { size += chunk.length; if (size > 2 * 1024 * 1024) {
                res.destroy();
                done(new Error('webTooLarge'));
            }
            else
                chunks.push(chunk); });
            res.on('end', () => done(undefined, { html: Buffer.concat(chunks).toString('utf8'), type }));
            res.on('error', () => done(new Error('urlUnavailable')));
        });
        const abort = () => { req.destroy(); done(new Error('cancelled')); };
        signal.addEventListener('abort', abort, { once: true });
        timer.id = setTimeout(() => { req.destroy(); done(new Error('urlTimeout')); }, 15000);
        req.setTimeout(10000, () => { req.destroy(); done(new Error('urlTimeout')); });
        req.on('error', () => done(new Error('urlUnavailable')));
        req.end();
    });
}
export async function extractWeb(input: string, signal: AbortSignal) {
    let url = publicUrl(input);
    if (/(^|\.)(youtube\.com|youtu\.be)$/.test(url.hostname))
        throw new Error('youtubeNeedsTranscript');
    for (let redirect = 0; redirect <= 3; redirect++) {
        const response = await requestPage(url, signal);
        if (response.redirect) {
            if (redirect === 3)
                throw new Error('tooManyRedirects');
            url = publicUrl(new URL(response.redirect, url).href);
            continue;
        }
        if (!response.html)
            throw new Error('emptySource');
        if (response.type === 'text/plain')
            return { title: url.hostname, text: cleanText(response.html) };
        // jsdom does not execute scripts or load external resources with these options.
        const dom = new JSDOM(response.html, { url: url.href });
        try {
            dom.window.document.querySelectorAll('script,style,noscript,iframe,svg,[hidden],[aria-hidden="true"]').forEach(node => node.remove());
            const article = new Readability(dom.window.document).parse();
            if (!article?.textContent?.trim())
                throw new Error('emptySource');
            return { title: (article.title || url.hostname).slice(0, 160), text: cleanText(article.textContent) };
        }
        finally {
            dom.window.close();
        }
    }
    throw new Error('tooManyRedirects');
}
