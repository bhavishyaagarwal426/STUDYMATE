import { z } from 'zod';
export const locales = ['en', 'hi', 'mr', 'bn', 'ta', 'te', 'kn', 'ml', 'gu', 'pa', 'or', 'ur'] as const;
export const educationLevels = ['school', 'junior', 'undergraduate', 'postgraduate', 'diploma', 'competitive', 'professional', 'other'] as const;
export const email = z.string().trim().email().max(254).transform(value => value.toLowerCase());
export const password = z.string().min(12).max(128);
export const signupSchema = z.object({ email, password, age: z.number().int().min(5).max(120), guardianEmail: z.union([email, z.literal('')]).default(''), terms: z.literal(true) }).strict().superRefine((data, ctx) => {
    if (data.age < 18 && (!data.guardianEmail || data.guardianEmail === data.email))
        ctx.addIssue({ code: 'custom', path: ['guardianEmail'], message: 'guardianRequired' });
});
export const aboutSchema = z.object({
    name: z.string().trim().min(1).max(100), nickname: z.string().trim().max(40).default(''),
    gender: z.enum(['unspecified', 'female', 'male', 'other']).default('unspecified'),
    avatar: z.enum(['leaf', 'star', 'book', 'planet', 'flower', 'sun']).default('leaf')
}).strict();
export const educationSchema = z.object({
    level: z.enum(educationLevels).default('school'), grade: z.string().max(30).default(''),
    board: z.string().max(40).default(''), state: z.string().max(80).default(''),
    course: z.string().max(80).default(''), major: z.string().max(80).default(''),
    semester: z.string().max(30).default(''), institution: z.string().max(160).default(''),
    exam: z.string().max(100).default(''), subjects: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
    weakSubjects: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
    subjectRatings: z.record(z.string().min(1).max(60), z.enum(['beginner', 'intermediate', 'advanced'])).refine(value => Object.keys(value).length <= 20).default({}),
    rating: z.enum(['beginner', 'intermediate', 'advanced']).default('beginner')
}).strict();
export const languageSchema = z.object({ interfaceLanguage: z.enum(locales).default('en'), teachingLanguage: z.enum(locales).default('en'), mixedMode: z.boolean().default(false) }).strict();
export const referralSchema = z.object({ source: z.enum(['skip', 'instagram', 'youtube', 'google', 'friend', 'school', 'whatsapp', 'telegram', 'facebook', 'x', 'reddit', 'ad', 'news', 'other']).default('skip'), detail: z.string().max(200).default(''), code: z.string().max(40).default('') }).strict();
export const studySchema = z.object({
    style: z.enum(['visual', 'story', 'step', 'examples', 'exam']).default('step'),
    dailyGoal: z.union([z.literal(15), z.literal(30), z.literal(60), z.literal(120)]).default(30),
    time: z.enum(['morning', 'afternoon', 'evening', 'night']).default('evening'),
    personality: z.enum(['friendly', 'strict', 'funny', 'calm', 'motivational']).default('calm'),
    speed: z.enum(['slow', 'normal', 'fast']).default('normal'),
    notifications: z.boolean().default(false),
    accessibility: z.array(z.enum(['dyslexia', 'lowVision', 'focus', 'hearing'])).max(4).default([]),
    goal: z.string().max(300).default('')
}).strict();
export const schemas = [aboutSchema, educationSchema, languageSchema, referralSchema, studySchema] as const;
export type About = z.infer<typeof aboutSchema>;
export type Education = z.infer<typeof educationSchema>;
export type Language = z.infer<typeof languageSchema>;
export type Referral = z.infer<typeof referralSchema>;
export type Study = z.infer<typeof studySchema>;
export type Profile = {
    about: About;
    education: Education;
    language: Language;
    referral: Referral;
    study: Study;
};
export const emptyProfile: Profile = { about: { name: '', nickname: '', gender: 'unspecified', avatar: 'leaf' }, education: educationSchema.parse({}), language: languageSchema.parse({}), referral: referralSchema.parse({}), study: studySchema.parse({}) };
export function teachingPreview(profile: Profile) {
    // A deterministic profile adapter that Phase 4 can pass to the lesson planner.
    return { name: profile.about.nickname || profile.about.name, level: profile.education.rating,
        education: profile.education.level, course: profile.education.course || profile.education.grade,
        language: profile.language.teachingLanguage, mixedMode: profile.language.mixedMode,
        style: profile.study.style, personality: profile.study.personality, speed: profile.study.speed };
}
