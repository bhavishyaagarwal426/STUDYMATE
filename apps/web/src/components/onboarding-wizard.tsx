'use client';
import {useRouter as useAppRouter} from 'next/navigation';
import { useState } from 'react';
import { useForm, type FieldPath, type UseFormRegisterReturn } from 'react-hook-form';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowLeft, ArrowRight, Check, GraduationCap } from 'lucide-react';
import { Button } from '@studymate/ui/button';
import { emptyProfile, schemas, educationLevels, teachingPreview, type Profile } from '@studymate/core/account';
import { languageNames } from '@/i18n/routing';
import { Link } from '@/i18n/navigation';
const sections = ['about', 'education', 'language', 'referral', 'study'] as const;
function TextField({ label, registration, maxLength = 160 }: {
    label: string;
    registration: UseFormRegisterReturn;
    maxLength?: number;
}) { return <label className="field-label">{label}<input {...registration} maxLength={maxLength}/></label>; }
export function OnboardingWizard({ initial = emptyProfile, initialStep = 1, demo = false }: {
    initial?: Profile;
    initialStep?: number;
    demo?: boolean;
}) {
    const router=useAppRouter();const t = useTranslations(), locale = useLocale();
    const [step, setStep] = useState(Math.min(initialStep, 5)), [busy, setBusy] = useState(false), [message, setMessage] = useState(''), [done, setDone] = useState(false);
    const { register, watch, getValues, setValue, setError, formState: { errors } } = useForm<Profile>({ defaultValues: initial });
    const values = watch(), level = values.education.level, section = sections[step - 1];
    const options = (items: readonly string[], prefix: string) => items.map(item => <option key={item} value={item}>{t(`${prefix}_${item}`)}</option>);
    const field = (key: FieldPath<Profile>, label: string, max = 160) => <TextField label={t(label)} registration={register(key)} maxLength={max}/>;
    const select = (key: FieldPath<Profile>, label: string, items: readonly string[], prefix: string) => <label className="field-label">{t(label)}<select {...register(key)}>{options(items, prefix)}</select></label>;
    async function save(skip = false) {
        setMessage('');
        const input = skip ? schemas[step - 1].parse({}) : getValues(section);
        const result = schemas[step - 1].safeParse(input);
        if (!result.success) {
            for (const issue of result.error.issues)
                setError(`${section}.${issue.path.join('.')}` as FieldPath<Profile>, { message: t('invalidInput') });
            setMessage('checkFields');
            return;
        }
        setBusy(true);
        try {
            if (!demo) {
                const response = await fetch(`/api/onboarding/${step}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(result.data) });
                if (!response.ok) {
                    const data = await response.json();
                    setMessage(data.error?.code || 'saveFailed');
                    return;
                }
            }
            if (skip)
                setValue(section, result.data as never);
            if (step === 5) {
                if (demo)
                    setDone(true);
                else
                    router.push(`/${values.language.interfaceLanguage}/home`);
            }
            else
                setStep(step + 1);
        }
        catch {
            setMessage('networkError');
        }
        finally {
            setBusy(false);
        }
    }
    if (done)
        return <div className="onboarding-done"><span className="account-symbol"><Check size={28}/></span><h1>{t('welcomeName', { name: values.about.nickname || values.about.name })}</h1><p>{t('demoProfileNotSaved')}</p><ProfilePreview profile={values}/><Button asChild><Link href="/demo">{t('tryDemo')}</Link></Button></div>;
    return <div className="onboarding-shell">
    <aside className="onboarding-aside"><span className="account-symbol"><GraduationCap size={28} aria-hidden="true"/></span><h1>{t('makeItYours')}</h1><p>{t('onboardingIntro')}</p><ol>{sections.map((item, index) => <li key={item} aria-current={step === index + 1 ? 'step' : undefined}><span>{index + 1 < step ? <Check size={15} aria-hidden="true"/> : index + 1}</span>{t(`onboarding_${item}`)}</li>)}</ol><p className="field-hint">{t('editableLater')}</p></aside>
    <div className="onboarding-card">{demo && <p className="account-notice">{t('demoProfileNotice')}</p>}<div className="onboarding-progress"><span>{t('stepCount', { current: step, total: 5 })}</span><progress value={step} max={5} aria-label={t('setupProgress')}/></div><h2>{t(`onboarding_${section}`)}</h2><p className="muted mt-3">{t(`onboarding_${section}_hint`)}</p>
      <form className="account-form" onSubmit={event => { event.preventDefault(); void save(); }}>
        {step === 1 && <><div className="form-grid">{field('about.name', 'fullName', 100)}{field('about.nickname', 'nickname', 40)}</div>{select('about.gender', 'gender', ['unspecified', 'female', 'male', 'other'], 'gender')}<fieldset><legend className="field-label">{t('avatar')}</legend><div className="avatar-options">{(['leaf', 'star', 'book', 'planet', 'flower', 'sun'] as const).map((avatar, index) => <label key={avatar} className="avatar-choice"><input type="radio" value={avatar} {...register('about.avatar')}/><span aria-hidden="true">{['🌿', '⭐', '📖', '🪐', '🌼', '☀️'][index]}</span><span>{t(`avatar_${avatar}`)}</span></label>)}</div></fieldset>{errors.about?.name && <p role="alert" className="form-error">{t('nameRequired')}</p>}</>}
        {step === 2 && <>{select('education.level', 'educationLevel', educationLevels, 'education')}<div className="form-grid">{level === 'school' && <>{select('education.grade', 'classGrade', ['', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'], 'grade')}{select('education.board', 'board', ['', 'CBSE', 'ICSE', 'state', 'IB', 'IGCSE', 'other'], 'board')}{field('education.state', 'state')}</>}{level === 'junior' && <>{select('education.course', 'stream', ['', 'science', 'commerce', 'arts'], 'stream')}{field('education.grade', 'classGrade')}</>}{['undergraduate', 'postgraduate', 'diploma', 'professional', 'other'].includes(level) && <>{field('education.course', 'course', 80)}{field('education.major', 'major', 80)}{field('education.semester', 'yearSemester', 30)}</>}{level === 'competitive' && field('education.exam', 'examName', 100)}{field('education.institution', 'institution')}</div><label className="field-label">{t('subjects')}<input defaultValue={values.education.subjects.join(', ')} onBlur={event => setValue('education.subjects', event.target.value.split(',').map(value => value.trim()).filter(Boolean))} maxLength={600}/></label><label className="field-label">{t('weakSubjects')}<input defaultValue={values.education.weakSubjects.join(', ')} onBlur={event => setValue('education.weakSubjects', event.target.value.split(',').map(value => value.trim()).filter(Boolean))} maxLength={600}/></label>{select('education.rating', 'selfRating', ['beginner', 'intermediate', 'advanced'], 'rating')}{values.education.subjects.map(subject => <label className="field-label" key={subject}>{t('subjectConfidence', { subject })}<select value={values.education.subjectRatings[subject] || 'beginner'} onChange={event => setValue('education.subjectRatings', { ...values.education.subjectRatings, [subject]: event.target.value as 'beginner' | 'intermediate' | 'advanced' })}>{options(['beginner', 'intermediate', 'advanced'], 'rating')}</select></label>)}</>}
        {step === 3 && <><div className="form-grid">{(['interfaceLanguage', 'teachingLanguage'] as const).map(key => <label className="field-label" key={key}>{t(key)}<select {...register(`language.${key}`)}>{Object.entries(languageNames).map(([code, name]) => <option key={code} value={code} lang={code}>{name}</option>)}</select></label>)}</div><label className="checkbox-label"><input type="checkbox" {...register('language.mixedMode')}/>{t('mixedModeLabel')}</label><ProfilePreview profile={values}/></>}
        {step === 4 && <>{select('referral.source', 'referralSource', ['skip', 'instagram', 'youtube', 'google', 'friend', 'school', 'whatsapp', 'telegram', 'facebook', 'x', 'reddit', 'ad', 'news', 'other'], 'referral')}{values.referral.source === 'friend' && field('referral.code', 'referralCode', 40)}{values.referral.source === 'other' && field('referral.detail', 'referralDetail', 200)}</>}
        {step === 5 && <><div className="form-grid">{select('study.style', 'learningStyle', ['visual', 'story', 'step', 'examples', 'exam'], 'style')}<label className="field-label">{t('dailyGoal')}<select {...register('study.dailyGoal', { valueAsNumber: true })}>{[15, 30, 60, 120].map(minutes => <option key={minutes} value={minutes}>{t('minutesCount', { count: minutes })}</option>)}</select></label>{select('study.time', 'preferredTime', ['morning', 'afternoon', 'evening', 'night'], 'time')}{select('study.personality', 'teacherPersonality', ['friendly', 'strict', 'funny', 'calm', 'motivational'], 'personality')}{select('study.speed', 'teachingSpeed', ['slow', 'normal', 'fast'], 'speed')}</div>{field('study.goal', 'learningGoal', 300)}<label className="checkbox-label"><input type="checkbox" {...register('study.notifications')}/>{t('notificationOptIn')}</label><fieldset><legend className="field-label">{t('accessibilityNeeds')}</legend>{['dyslexia', 'lowVision', 'focus', 'hearing'].map(value => <label className="checkbox-label" key={value}><input type="checkbox" value={value} {...register('study.accessibility')}/>{t(`access_${value}`)}</label>)}</fieldset></>}
        {message && <p role="alert" className="form-error">{t(message)}</p>}<div className="wizard-controls"><Button variant="secondary" disabled={step === 1 || busy} onClick={() => { setStep(step - 1); setMessage(''); }}><ArrowLeft size={16}/>{t('back')}</Button><div>{step > 1 && <Button variant="ghost" disabled={busy} onClick={() => void save(true)}>{t('skipStep')}</Button>}<Button type="submit" disabled={busy}>{t(busy ? 'saving' : step === 5 ? 'finishSetup' : 'saveAndContinue')}<ArrowRight size={16}/></Button></div></div>
      </form><p className="field-hint mt-4">{t('setupPrivacy')}</p><span className="sr-only">{locale}</span>
    </div>
  </div>;
}
export function ProfilePreview({ profile }: {
    profile: Profile;
}) {
    const t = useTranslations(), preview = teachingPreview(profile), language = languageNames[preview.language];
    const hindi = preview.language === 'hi';
    return <div className="profile-preview"><span className="eyebrow">{t('teacherPreview')}</span><p lang={hindi ? 'hi' : 'en'}>{t(hindi ? (preview.mixedMode ? 'sampleHindiMixed' : 'sampleHindi') : (preview.level === 'advanced' ? 'sampleEnglishAdvanced' : 'sampleEnglish'), { name: preview.name || t(hindi ? 'learnerHindi' : 'learner') })}</p><div className="preview-tags"><span>{language}</span><span>{t(`rating_${preview.level}`)}</span><span>{t(`style_${preview.style}`)}</span><span>{t(`speed_${preview.speed}`)}</span></div><p className="field-hint">{t('previewLanguageLimit')}</p></div>;
}
