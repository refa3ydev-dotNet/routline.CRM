'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import QRCode from 'qrcode'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { accountFactorsService, AccountFactors, AuthenticatorSetup, PasskeyInfo, supportsPasskeys } from '@/services/account-factors'
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider'
import { settingsFill, type SettingsKey } from '@/lib/settings-i18n'

type Action = 'setup' | 'disable' | 'regenerate' | 'register' | 'remove'

interface FactorFieldErrors {
  password?: string
  code?: string
  name?: string
}

export function AccountFactorsPanel({ onSignedOut, disabled }: { onSignedOut: (message: string) => void; disabled: boolean }) {
  const { t, dir } = useSettingsLanguage()
  const [data, setData] = useState<AccountFactors | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [revision, setRevision] = useState(0)
  const [action, setAction] = useState<Action | null>(null)
  const [target, setTarget] = useState<PasskeyInfo | null>(null)
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [recovery, setRecovery] = useState(false)
  const [name, setName] = useState(() => t('factors.defaultPasskeyName'))
  const [setup, setSetup] = useState<AuthenticatorSetup | null>(null)
  const [qr, setQr] = useState('')
  const [codes, setCodes] = useState<string[]>([])
  const [savedCodes, setSavedCodes] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<FactorFieldErrors>({})
  const [busy, setBusy] = useState(false)
  const [capable, setCapable] = useState(false)
  useEffect(() => {
    let active = true
    const load = async () => {
      if (!active) return
      setCapable(supportsPasskeys())
      const result = await accountFactorsService.get()
      if (active) { setData(result.data?.data ?? null); setLoadError(result.error) }
    }
    void Promise.resolve().then(load)
    return () => { active = false }
  }, [revision])
  useEffect(() => {
    if (!setup) return
    let active = true
    void QRCode.toDataURL(setup.authenticator_uri, { width: 220, margin: 2 }).then(value => { if (active) setQr(value) })
      .catch(() => { if (active) setError(t('factors.qrFailed')) })
    return () => { active = false }
  }, [setup, t])
  const open = (next: Action, passkey: PasskeyInfo | null = null) => {
    setAction(next); setTarget(passkey); setPassword(''); setCode(''); setRecovery(false); setSetup(null); setQr(''); setError(null); setFieldErrors({})
  }
  const close = () => { setAction(null); setPassword(''); setCode(''); setSetup(null); setQr(''); setError(null); setFieldErrors({}) }
  const showCodes = (values: string[]) => { setCodes(values); setSavedCodes(false); close() }
  const download = () => {
    const url = URL.createObjectURL(new Blob(['Rootline CRM recovery codes — use each code once.\n\n' + codes.join('\n')], { type: 'text/plain' }))
    const link = document.createElement('a'); link.href = url; link.download = 'rootline-recovery-codes.txt'; link.click(); URL.revokeObjectURL(url)
  }
  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (busy || !data) return

    const nextErrors: FactorFieldErrors = {}
    const trimmedCode = code.trim()

    if (setup) {
      if (!trimmedCode) nextErrors.code = t('factors.validation.codeRequired')
      else if (!/^\d{6}$/.test(trimmedCode)) nextErrors.code = t('factors.validation.codeSixDigits')
    } else {
      if (!password) nextErrors.password = t('factors.validation.passwordRequired')
      if (data.two_factor_enabled) {
        if (!trimmedCode) {
          nextErrors.code = recovery ? t('factors.validation.recoveryRequired') : t('factors.validation.codeRequired')
        } else if (!recovery && !/^\d{6}$/.test(trimmedCode)) {
          nextErrors.code = t('factors.validation.codeSixDigits')
        }
      }
      if (action === 'register' && !name.trim()) {
        nextErrors.name = t('factors.validation.passkeyNameRequired')
      }
    }

    setFieldErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      setError(null)
      return
    }

    setBusy(true); setError(null)
    const proof = { current_password: password, code: trimmedCode, recovery }
    try {
      if (action === 'setup' && !setup) {
        const result = await accountFactorsService.setup(proof)
        if (result.error || !result.data) throw new Error(result.error || t('factors.setupStartFailed'))
        setSetup(result.data.data); setPassword(''); setCode(''); setFieldErrors({}); return
      }
      if (action === 'setup' && setup) {
        const result = await accountFactorsService.enable(setup.challenge_token, trimmedCode)
        if (result.error || !result.data) throw new Error(result.error || t('factors.enableFailed'))
        showCodes(result.data.data.recovery_codes); return
      }
      if (action === 'regenerate') {
        const result = await accountFactorsService.regenerate(proof)
        if (result.error || !result.data) throw new Error(result.error || t('factors.codesFailed'))
        showCodes(result.data.data.recovery_codes); return
      }
      const result = action === 'disable' ? await accountFactorsService.disable(proof) :
        action === 'remove' && target ? await accountFactorsService.remove(target.id, proof) : await accountFactorsService.register(name.trim(), proof)
      if (result.error) throw new Error(result.error)
      close(); onSignedOut(t('factors.securityUpdated'))
    } catch (failure) {
      setError(failure instanceof DOMException && failure.name === 'NotAllowedError' ? t('factors.passkeyCancelled') : failure instanceof Error ? failure.message : t('factors.updateFailed'))
    } finally { setBusy(false) }
  }
  if (loadError || !data) return <div className="space-y-2 text-sm">
    <p role={loadError ? 'alert' : 'status'}>{loadError || t('factors.loading')}</p>
    {loadError && <Button variant="outline" onClick={() => setRevision(n => n + 1)}>{t('factors.retry')}</Button>}
  </div>
  const titles: Record<Action, SettingsKey> = { setup: 'factors.setup', disable: 'factors.disable', regenerate: 'factors.regenerate', register: 'factors.register', remove: 'factors.action.remove' }
  return <>
    <Card><CardHeader><CardTitle className="text-sm">{t('factors.twoFactorTitle')}</CardTitle>
      <CardDescription>{t('factors.twoFactorDesc')}</CardDescription></CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm">{settingsFill(t('factors.authenticatorStatus'), { status: data.two_factor_enabled ? t('factors.enabled') : t('factors.notEnabled') })}</p>
        <div className="flex flex-wrap gap-2">
          {!data.two_factor_enabled ? <Button disabled={disabled} onClick={() => open('setup')}>{t('factors.setup')}</Button> : <>
            <Button variant="outline" disabled={disabled} onClick={() => open('disable')}>{t('factors.disable')}</Button>
            <Button variant="outline" disabled={disabled} onClick={() => open('regenerate')}>{t('factors.regenerate')}</Button>
          </>}
        </div>
        {data.two_factor_enabled && <p className="text-sm text-muted-foreground">{settingsFill(t('factors.codesRemaining'), { count: String(data.recovery_codes_remaining) })}</p>}
      </CardContent></Card>
    <Card><CardHeader><CardTitle className="text-sm">{t('factors.passkeysTitle')}</CardTitle>
      <CardDescription>{t('factors.passkeysDesc')}</CardDescription></CardHeader>
      <CardContent className="space-y-4">
        {data.passkeys.length === 0 ? <p className="text-sm text-muted-foreground">{t('factors.noPasskeys')}</p> :
          <ul className="divide-y">{data.passkeys.map(passkey => <li key={passkey.id} className="flex items-center justify-between gap-4 py-3">
            <div><p className="text-sm font-medium">{passkey.name}</p><p className="text-xs text-muted-foreground">{settingsFill(t('factors.added'), { date: new Date(passkey.created_at).toLocaleString() })}</p></div>
            <Button variant="outline" size="sm" disabled={disabled} onClick={() => open('remove', passkey)} aria-label={settingsFill(t('factors.removeLabel'), { name: passkey.name })}>{t('factors.remove')}</Button>
          </li>)}</ul>}
        <Button disabled={disabled || !capable || data.passkeys.length >= 10} onClick={() => open('register')}>{t('factors.register')}</Button>
        {!capable && <p className="text-sm text-muted-foreground">{t('factors.requiresHttps')}</p>}
      </CardContent></Card>

    <Dialog open={!!action} onOpenChange={value => { if (!value && !busy) close() }}>
      <DialogContent dir={dir} className="max-w-md"><form onSubmit={submit} noValidate className="space-y-4">
        <DialogHeader><DialogTitle>{action ? t(titles[action]) : t('factors.dialogFallbackTitle')}</DialogTitle><DialogDescription>
          {setup ? t('factors.setupDesc') : t('factors.confirmDesc')}
        </DialogDescription></DialogHeader>
        <fieldset disabled={busy} className="space-y-4">
          {setup ? <>
            {qr && <Image src={qr} width={220} height={220} alt={t('factors.qrAlt')} unoptimized className="mx-auto" />}
            <div><Label htmlFor="authenticator-key">{t('factors.setupKey')}</Label><Input id="authenticator-key" readOnly value={setup.shared_key} className="font-mono" /></div>
            <div className="space-y-1.5">
              <Label htmlFor="setup-code">
                {t('factors.authCode')} <span className="text-destructive">*</span>
              </Label>
              <Input
                id="setup-code"
                autoComplete="one-time-code"
                inputMode="numeric"
                maxLength={8}
                aria-invalid={Boolean(fieldErrors.code) || undefined}
                value={code}
                onChange={e => {
                  setCode(e.target.value)
                  if (fieldErrors.code) setFieldErrors(prev => ({ ...prev, code: undefined }))
                }}
              />
              {fieldErrors.code && (
                <p role="alert" className="text-xs text-destructive">{fieldErrors.code}</p>
              )}
            </div>
          </> : <>
            <div className="space-y-1.5">
              <Label htmlFor="factor-password">
                {t('factors.currentPassword')} <span className="text-destructive">*</span>
              </Label>
              <Input
                id="factor-password"
                type="password"
                autoComplete="current-password"
                maxLength={128}
                aria-invalid={Boolean(fieldErrors.password) || undefined}
                value={password}
                onChange={e => {
                  setPassword(e.target.value)
                  if (fieldErrors.password) setFieldErrors(prev => ({ ...prev, password: undefined }))
                }}
              />
              {fieldErrors.password && (
                <p role="alert" className="text-xs text-destructive">{fieldErrors.password}</p>
              )}
            </div>
            {data.two_factor_enabled && <div className="space-y-1.5">
              <Label htmlFor="factor-code">
                {recovery ? t('factors.recoveryCode') : t('factors.authCode')} <span className="text-destructive">*</span>
              </Label>
              <Input
                id="factor-code"
                autoComplete="one-time-code"
                inputMode={recovery ? 'text' : 'numeric'}
                maxLength={128}
                aria-invalid={Boolean(fieldErrors.code) || undefined}
                value={code}
                onChange={e => {
                  setCode(e.target.value)
                  if (fieldErrors.code) setFieldErrors(prev => ({ ...prev, code: undefined }))
                }}
              />
              {fieldErrors.code && (
                <p role="alert" className="text-xs text-destructive">{fieldErrors.code}</p>
              )}
              <button type="button" className="text-xs underline" onClick={() => { setRecovery(!recovery); setCode(''); setFieldErrors(prev => ({ ...prev, code: undefined })) }}>{recovery ? t('factors.useApp') : t('factors.useRecovery')}</button>
            </div>}
            {action === 'register' && <div className="space-y-1.5">
              <Label htmlFor="passkey-name">
                {t('factors.passkeyName')} <span className="text-destructive">*</span>
              </Label>
              <Input
                id="passkey-name"
                maxLength={100}
                aria-invalid={Boolean(fieldErrors.name) || undefined}
                value={name}
                onChange={e => {
                  setName(e.target.value)
                  if (fieldErrors.name) setFieldErrors(prev => ({ ...prev, name: undefined }))
                }}
              />
              {fieldErrors.name && (
                <p role="alert" className="text-xs text-destructive">{fieldErrors.name}</p>
              )}
            </div>}
            {action === 'remove' && <p className="text-sm">{settingsFill(t('factors.removeConfirm'), { name: target?.name ?? '' })}</p>}
            {action === 'regenerate' && <p className="text-sm">{t('factors.regenerateConfirm')}</p>}
          </>}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter><Button type="button" variant="outline" onClick={close}>{t('common.cancel')}</Button>
            <Button type="submit">{busy ? t('factors.verifying') : setup ? t('factors.enable') : t('factors.continue')}</Button></DialogFooter>
        </fieldset>
      </form></DialogContent>
    </Dialog>
    <Dialog open={codes.length > 0}>
      <DialogContent dir={dir} className="max-w-md"><DialogHeader><DialogTitle>{t('factors.saveCodesTitle')}</DialogTitle>
        <DialogDescription>{t('factors.saveCodesDesc')}</DialogDescription></DialogHeader>
        <ul className="grid gap-2 rounded border p-3 font-mono text-sm">{codes.map(value => <li key={value}>{value}</li>)}</ul>
        <Button variant="outline" onClick={download}>{t('factors.download')}</Button>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={savedCodes} onChange={e => setSavedCodes(e.target.checked)} />{t('factors.savedCodes')}</label>
        <DialogFooter><Button disabled={!savedCodes} onClick={() => { setCodes([]); onSignedOut(t('factors.authenticatorUpdated')) }}>{t('factors.continueSignIn')}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </>
}
