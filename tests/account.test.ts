import { describe, expect, it } from 'vitest';
import { aboutSchema, educationSchema, languageSchema, signupSchema, studySchema, emptyProfile, teachingPreview } from '../packages/core/src/account';
describe('account input contracts', () => {
    it('requires explicit terms and a long password', () => {
        expect(signupSchema.safeParse({ email: 'learner@example.com', password: 'short', age: 18, terms: true }).success).toBe(false);
        expect(signupSchema.safeParse({ email: 'learner@example.com', password: 'a long passphrase', age: 18, terms: false }).success).toBe(false);
    });
    it('requires a different guardian address for every minor', () => {
        for (const age of [5, 12, 13, 17]) {
            expect(signupSchema.safeParse({ email: 'learner@example.com', password: 'a long passphrase', age, guardianEmail: 'learner@example.com', terms: true }).success).toBe(false);
            expect(signupSchema.safeParse({ email: 'learner@example.com', password: 'a long passphrase', age, guardianEmail: 'guardian@example.com', terms: true }).success).toBe(true);
        }
    });
    it('rejects privilege fields and invalid locale or goal values', () => {
        expect(aboutSchema.safeParse({ name: 'Asha', role: 'admin' }).success).toBe(false);
        expect(languageSchema.safeParse({ teachingLanguage: 'unknown' }).success).toBe(false);
        expect(studySchema.safeParse({ dailyGoal: 999 }).success).toBe(false);
    });
    it('requires a name and bounds user supplied text', () => {
        expect(aboutSchema.safeParse({ name: '   ' }).success).toBe(false);
        expect(educationSchema.safeParse({ institution: 'x'.repeat(161) }).success).toBe(false);
    });
    it('adapts the planner input to the profile', () => {
        expect(teachingPreview({ ...emptyProfile, about: { ...emptyProfile.about, name: 'Asha', nickname: 'Ash' }, language: { interfaceLanguage: 'en', teachingLanguage: 'hi', mixedMode: true } })).toMatchObject({ name: 'Ash', language: 'hi', mixedMode: true, level: 'beginner' });
    });
});
