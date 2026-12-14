'use client';
import { useEffect, useRef, useState } from 'react';
import Script from 'next/script';
import { useLocale, useTranslations } from 'next-intl';
import { Eye, EyeOff, LockKeyhole, ArrowRight } from 'lucide-react';
import { Button } from '@studymate/ui/button';
import { Link } from '@/i18n/navigation';
declare global {
    interface Window {
        turnstile?: {
            render: (element: HTMLElement, options: Record<string, unknown>) => string;
            remove: (id: string) => void;
            reset: (id?: string) => void;
        };
    }
}
function Captcha({ siteKey, onToken }: {
    siteKey: string;
    onToken: (token: string) => void;
}) {
    const container = useRef<HTMLDivElement>(null), id = useRef<string | null>(null);
    const render = () => { if (container.current && window.turnstile && id.current === null)
        id.current = window.turnstile.render(container.current, { sitekey: siteKey, callback: onToken, 'expired-callback': () => onToken(''), 'error-callback': () => onToken('') }); };
    useEffect(() => () => { if (id.current)
        window.turnstile?.remove(id.current); }, []);
    return <><Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" onReady={render}/><div ref={container} className="captcha-container"/></>;
}
export function AccountForm({ configured, stage = 'guest', captchaKey = '', recovery = false, notice = '' }: {
    configured: boolean;
    stage?: 'guest' | 'age' | 'consent';
    captchaKey?: string;
    recovery?: boolean;
    notice?: string;
}) {
    const t = useTranslations(), locale = useLocale();
    const [mode, setMode] = useState(recovery ? 'reset' : 'login'), [show, setShow] = useState(false), [secret, setSecret] = useState(''), [age, setAge] = useState(18), [busy, setBusy] = useState(false), [message, setMessage] = useState(notice), [error, setError] = useState(false), [captcha, setCaptcha] = useState('');
    async function send(action: string, data: Record<string, unknown>) {
        setBusy(true);
        setMessage('');
        setError(false);
        try {
            const response = await fetch(action === 'consent' ? '/api/consent' : `/api/auth/${action}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...data, locale, captchaToken: captcha }) });
            const result = await response.json();
            if (!response.ok) {
                setError(true);
                setMessage(result.error?.code || 'tryAgain');
                return;
            }
            if (result.data.redirect)
                window.location.assign(result.data.redirect);
            else
                setMessage(result.data.message || 'saved');
        }
        catch {
            setError(true);
            setMessage('networkError');
        }
        finally {
            setBusy(false);
            setCaptcha('');
            window.turnstile?.reset();
        }
    }
    function submit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        if (stage === 'age') {
            void send('declare-age', { age, terms: data.get('terms') === 'on' });
            return;
        }
        if (stage === 'consent') {
            void send('consent', { guardianEmail: data.get('guardianEmail') });
            return;
        }
        if (mode === 'signup') {
            void send('signup', { email: data.get('email'), password: secret, age, guardianEmail: data.get('guardianEmail') || '', terms: data.get('terms') === 'on' });
            return;
        }
        void send(mode, { email: data.get('email'), password: secret });
    }
    const title = stage === 'age' ? 'ageHeading' : stage === 'consent' ? 'guardianHeading' : mode === 'signup' ? 'createAccount' : mode === 'forgot' ? 'forgotPassword' : mode === 'reset' ? 'resetPassword' : 'welcomeBack';
    return <div className="account-card">
    <span className="account-symbol"><LockKeyhole size={25} aria-hidden="true"/></span><h1>{t(title)}</h1><p className="muted mt-3">{t(stage === 'guest' ? 'accountIntro' : stage === 'age' ? 'agePurpose' : 'guardianExplanation')}</p>
    {!configured && <p className="account-notice" role="status">{t('setupRequired')} <Link href="/demo/onboarding">{t('tryOnboardingDemo')}</Link></p>}
    <form onSubmit={submit} className="account-form">
      {stage === 'guest' && mode !== 'reset' && <label className="field-label">{t('emailLabel')}<input name="email" type="email" autoComplete="email" maxLength={254} required/></label>}
      {stage === 'guest' && mode !== 'forgot' && <label className="field-label">{t('passwordLabel')}<div className="password-field"><input name="password" type={show ? 'text' : 'password'} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={mode === 'login' ? 1 : 12} maxLength={128} value={secret} onChange={event => setSecret(event.target.value)} required/><Button variant="ghost" className="icon-button" onClick={() => setShow(!show)} aria-label={t(show ? 'hidePassword' : 'showPassword')}>{show ? <EyeOff size={18}/> : <Eye size={18}/>}</Button></div>{mode !== 'login' && <><meter min={0} max={4} value={Number(secret.length >= 12) + Number(/[a-z]/.test(secret) && /[A-Z]/.test(secret)) + Number(/\d/.test(secret)) + Number(/[^a-zA-Z\d]/.test(secret))} aria-label={t('passwordStrength')}/><span className="field-hint">{t('passwordHelp')}</span></>}</label>}
      {(stage === 'age' || (stage === 'guest' && mode === 'signup')) && <><label className="field-label">{t('ageLabel')}<input type="number" min={5} max={120} value={age} onChange={event => setAge(Number(event.target.value))} required/></label><p className="field-hint">{t('agePurpose')}</p>{age < 18 && stage === 'guest' && <label className="field-label">{t('guardianEmail')}<input type="email" name="guardianEmail" autoComplete="off" required/></label>}<label className="checkbox-label"><input type="checkbox" name="terms" required/>{t('agreeTerms')}</label><div className="legal-links"><Link href="/terms">{t('terms')}</Link><Link href="/privacy">{t('privacy')}</Link></div></>}
      {stage === 'consent' && <label className="field-label">{t('guardianEmail')}<input type="email" name="guardianEmail" autoComplete="off" required/></label>}
      {stage === 'guest' && ['login', 'signup', 'forgot'].includes(mode) && captchaKey && <Captcha siteKey={captchaKey} onToken={setCaptcha}/>}
      <Button type="submit" disabled={busy || !configured || (Boolean(captchaKey) && stage === 'guest' && ['login', 'signup', 'forgot'].includes(mode) && !captcha)}>{t(busy ? 'saving' : stage === 'consent' ? 'sendGuardian' : stage === 'age' ? 'saveAndContinue' : mode === 'signup' ? 'createAccount' : mode === 'forgot' ? 'sendReset' : mode === 'reset' ? 'savePassword' : 'signIn')}<ArrowRight size={17} aria-hidden="true"/></Button>
      {message && <p role={error ? 'alert' : 'status'} className={error ? 'form-error' : 'form-success'}>{t(message)}</p>}
    </form>
    {stage === 'guest' && !recovery && <><div className="account-divider">{t('or')}</div><Button variant="secondary" disabled={!configured || busy} onClick={() => void send('google', {})}>{t('continueGoogle')}</Button><div className="account-links"><button onClick={() => { setMode(mode === 'signup' ? 'login' : 'signup'); setMessage(''); }}>{t(mode === 'signup' ? 'haveAccount' : 'needAccount')}</button><button onClick={() => { setMode(mode === 'forgot' ? 'login' : 'forgot'); setMessage(''); }}>{t(mode === 'forgot' ? 'signIn' : 'forgotPassword')}</button></div></>}
    {stage !== 'guest' && <div className="account-links"><button onClick={() => window.location.reload()}>{t('checkStatus')}</button><button onClick={() => void send('logout', {})}>{t('signOut')}</button></div>}
  </div>;
}
export function GuardianApproval() {
    const t = useTranslations();
    const [token, setToken] = useState(''), [message, setMessage] = useState(''), [busy, setBusy] = useState(false);
    useEffect(() => { setToken(window.location.hash.slice(1)); history.replaceState(null, '', window.location.pathname); }, []);
    return <div className="account-card"><h1>{t('guardianReview')}</h1><p className="muted mt-4">{t('guardianReviewText')}</p><form className="account-form" onSubmit={async (event) => { event.preventDefault(); setBusy(true); try {
        const response = await fetch('/api/consent', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'approve', token, adult: true, responsible: true, permission: true }) });
        const data = await response.json();
        setMessage(response.ok ? 'consentApproved' : data.error?.code || 'tryAgain');
    }
    catch {
        setMessage('networkError');
    }
    finally {
        setBusy(false);
    } }}>
    {['adultAttestation', 'guardianAttestation', 'consentPermission'].map(key => <label className="checkbox-label" key={key}><input type="checkbox" required/>{t(key)}</label>)}
    <div className="legal-links"><Link href="/privacy">{t('privacy')}</Link><Link href="/terms">{t('terms')}</Link></div><Button type="submit" disabled={!token || busy || message === 'consentApproved'}>{t(busy ? 'saving' : 'approveConsent')}</Button>{message && <p role="status">{t(message)}</p>}
  </form><Button className="mt-4" variant="secondary" disabled={!token || busy} onClick={async () => { setBusy(true); try {
        const response = await fetch('/api/consent', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'revoke', token }) });
        const data = await response.json();
        setMessage(response.ok ? 'consentRevoked' : data.error?.code || 'tryAgain');
    }
    catch {
        setMessage('networkError');
    }
    finally {
        setBusy(false);
    } }}>{t('revokeConsent')}</Button></div>;
}
