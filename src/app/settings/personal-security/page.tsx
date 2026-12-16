"use client"

import React from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { AccountFactorsPanel } from '@/components/settings/AccountFactorsPanel'
import { SettingsPageHeader } from '@/components/settings/SettingsPageHeader'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { toast } from 'sonner'
import { useAuth } from '@/hooks/use-auth'
import { isMockMode } from '@/lib/api-mode'
import { resetApiSession } from '@/lib/http-api'
import { personalSecurityService, AccountSecurity, AccountSession } from '@/services/personal-security'
import { useSettingsLanguage } from '@/components/settings/SettingsLanguageProvider'
import { settingsFill } from '@/lib/settings-i18n'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function meetsPasswordPolicy(password: string, policy: AccountSecurity['password_policy']): boolean {
  if (password.length < policy.required_length || password.length > policy.maximum_length) return false
  if (policy.require_uppercase && !/[A-Z]/.test(password)) return false
  if (policy.require_lowercase && !/[a-z]/.test(password)) return false
  if (policy.require_digit && !/[0-9]/.test(password)) return false
  if (policy.require_non_alphanumeric && !/[^A-Za-z0-9]/.test(password)) return false
  if (policy.required_unique_chars > 1 && new Set(password).size < policy.required_unique_chars) return false
  return true
}

export default function PersonalSecurityPage() {
  const { user, loading: authLoading } = useAuth()
  const { t, dir } = useSettingsLanguage()
  const userId = user?.id
  const [security, setSecurity] = React.useState<AccountSecurity | null>(null)
  const [sessions, setSessions] = React.useState<AccountSession[]>([])
  const [loading, setLoading] = React.useState(true)
  const [loadError, setLoadError] = React.useState<string | null>(null)
  const [sessionsError, setSessionsError] = React.useState<string | null>(null)
  const [revision, setRevision] = React.useState(0)
  const [page, setPage] = React.useState(1)
  const [busy, setBusy] = React.useState<string | null>(null)
  const [currentPassword, setCurrentPassword] = React.useState('')
  const [newPassword, setNewPassword] = React.useState('')
  const [confirmPassword, setConfirmPassword] = React.useState('')
  const [passwordError, setPasswordError] = React.useState<string | null>(null)
  const [passwordFieldErrors, setPasswordFieldErrors] = React.useState<{
    current?: string
    next?: string
    confirm?: string
  }>({})
  const [emailOpen, setEmailOpen] = React.useState(false)
  const [emailValue, setEmailValue] = React.useState('')
  const [emailPassword, setEmailPassword] = React.useState('')
  const [emailError, setEmailError] = React.useState<string | null>(null)
  const [emailFieldErrors, setEmailFieldErrors] = React.useState<{
    email?: string
    password?: string
  }>({})
  const [logoutOpen, setLogoutOpen] = React.useState(false)
  const [logoutError, setLogoutError] = React.useState<string | null>(null)
  const [revokeSession, setRevokeSession] = React.useState<AccountSession | null>(null)

  React.useEffect(() => {
    if (authLoading || !userId || isMockMode) return
    let active = true
    const load = async () => {
      if (!active) return
      setLoading(true); setLoadError(null); setSessionsError(null)
      const [settings, list] = await Promise.all([personalSecurityService.get(), personalSecurityService.sessions()])
      if (!active) return
      setSecurity(settings.data?.data ?? null)
      setLoadError(settings.error)
      setSessions(list.data?.data ?? [])
      setSessionsError(list.error)
      setPage(1); setLoading(false)
    }
    void Promise.resolve().then(load)
    return () => { active = false }
  }, [authLoading, userId, revision])

  const reload = () => setRevision(n => n + 1)
  const finish = (message: string) => {
    setCurrentPassword(''); setNewPassword(''); setConfirmPassword(''); setEmailPassword('')
    resetApiSession()
    localStorage.removeItem('active_workspace_id')
    toast.success(message)
    window.location.assign('/login')
  }
  const updatePassword = async (event: React.FormEvent) => {
    event.preventDefault()
    if (busy || !security) return
    const nextErrors: { current?: string; next?: string; confirm?: string } = {}
    const policy = security.password_policy

    if (!currentPassword) {
      nextErrors.current = t('security.validation.currentPasswordRequired')
    }
    if (!newPassword) {
      nextErrors.next = t('security.validation.newPasswordRequired')
    } else if (newPassword.length < policy.required_length) {
      nextErrors.next = settingsFill(t('security.passwordTooShort'), {
        count: String(policy.required_length),
      })
    } else if (newPassword.length > policy.maximum_length) {
      nextErrors.next = settingsFill(t('security.validation.passwordTooLong'), {
        count: String(policy.maximum_length),
      })
    } else if (!meetsPasswordPolicy(newPassword, policy)) {
      nextErrors.next = t('security.validation.passwordPolicy')
    }

    if (!confirmPassword) {
      nextErrors.confirm = t('security.validation.confirmPasswordRequired')
    } else if (newPassword !== confirmPassword) {
      nextErrors.confirm = t('security.passwordMismatch')
    }

    setPasswordFieldErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      setPasswordError(null)
      return
    }

    setBusy('password'); setPasswordError(null)
    const result = await personalSecurityService.password(currentPassword, newPassword, confirmPassword)
    if (result.error) { setPasswordError(result.error); setBusy(null); return }
    finish(t('security.passwordUpdated'))
  }
  const updateEmail = async (event: React.FormEvent) => {
    event.preventDefault()
    if (busy) return
    const nextErrors: { email?: string; password?: string } = {}
    const trimmedEmail = emailValue.trim()
    if (!trimmedEmail) nextErrors.email = t('security.validation.emailRequired')
    else if (!EMAIL_REGEX.test(trimmedEmail)) nextErrors.email = t('security.validation.emailInvalid')
    if (!emailPassword) nextErrors.password = t('security.validation.currentPasswordRequired')

    setEmailFieldErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      setEmailError(null)
      return
    }

    setBusy('email'); setEmailError(null)
    const result = await personalSecurityService.email(emailPassword, trimmedEmail)
    if (result.error) { setEmailError(result.error); setBusy(null); return }
    finish(t('security.emailUpdated'))
  }
  const logoutAll = async () => {
    if (busy) return
    setBusy('logout-all'); setLogoutError(null)
    const result = await personalSecurityService.logoutAll()
    if (result.error) { setLogoutError(result.error); setBusy(null); return }
    finish(t('security.allSessionsEnded'))
  }
  const revoke = async () => {
    if (!revokeSession || busy) return
    setBusy('session'); setSessionsError(null)
    const result = await personalSecurityService.revoke(revokeSession.id)
    if (result.error) { setSessionsError(result.error); setRevokeSession(null); setBusy(null); return }
    if (revokeSession.current) { finish(t('security.thisSessionEnded')); return }
    setSessions(list => list.filter(s => s.id !== revokeSession.id))
    setRevokeSession(null); setBusy(null)
  }

  if (isMockMode) return <p className="text-sm">{t('security.mockMode')}</p>
  if (authLoading || loading) return <p role="status" className="text-sm text-muted-foreground">{t('security.loading')}</p>
  if (!security || loadError) return <div role="alert" className="space-y-3 text-sm">
    <p>{loadError || t('security.loadFailed')}</p><Button variant="outline" onClick={reload}>{t('common.retry')}</Button>
  </div>

  const policy = security.password_policy
  const requirements = [settingsFill(t('security.req.characters'), {
    min: String(policy.required_length), max: String(policy.maximum_length) }),
    ...(policy.require_uppercase ? [t('security.req.uppercase')] : []), ...(policy.require_lowercase ? [t('security.req.lowercase')] : []),
    ...(policy.require_digit ? [t('security.req.digit')] : []), ...(policy.require_non_alphanumeric ? [t('security.req.symbol')] : []),
    ...(policy.required_unique_chars > 1 ? [settingsFill(t('security.req.distinct'), { count: String(policy.required_unique_chars) })] : [])]
    .join(dir === 'rtl' ? '، ' : ', ')
  const pageCount = Math.max(1, Math.ceil(sessions.length / 10))
  const currentPage = Math.min(page, pageCount)
  const visibleSessions = sessions.slice((currentPage - 1) * 10, currentPage * 10)
  const date = (value: string) => new Date(value).toLocaleString()

  return <div className="space-y-10">
    <SettingsPageHeader title={t('security.title')} subtitle={t('security.subtitle')} />
    <div>
      <h2 className="mb-2 text-sm font-bold">{t('security.emailAddress')}</h2>
      <p className="mb-3 max-w-[400px] rounded border border-border bg-muted/50 px-3 py-2 text-sm">{security.email}</p>
      <Button variant="outline" disabled={!!busy || !security.has_password} onClick={() => {
        setEmailValue(security.email); setEmailPassword(''); setEmailError(null); setEmailFieldErrors({}); setEmailOpen(true)
      }}>{t('security.editEmail')}</Button>
      <p className="mt-2 text-xs text-muted-foreground">{security.email_confirmed ? t('security.emailVerified') : t('security.emailNotVerified')}</p>
    </div>

    <Card>
      <CardHeader><CardTitle className="text-sm">{t('security.changePassword')}</CardTitle>
        <CardDescription>{t('security.changePasswordDesc')}</CardDescription></CardHeader>
      <CardContent>
        {!security.has_password ? <p className="text-sm">{t('security.noPassword')}</p> :
          <form onSubmit={updatePassword} noValidate className="max-w-[400px] space-y-5">
            <fieldset disabled={!!busy} className="space-y-5">
              <div className="space-y-1.5">
                <Label htmlFor="current-password">
                  {t('security.currentPassword')} <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="current-password"
                  type="password"
                  autoComplete="current-password"
                  maxLength={128}
                  aria-invalid={Boolean(passwordFieldErrors.current) || undefined}
                  value={currentPassword}
                  onChange={e => {
                    setCurrentPassword(e.target.value)
                    if (passwordFieldErrors.current) setPasswordFieldErrors(prev => ({ ...prev, current: undefined }))
                  }}
                />
                {passwordFieldErrors.current && (
                  <p role="alert" className="text-xs text-destructive">{passwordFieldErrors.current}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="new-password">
                  {t('security.newPassword')} <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  maxLength={policy.maximum_length}
                  aria-invalid={Boolean(passwordFieldErrors.next) || undefined}
                  value={newPassword}
                  onChange={e => {
                    setNewPassword(e.target.value)
                    if (passwordFieldErrors.next) setPasswordFieldErrors(prev => ({ ...prev, next: undefined }))
                  }}
                />
                {passwordFieldErrors.next && (
                  <p role="alert" className="text-xs text-destructive">{passwordFieldErrors.next}</p>
                )}
                <p className="text-xs text-muted-foreground">{settingsFill(t('security.requirements'), { rules: requirements })}</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="confirm-password">
                  {t('security.confirmPassword')} <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  maxLength={policy.maximum_length}
                  aria-invalid={Boolean(passwordFieldErrors.confirm) || undefined}
                  value={confirmPassword}
                  onChange={e => {
                    setConfirmPassword(e.target.value)
                    if (passwordFieldErrors.confirm) setPasswordFieldErrors(prev => ({ ...prev, confirm: undefined }))
                  }}
                />
                {passwordFieldErrors.confirm && (
                  <p role="alert" className="text-xs text-destructive">{passwordFieldErrors.confirm}</p>
                )}
              </div>
              {passwordError && <p role="alert" className="text-sm text-destructive">{passwordError}</p>}
              <Button type="submit">{busy === 'password' ? t('security.updating') : t('security.updatePassword')}</Button>
            </fieldset>
          </form>}
      </CardContent>
    </Card>

    <div><h2 className="mb-1 text-lg font-bold">{t('security.deprecationTitle')}</h2>
      <p className="text-sm text-muted-foreground">{t('security.deprecationDesc')}</p></div>
    <AccountFactorsPanel onSignedOut={finish} disabled={!!busy} />

    <div className="space-y-4 border-t pt-6">
      <div className="flex items-center justify-between gap-4"><h2 className="text-lg font-bold">{t('security.sessionsTitle')}</h2>
        <Button variant="outline" size="sm" onClick={reload} disabled={!!busy}>{t('security.refreshSessions')}</Button></div>
      <p className="text-sm text-muted-foreground">{t('security.sessionsDesc')}</p>
      {sessionsError && <p role="alert" className="text-sm text-destructive">{sessionsError}</p>}
      <div className="overflow-x-auto rounded border border-border"><table className="w-full text-start text-sm">
        <thead className="bg-muted/50"><tr><th scope="col" className="p-3">{t('security.col.session')}</th><th scope="col" className="p-3">{t('security.col.signedIn')}</th>
          <th scope="col" className="p-3">{t('security.col.expires')}</th><th scope="col" className="p-3">{t('security.col.actions')}</th></tr></thead>
        <tbody>{visibleSessions.map(session => <tr key={session.id} className="border-t border-border">
          <td className="p-3"><p>{session.current ? t('security.thisSession') : t('security.otherSession')}</p><code dir="ltr" className="text-xs text-muted-foreground">{session.id.slice(0, 8)}</code></td>
          <td className="p-3">{date(session.created_at)}</td><td className="p-3">{date(session.expires_at)}</td>
          <td className="p-3"><Button variant="outline" size="sm" disabled={!!busy} onClick={() => setRevokeSession(session)}
            aria-label={session.current ? t('security.endThisSessionLabel') : settingsFill(t('security.endSessionLabel'), { id: session.id.slice(0, 8) })}>{t('security.endSession')}</Button></td>
        </tr>)}</tbody>
      </table>{!sessionsError && sessions.length === 0 && <p className="p-4 text-sm text-muted-foreground">{t('security.noSessions')}</p>}</div>
      {pageCount > 1 && <div className="flex items-center justify-center gap-3">
        <Button variant="outline" size="sm" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>{t('security.previous')}</Button>
        <span className="text-sm">{currentPage} / {pageCount}</span>
        <Button variant="outline" size="sm" disabled={currentPage >= pageCount} onClick={() => setPage(currentPage + 1)}>{t('security.next')}</Button>
      </div>}
      <Button variant="destructive" disabled={!!busy} onClick={() => { setLogoutError(null); setLogoutOpen(true) }}>{t('security.logoutAll')}</Button>
    </div>

    <Dialog open={emailOpen} onOpenChange={open => { if (!busy) { setEmailOpen(open); setEmailPassword(''); setEmailFieldErrors({}); setEmailError(null) } }}>
      <DialogContent dir={dir} className="max-w-md"><form onSubmit={updateEmail} noValidate className="space-y-4">
        <DialogHeader><DialogTitle>{t('security.editEmail')}</DialogTitle><DialogDescription>
          {t('security.dialogEmailDesc')}
        </DialogDescription></DialogHeader>
        <fieldset disabled={!!busy} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="new-email">
              {t('security.newEmail')} <span className="text-destructive">*</span>
            </Label>
            <Input
              id="new-email"
              type="email"
              autoComplete="email"
              dir="ltr"
              maxLength={256}
              aria-invalid={Boolean(emailFieldErrors.email) || undefined}
              value={emailValue}
              onChange={e => {
                setEmailValue(e.target.value)
                if (emailFieldErrors.email) setEmailFieldErrors(prev => ({ ...prev, email: undefined }))
              }}
            />
            {emailFieldErrors.email && (
              <p role="alert" className="text-xs text-destructive">{emailFieldErrors.email}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="email-password">
              {t('security.currentPassword')} <span className="text-destructive">*</span>
            </Label>
            <Input
              id="email-password"
              type="password"
              autoComplete="current-password"
              maxLength={128}
              aria-invalid={Boolean(emailFieldErrors.password) || undefined}
              value={emailPassword}
              onChange={e => {
                setEmailPassword(e.target.value)
                if (emailFieldErrors.password) setEmailFieldErrors(prev => ({ ...prev, password: undefined }))
              }}
            />
            {emailFieldErrors.password && (
              <p role="alert" className="text-xs text-destructive">{emailFieldErrors.password}</p>
            )}
          </div>
          {emailError && <p role="alert" className="text-sm text-destructive">{emailError}</p>}
          <DialogFooter><Button type="button" variant="outline" onClick={() => { setEmailOpen(false); setEmailPassword(''); setEmailFieldErrors({}); setEmailError(null) }}>{t('common.cancel')}</Button>
            <Button type="submit">{busy === 'email' ? t('common.saving') : t('security.saveEmail')}</Button></DialogFooter>
        </fieldset>
      </form></DialogContent>
    </Dialog>

    <AlertDialog open={logoutOpen} onOpenChange={open => { if (!busy) setLogoutOpen(open) }}>
      <AlertDialogContent dir={dir}><AlertDialogHeader><AlertDialogTitle>{t('security.endAllTitle')}</AlertDialogTitle>
        <AlertDialogDescription>{t('security.endAllDesc')}</AlertDialogDescription></AlertDialogHeader>
        {logoutError && <p role="alert" className="text-sm text-destructive">{logoutError}</p>}
        <AlertDialogFooter><AlertDialogCancel disabled={!!busy}>{t('common.cancel')}</AlertDialogCancel>
          <AlertDialogAction disabled={!!busy} onClick={e => { e.preventDefault(); void logoutAll() }}>{t('security.confirmLogout')}</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    <AlertDialog open={!!revokeSession} onOpenChange={open => { if (!open && !busy) setRevokeSession(null) }}>
      <AlertDialogContent dir={dir}><AlertDialogHeader><AlertDialogTitle>{t('security.endOneTitle')}</AlertDialogTitle>
        <AlertDialogDescription>{revokeSession?.current ? t('security.endCurrentDesc') : t('security.endOtherDesc')}</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel disabled={!!busy}>{t('common.cancel')}</AlertDialogCancel>
          <AlertDialogAction disabled={!!busy} onClick={e => { e.preventDefault(); void revoke() }}>{t('security.endSession')}</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>
}
