'use client';
import {useRouter as useAppRouter} from 'next/navigation';
import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@studymate/ui/button';
import { useComfort } from './providers';
import { SettingsPanel } from './settings-panel';
import { Link } from '@/i18n/navigation';
import { ProfilePreview } from './onboarding-wizard';
import type { Profile } from '@studymate/core/account';
export function PreferenceSync() {
    const { update } = useComfort(), t = useTranslations();
    const [status, setStatus] = useState('syncLoading');
    useEffect(() => {
        let active = true, dirty = false;
        let timer: ReturnType<typeof setTimeout> | undefined;
        async function load() { try {
            const response = await fetch('/api/preferences', { cache: 'no-store' });
            const result = await response.json();
            if (!response.ok)
                throw new Error();
            if (active) {
                if (!dirty && Object.keys(result.data).length)
                    update(result.data);
                setStatus('syncReady');
            }
        }
        catch {
            if (active)
                setStatus('syncFailed');
        } }
        void load();
        const listener = (event: Event) => {
            dirty = true;
            clearTimeout(timer);
            const detail = (event as CustomEvent).detail;
            setStatus('syncSaving');
            timer = setTimeout(async () => { try {
                const response = await fetch('/api/preferences', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(detail) });
                if (active)
                    setStatus(response.ok ? 'syncReady' : 'syncFailed');
            }
            catch {
                if (active)
                    setStatus('syncFailed');
            } }, 600);
        };
        window.addEventListener('studymate:preferences-change', listener);
        return () => { active = false; clearTimeout(timer); window.removeEventListener('studymate:preferences-change', listener); };
        // Mount once per authenticated page. update initially reads browser preferences.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    return <p className="field-hint" role="status">{t(status)}</p>;
}
export function ProfileSettings({ profile, email }: {
    profile: Profile;
    email: string;
}) {
    const router=useAppRouter();
    const t = useTranslations();
    const [message, setMessage] = useState(''), [busy, setBusy] = useState(false), [confirmation, setConfirmation] = useState('');
    async function exportData() { setBusy(true); try {
        const response = await fetch('/api/me');
        const data = await response.json();
        if (!response.ok)
            throw new Error();
        const url = URL.createObjectURL(new Blob([JSON.stringify(data.data, null, 2)], { type: 'application/json' }));
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = 'studymate-profile.json';
        anchor.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    catch {
        setMessage('networkError');
    }
    finally {
        setBusy(false);
    } }
    return <div className="settings-layout"><section className="settings-card"><h2>{t('profileDetails')}</h2><dl><dt>{t('emailLabel')}</dt><dd>{email}</dd><dt>{t('fullName')}</dt><dd>{profile.about.name}</dd><dt>{t('nickname')}</dt><dd>{profile.about.nickname || '—'}</dd></dl><Button asChild><Link href="/onboarding?edit=1">{t('editProfile')}</Link></Button><ProfilePreview profile={profile}/></section>
    <section className="settings-card"><h2>{t('appearance')}</h2><p className="muted mt-3 mb-5">{t('syncExplanation')}</p><SettingsPanel comfort/><PreferenceSync /></section>
    <section className="settings-card"><h2>{t('yourData')}</h2><p className="muted mt-3 mb-5">{t('dataExplanation')}</p><div className="flex flex-wrap gap-3"><Button variant="secondary" disabled={busy} onClick={() => void exportData()}>{t('exportProfile')}</Button><Button variant="secondary" onClick={async () => { await fetch('/api/auth/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }); router.replace('/');router.refresh(); }}>{t('signOut')}</Button></div>{message && <p role="alert">{t(message)}</p>}<p className="field-hint mt-4">{t('deletionInstructions')}</p></section>
    <section className="settings-card"><h2>{t('deleteAccount')}</h2><form className="account-form" onSubmit={async (event) => { event.preventDefault(); setBusy(true); try {
        const response = await fetch('/api/me', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ confirmation }) });
        const data = await response.json();
        if (response.ok) {
            router.replace('/');router.refresh();
        } else
            setMessage(data.error?.code || 'tryAgain');
    }
    catch {
        setMessage('networkError');
    }
    finally {
        setBusy(false);
    } }}><label className="field-label">{t('deleteConfirm')}<input value={confirmation} onChange={event => setConfirmation(event.target.value)} autoComplete="off" required/></label><Button type="submit" variant="secondary" disabled={confirmation !== 'DELETE' || busy}>{t('deleteAccount')}</Button><p className="field-hint">{t('deletionInstructions')}</p></form></section>
  </div>;
}
