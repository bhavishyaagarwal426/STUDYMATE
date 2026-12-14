import { z } from 'zod';
export const tools = ['learn', 'exam', 'notes', 'homework', 'test'] as const;
export const inputKinds = ['topic', 'text', 'url', 'pdf', 'image', 'document'] as const;
export const stages = ['awaiting_upload', 'queued', 'scanning', 'extracting', 'structuring', 'ready', 'failed', 'cancelled', 'deleted'] as const;
export const MAX_FILE_BYTES = 100 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
export const extensions = ['pdf', 'png', 'jpg', 'jpeg', 'webp', 'txt', 'md', 'docx', 'pptx'] as const;
export const optionsSchema = z.object({
    depth: z.enum(['overview', 'standard', 'deep']).default('standard'),
    level: z.enum(['auto', 'beginner', 'intermediate', 'advanced']).default('auto'),
    language: z.enum(['en', 'hi', 'mr', 'bn', 'ta', 'te', 'kn', 'ml', 'gu', 'pa', 'or', 'ur']).default('en'),
    objective: z.string().trim().max(500).default(''),
    pageStart: z.number().int().min(1).max(500).default(1),
    pageEnd: z.number().int().min(1).max(500).nullable().default(null),
    rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]).default(0),
    crop: z.enum(['full', 'top', 'bottom', 'left', 'right']).default('full')
}).strict().refine(p => p.pageEnd === null || p.pageEnd >= p.pageStart, { message: 'invalidPages' });
export const materialSchema = z.object({
    tool: z.enum(tools), kind: z.enum(inputKinds), title: z.string().trim().max(160).default(''),
    input: z.string().trim().min(1).max(12000), options: optionsSchema.default({})
}).strict().superRefine((p, ctx) => {
    if (!['text', 'topic', 'url'].includes(p.kind))
        ctx.addIssue({ code: 'custom', path: ['kind'], message: 'useUpload' });
    if (p.kind === 'topic' && p.input.length > 300)
        ctx.addIssue({ code: 'custom', path: ['input'], message: 'topicTooLong' });
    if (p.kind === 'url') {
        try {
            const u = new URL(p.input);
            if (u.protocol !== 'https:' || u.username || u.password || (u.port && u.port !== '443'))
                throw new Error();
        }
        catch {
            ctx.addIssue({ code: 'custom', path: ['input'], message: 'publicHttpsOnly' });
        }
    }
});
export const uploadSchema = z.object({
    tool: z.enum(tools), name: z.string().min(1).max(180), size: z.number().int().min(1).max(MAX_FILE_BYTES),
    options: optionsSchema.default({})
}).strict().superRefine((file, ctx) => {
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!extensions.includes(ext as typeof extensions[number]))
        ctx.addIssue({ code: 'custom', path: ['name'], message: 'unsupportedFile' });
    if (['png', 'jpg', 'jpeg', 'webp'].includes(ext || '') && file.size > MAX_IMAGE_BYTES)
        ctx.addIssue({ code: 'custom', path: ['size'], message: 'imageTooLarge' });
});
export type MaterialOptions = z.infer<typeof optionsSchema>;
export type Tool = typeof tools[number];
export type Page = {
    number: number;
    text: string;
};
export type Section = {
    id: string;
    title: string;
    pageStart: number;
    pageEnd: number;
};
export type Structure = {
    title: string;
    pages: Page[];
    sections: Section[];
    words: number;
    estimatedMinutes: number;
    sourceType: 'text' | 'topic' | 'web' | 'pdf' | 'image' | 'document';
    warnings: string[];
};
export type Material = {
    id: string;
    user_id: string;
    tool: Tool;
    kind: typeof inputKinds[number];
    title: string;
    status: typeof stages[number];
    error: string | null;
    created_at: string;
    updated_at: string;
    options: MaterialOptions;
    structure: Structure | null;
    confirmed: boolean;
    file_path: string | null;
};
export const terminalStages = new Set(['ready', 'failed', 'cancelled', 'deleted']);
