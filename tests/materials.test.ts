import { describe, it, expect } from 'vitest';
import { materialSchema, uploadSchema, optionsSchema } from '../packages/core/src/material';
describe('material input contract', () => {
    it('accepts all five tools with the same options', () => {
        for (const tool of ['learn', 'exam', 'notes', 'homework', 'test'])
            expect(materialSchema.safeParse({ tool, kind: 'text', input: 'Example material' }).success).toBe(true);
    });
    it('rejects invalid source methods, unsafe protocols and credentials', () => {
        for (const input of ['http://example.com', 'file:///etc/passwd', 'https://name:password@example.com', 'https://example.com:8443'])
            expect(materialSchema.safeParse({ tool: 'learn', kind: 'url', input }).success).toBe(false);
        expect(materialSchema.safeParse({ tool: 'learn', kind: 'pdf', input: 'not an upload' }).success).toBe(false);
    });
    it('limits files and validates page ranges', () => {
        expect(uploadSchema.safeParse({ tool: 'learn', name: 'notes.exe', size: 50 }).success).toBe(false);
        expect(uploadSchema.safeParse({ tool: 'learn', name: 'photo.jpg', size: 21 * 1024 * 1024 }).success).toBe(false);
        expect(optionsSchema.safeParse({ pageStart: 20, pageEnd: 10 }).success).toBe(false);
    });
});
