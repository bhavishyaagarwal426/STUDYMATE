import type { Page, Section, Structure } from '@studymate/core/material';
export function cleanText(text: string): string {
    return text.normalize('NFKC').replace(/\u0000/g, '').replace(/\u00ad/g, '').replace(/([\p{L}])-\r?\n(?=[\p{L}])/gu, '$1')
        .replace(/[\t ]+/g, ' ').replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
export function makeStructure(pages: Page[], sourceType: Structure['sourceType'], title = '', warnings: string[] = []): Structure {
    const cleaned = pages.map(page => ({ ...page, text: cleanText(page.text) }));
    const sections: Section[] = [];
    for (const page of cleaned) {
        const lines = page.text.split('\n').filter(Boolean);
        const headings = lines.filter(line => line.length < 100 && (/^#{1,6}\s/.test(line) || /^(chapter|section|unit|अध्याय|पाठ)\s+[\dIVX]/i.test(line)));
        if (!headings.length && (page.number === cleaned[0]?.number || sourceType === 'image'))
            headings.push(lines[0]?.slice(0, 80) || title || 'Untitled');
        for (const heading of headings.slice(0, 50))
            sections.push({ id: `section-${sections.length + 1}`, title: heading.replace(/^#+\s*/, ''), pageStart: page.number, pageEnd: page.number });
    }
    sections.forEach((section, index) => { section.pageEnd = Math.max(section.pageStart, (sections[index + 1]?.pageStart ?? cleaned.at(-1)?.number ?? 1)); });
    const words = cleaned.reduce((sum, page) => sum + page.text.split(/\s+/).filter(Boolean).length, 0);
    return { title: title.trim().slice(0, 160) || sections[0]?.title || 'Untitled', pages: cleaned, sections: sections.slice(0, 100), words, estimatedMinutes: Math.max(1, Math.ceil(words / 120)), sourceType, warnings };
}
export function chunkPages(pages: Page[], maxCharacters = 2400, overlap = 240) {
    const chunks: Array<{
        index: number;
        text: string;
        page_start: number;
        page_end: number;
    }> = [];
    for (const page of pages) {
        const text = cleanText(page.text);
        let start = 0;
        while (start < text.length) {
            let end = Math.min(start + maxCharacters, text.length);
            const boundary = text.lastIndexOf(' ', end);
            if (end < text.length && boundary > start + maxCharacters / 2)
                end = boundary;
            chunks.push({ index: chunks.length, text: text.slice(start, end), page_start: page.number, page_end: page.number });
            if (end === text.length)
                break;
            start = Math.max(start + 1, end - overlap);
        }
    }
    return chunks;
}
