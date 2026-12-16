'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff } from 'lucide-react'
import { api } from '@/lib/api'
import { useAuth } from '@/hooks/use-auth'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const TERMS_VERSION = '2026-10-01'

function meetsPasswordPolicy(password: string): boolean {
  return (
    password.length >= 12 &&
    password.length <= 128 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /[0-9]/.test(password) &&
    /[^A-Za-z0-9]/.test(password)
  )
}

interface RegisterFieldErrors {
  first_name?: string
  last_name?: string
  workspace_name?: string
  email?: string
  password?: string
  accepted_terms?: string
}

export default function RegisterPage() {
  const router = useRouter()
  const { login } = useAuth()
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [workspaceName, setWorkspaceName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({})
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const clearFieldError = (key: keyof RegisterFieldErrors) => {
    setFieldErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev))
  }

  function validate(): boolean {
    const next: RegisterFieldErrors = {}
    const trimmedFirst = firstName.trim()
    const trimmedLast = lastName.trim()
    const trimmedWorkspace = workspaceName.trim()
    const trimmedEmail = email.trim()

    if (!trimmedFirst) next.first_name = 'First name is required.'
    else if (trimmedFirst.length > 100) next.first_name = 'First name must be 100 characters or fewer.'

    if (trimmedLast.length > 100) next.last_name = 'Last name must be 100 characters or fewer.'

    if (!trimmedWorkspace) next.workspace_name = 'Workspace name is required.'
    else if (trimmedWorkspace.length > 200) next.workspace_name = 'Workspace name must be 200 characters or fewer.'

    if (!trimmedEmail) next.email = 'Email is required.'
    else if (!EMAIL_REGEX.test(trimmedEmail)) next.email = 'Enter a valid email address.'
    else if (trimmedEmail.length > 256) next.email = 'Email must be 256 characters or fewer.'

    if (!password) next.password = 'Password is required.'
    else if (!meetsPasswordPolicy(password)) {
      next.password = 'Password must be 12–128 characters with uppercase, lowercase, a number, and a symbol.'
    }

    if (!acceptedTerms) {
      next.accepted_terms = 'You must agree to the Terms and Conditions to create an account.'
    }

    setFieldErrors(next)
    return Object.keys(next).length === 0
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    if (!validate()) return

    setSaving(true)
    try {
      const payload = {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        workspace_name: workspaceName.trim(),
        email: email.trim(),
        password,
        accepted_terms: true,
        terms_version: TERMS_VERSION,
      }
      const result = await api.post('/auth/register', payload)
      if (result.error) {
        if (result.code === 'terms_not_accepted') {
          setFieldErrors((prev) => ({
            ...prev,
            accepted_terms: result.error || 'You must agree to the Terms and Conditions to create an account.',
          }))
        }
        throw new Error(result.error)
      }
      const signedIn = await login(payload.email, password)
      if (!signedIn.success) throw new Error(signedIn.error)
      router.replace('/contacts')
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Account creation failed.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-background p-6">
      <form onSubmit={submit} noValidate className="w-full max-w-md space-y-4 rounded-xl border border-border bg-card p-6 shadow-sm">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold text-foreground">Create your account and workspace</h1>
          <p className="text-xs text-muted-foreground">
            Fill in your details below to get started with Rootline CRM.
          </p>
        </div>

        {error && (
          <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label htmlFor="first_name">
              First name <span className="text-destructive">*</span>
            </Label>
            <Input
              id="first_name"
              name="first_name"
              type="text"
              maxLength={100}
              aria-invalid={Boolean(fieldErrors.first_name) || undefined}
              value={firstName}
              onChange={(e) => {
                setFirstName(e.target.value)
                clearFieldError('first_name')
              }}
            />
            {fieldErrors.first_name && (
              <p role="alert" className="text-xs text-destructive">{fieldErrors.first_name}</p>
            )}
          </div>

          <div className="space-y-1">
            <Label htmlFor="last_name">Last name</Label>
            <Input
              id="last_name"
              name="last_name"
              type="text"
              maxLength={100}
              aria-invalid={Boolean(fieldErrors.last_name) || undefined}
              value={lastName}
              onChange={(e) => {
                setLastName(e.target.value)
                clearFieldError('last_name')
              }}
            />
            {fieldErrors.last_name && (
              <p role="alert" className="text-xs text-destructive">{fieldErrors.last_name}</p>
            )}
          </div>
        </div>

        <div className="space-y-1">
          <Label htmlFor="workspace_name">
            Workspace name <span className="text-destructive">*</span>
          </Label>
          <Input
            id="workspace_name"
            name="workspace_name"
            type="text"
            maxLength={200}
            aria-invalid={Boolean(fieldErrors.workspace_name) || undefined}
            value={workspaceName}
            onChange={(e) => {
              setWorkspaceName(e.target.value)
              clearFieldError('workspace_name')
            }}
          />
          {fieldErrors.workspace_name && (
            <p role="alert" className="text-xs text-destructive">{fieldErrors.workspace_name}</p>
          )}
        </div>

        <div className="space-y-1">
          <Label htmlFor="email">
            Email <span className="text-destructive">*</span>
          </Label>
          <Input
            id="email"
            name="email"
            type="email"
            dir="ltr"
            maxLength={256}
            autoComplete="email"
            aria-invalid={Boolean(fieldErrors.email) || undefined}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              clearFieldError('email')
            }}
          />
          {fieldErrors.email && (
            <p role="alert" className="text-xs text-destructive">{fieldErrors.email}</p>
          )}
        </div>

        <div className="space-y-1">
          <Label htmlFor="password">
            Password <span className="text-destructive">*</span>
          </Label>
          <div className="relative">
            <Input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              dir="ltr"
              maxLength={128}
              autoComplete="new-password"
              aria-invalid={Boolean(fieldErrors.password) || undefined}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                clearFieldError('password')
              }}
              className="pe-9"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute end-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {fieldErrors.password ? (
            <p role="alert" className="text-xs text-destructive">{fieldErrors.password}</p>
          ) : (
            <p className="text-xs text-muted-foreground">
              Use at least 12 characters, including uppercase, lowercase, a number and a symbol.
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="accepted_terms"
            className={cn(
              'flex items-start gap-2.5 rounded-lg border p-3 text-sm cursor-pointer select-none transition-colors',
              fieldErrors.accepted_terms
                ? 'border-destructive bg-destructive/5'
                : 'border-border bg-muted/30 hover:bg-muted/50'
            )}
          >
            <Checkbox
              id="accepted_terms"
              checked={acceptedTerms}
              aria-invalid={Boolean(fieldErrors.accepted_terms) || undefined}
              onCheckedChange={(checked) => {
                const next = Boolean(checked)
                setAcceptedTerms(next)
                if (next) clearFieldError('accepted_terms')
              }}
              className="mt-0.5"
            />
            <span className="text-xs leading-relaxed text-foreground">
              I agree to the{' '}
              <Link
                href="/terms"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-primary underline hover:text-primary/80"
                onClick={(e) => e.stopPropagation()}
              >
                Terms &amp; Conditions
              </Link>{' '}
              <span className="text-destructive">*</span>
            </span>
          </label>
          {fieldErrors.accepted_terms && (
            <p role="alert" className="text-xs text-destructive">{fieldErrors.accepted_terms}</p>
          )}
        </div>

        <Button disabled={saving} type="submit" className="w-full">
          {saving ? 'Creating…' : 'Create account'}
        </Button>

        <Link href="/login" className="block text-center text-sm text-muted-foreground underline hover:text-foreground">
          Sign in
        </Link>
      </form>
    </main>
  )
}
