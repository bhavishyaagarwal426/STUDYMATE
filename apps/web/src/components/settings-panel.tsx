'use client';

import * as Dialog from '@radix-ui/react-dialog';
import {MoonStar, X, Check, SlidersHorizontal} from 'lucide-react';
import {useTranslations} from 'next-intl';
import {themeModes, type Preferences} from '@studymate/core/preferences';
import {Button} from '@studymate/ui/button';
import {useComfort} from './providers';

export function SettingsPanel({comfort = false}: {comfort?: boolean}) {
  const t = useTranslations();
  const {preferences: p, update, storageAvailable} = useComfort();
  return <Dialog.Root>
    <Dialog.Trigger asChild>
      <Button variant="secondary" className={comfort ? '' : 'icon-button'} aria-label={t(comfort ? 'comfort' : 'appearance')}>
        {comfort ? <><SlidersHorizontal size={18} aria-hidden="true" /><span>{t('comfort')}</span></> : <MoonStar size={19} aria-hidden="true" />}
      </Button>
    </Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className="settings-dialog">
        <div className="flex items-start justify-between gap-4">
          <div><Dialog.Title className="text-xl font-semibold">{t('makeComfortable')}</Dialog.Title>
          <Dialog.Description className="muted text-sm mt-2">{t('preferenceStorage')}</Dialog.Description></div>
          <Dialog.Close asChild><Button variant="ghost" className="icon-button" aria-label={t('close')}><X size={20} aria-hidden="true" /></Button></Dialog.Close>
        </div>
        <fieldset className="mt-6"><legend className="field-label">{t('theme')}</legend>
          <div className="theme-grid">{themeModes.map(mode => <button key={mode} className="theme-option" aria-pressed={p.theme === mode} onClick={() => update({theme: mode})}>
            <span className={`theme-swatch swatch-${mode}`} aria-hidden="true" />
            <span>{t(`theme_${mode}`)}</span>{p.theme === mode && <Check size={16} aria-hidden="true" />}
          </button>)}</div>
        </fieldset>
        {p.theme === 'schedule' && <div className="grid grid-cols-2 gap-4 mt-4">
          <label className="field-label">{t('darkStarts')}<input type="time" value={p.darkStart} onChange={e => update({darkStart: e.target.value})} /></label>
          <label className="field-label">{t('lightStarts')}<input type="time" value={p.lightStart} onChange={e => update({lightStart: e.target.value})} /></label>
        </div>}
        <div className="mt-6 space-y-5">
          <label className="field-label">{t('fontSize')} <output>{p.fontSize}px</output><input type="range" min="14" max="28" step="1" value={p.fontSize} onChange={e => update({fontSize: Number(e.target.value)})} /></label>
          <label className="field-label">{t('fontFamily')}<select value={p.font} onChange={e => update({font: e.target.value as Preferences['font']})}><option value="default">{t('fontDefault')}</option><option value="serif">{t('fontSerif')}</option><option value="lexend">{t('fontLexend')}</option></select></label>
          <label className="field-label">{t('lineSpacing')} <output>{p.lineHeight.toFixed(2)}</output><input type="range" min="1.6" max="2.2" step="0.05" value={p.lineHeight} onChange={e => update({lineHeight: Number(e.target.value)})} /></label>
          <label className="field-label">{t('letterSpacing')} <output>{p.letterSpacing.toFixed(2)}em</output><input type="range" min="0" max="0.12" step="0.01" value={p.letterSpacing} onChange={e => update({letterSpacing: Number(e.target.value)})} /></label>
          <label className="field-label">{t('textAlignment')}<select value={p.textAlign} onChange={e=>update({textAlign:e.target.value as Preferences['textAlign']})}><option value="left">{t('alignLeft')}</option><option value="justify">{t('alignJustify')}</option></select></label>
          <label className="field-label">{t('readingTint')}<select value={p.readingTint} onChange={e=>update({readingTint:e.target.value as Preferences['readingTint']})}>{['none','paper','mint','rose'].map(value=><option key={value} value={value}>{t(`tint_${value}`)}</option>)}</select></label>
          <label className="field-label">{t('warmReading')}<input type="range" min="0" max="1" step="0.05" value={p.warmTint} onChange={e=>update({warmTint:Number(e.target.value)})}/></label>
          {(['focusMode','readingRuler','bionic'] as const).map(key=><label className="checkbox-label" key={key}><input type="checkbox" checked={p[key]} onChange={e=>update({[key]:e.target.checked})}/>{t(key)}</label>)}
          <label className="checkbox-label"><input type="checkbox" checked={p.reduceMotion} onChange={e => update({reduceMotion: e.target.checked})} />{t('reduceMotion')}</label>
        </div>
        <p className="reading sample mt-6">{t('comfortPreview')}</p>
        {!storageAvailable && <p role="status" className="mt-4 muted">{t('storageUnavailable')}</p>}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
