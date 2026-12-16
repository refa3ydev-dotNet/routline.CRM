"use client"

import React, { useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/hooks/use-auth"
import { isMockMode } from "@/lib/api-mode"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Mail, Lock, LogIn, Loader2, Eye, EyeOff } from "lucide-react"
import { api } from '@/lib/api'
import { accountFactorsService } from '@/services/account-factors'
import { authService } from '@/services/auth'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function destinationFor(isPlatformAdmin?: boolean) {
  if (isPlatformAdmin) return '/super-admin/tenants'
  return isMockMode ? '/dashboard' : '/contacts'
}

export function LoginForm({ onBusyChange }: { onBusyChange?: (busy: boolean) => void }) {
  const router = useRouter()
  const { login, refreshAccount } = useAuth()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [remember, setRemember] = useState(false)
  const [error, setError] = useState("")
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string
    password?: string
    code?: string
  }>({})
  const [isLoading, setIsLoading] = useState(false)
  const [challenge, setChallenge] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [recovery, setRecovery] = useState(false)
  const emailInputRef = useRef<HTMLInputElement>(null)
  const passwordInputRef = useRef<HTMLInputElement>(null)
  const codeInputRef = useRef<HTMLInputElement>(null)

  const resolvePlatformAdmin = async (): Promise<boolean> => {
    try {
      const { isPlatformAdmin } = await refreshAccount()
      return isPlatformAdmin
    } catch {
      try {
        const me = await authService.getUser()
        return Boolean(me?.isPlatformAdmin)
      } catch {
        return false
      }
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")

    // Read the live DOM input value as a fallback so browser autofill or fills that land
    // before React's synthetic onChange commits still submit what is visibly in the fields.
    let submittedEmail = email
    let submittedPassword = password
    let submittedCode = code

    if (challenge) {
      submittedCode = codeInputRef.current?.value ?? code
      if (submittedCode !== code) setCode(submittedCode)
      const trimmedCode = submittedCode.trim()
      if (!trimmedCode) {
        setFieldErrors({ code: recovery ? "Enter a recovery code." : "Enter your 6-digit authenticator code." })
        return
      }
      if (!recovery && !/^\d{6}$/.test(trimmedCode)) {
        setFieldErrors({ code: "Authenticator code must be 6 digits." })
        return
      }
      setFieldErrors({})
    } else {
      submittedEmail = emailInputRef.current?.value ?? email
      submittedPassword = passwordInputRef.current?.value ?? password
      if (submittedEmail !== email) setEmail(submittedEmail)
      if (submittedPassword !== password) setPassword(submittedPassword)
      const nextErrors: { email?: string; password?: string } = {}
      const trimmedEmail = submittedEmail.trim()
      if (!trimmedEmail) nextErrors.email = "Email is required."
      else if (!EMAIL_REGEX.test(trimmedEmail)) nextErrors.email = "Enter a valid email address."
      if (!submittedPassword) nextErrors.password = "Password is required."
      setFieldErrors(nextErrors)
      if (Object.keys(nextErrors).length > 0) return
    }

    setIsLoading(true)
    onBusyChange?.(true)
    let navigating = false

    try {
      if (challenge) {
        const { error } = await api.post('/auth/two-factor', { challenge_token: challenge, code: submittedCode.trim(), recovery })
        if (error) { setError(error); return }
        const isPlatformAdmin = await resolvePlatformAdmin()
        navigating = true; window.location.assign(destinationFor(isPlatformAdmin)); return
      }
      const result = await login(submittedEmail.trim(), submittedPassword, remember)
      if (result.requiresTwoFactor && result.challengeToken) {
        setChallenge(result.challengeToken); setPassword(''); setCode(''); setFieldErrors({}); return
      }
      if (result.success) {
        router.replace(destinationFor(result.isPlatformAdmin))
        navigating = true
      } else {
        setError(result.error || "Invalid email or password")
      }
    } catch {
      setError("An error occurred during login")
    } finally {
      if (!navigating) {
        setIsLoading(false)
        onBusyChange?.(false)
      }
    }
  }

  const handlePasskey = async () => {
    if (isLoading) return
    setError(''); setFieldErrors({}); setIsLoading(true); onBusyChange?.(true)
    try {
      const result = await accountFactorsService.login(remember)
      if (result.error) throw new Error(result.error)
      const isPlatformAdmin = await resolvePlatformAdmin()
      window.location.assign(destinationFor(isPlatformAdmin))
    } catch (failure) {
      setError(failure instanceof DOMException && failure.name === 'NotAllowedError' ? 'Passkey sign-in was cancelled or timed out.' : failure instanceof Error ? failure.message : 'Passkey sign-in failed.')
      setIsLoading(false); onBusyChange?.(false)
    }
  }

  const inputClassBase = "w-full h-11 rounded-xl border text-white placeholder:text-white/40 text-sm focus:outline-none transition-all duration-200"
  const inputBorder = (invalid?: boolean) =>
    invalid
      ? "border-status-danger focus:border-status-danger ring-2 ring-status-danger/20"
      : "border-white/10 focus:border-white/20"
  const inputClass = (invalid?: boolean) => `${inputClassBase} pl-10 pr-3 ${inputBorder(invalid)}`
  const inputClassPassword = (invalid?: boolean) => `${inputClassBase} pl-10 pr-10 ${inputBorder(invalid)}`
  const inputStyle = { backgroundColor: "#1e1e24", WebkitBoxShadow: "0 0 0 1000px #1e1e24 inset", WebkitTextFillColor: "#fff" as const }

  return (
    <form onSubmit={handleSubmit} noValidate className="login-form space-y-5">
      <style>{`
        .login-form input:-webkit-autofill,
        .login-form input:-webkit-autofill:hover,
        .login-form input:-webkit-autofill:focus,
        .login-form input:-webkit-autofill:active {
          -webkit-box-shadow: 0 0 0 1000px #1e1e24 inset !important;
          -webkit-text-fill-color: #fff !important;
          caret-color: #fff !important;
          transition: background-color 5000s ease-in-out 0s;
        }
        .login-form input::placeholder {
          -webkit-text-fill-color: rgba(255, 255, 255, 0.4) !important;
        }
      `}</style>
      {error && (
        <div role="alert" className="p-3 rounded-lg bg-status-danger/10 border border-status-danger/20 text-status-danger text-sm">
          {error}
        </div>
      )}

      <div className="space-y-4">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/70">
          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
          Welcome Back
        </div>
        <h1 className="text-3xl font-bold text-white leading-tight">
          Sign in to your account
        </h1>
        <p className="text-sm text-white/60 leading-relaxed">
          Access your workspace and continue managing your business with Rootline CRM.
        </p>
      </div>

      {challenge ? <div className="space-y-4">
        <p className="text-sm text-white/70">{recovery ? 'Enter one of your saved recovery codes.' : 'Enter the six-digit code from your authenticator app.'}</p>
        <div className="space-y-1.5">
          <Label htmlFor="verification-code" className="text-white">{recovery ? 'Recovery code' : 'Authenticator code'}</Label>
          <input
            ref={codeInputRef}
            id="verification-code"
            autoComplete="one-time-code"
            inputMode={recovery ? 'text' : 'numeric'}
            aria-invalid={Boolean(fieldErrors.code) || undefined}
            maxLength={128}
            value={code}
            onChange={e => {
              setCode(e.target.value)
              if (fieldErrors.code) setFieldErrors(prev => ({ ...prev, code: undefined }))
            }}
            className={`${inputClassBase} px-3.5 ${inputBorder(Boolean(fieldErrors.code))}`}
            style={inputStyle}
            disabled={isLoading}
          />
          {fieldErrors.code && (
            <p role="alert" className="text-xs text-status-danger">{fieldErrors.code}</p>
          )}
        </div>
        <button type="button" disabled={isLoading} className="text-sm text-white/70 underline" onClick={() => { setRecovery(!recovery); setCode(''); setError(''); setFieldErrors({}) }}>
          {recovery ? 'Use authenticator app' : 'Use a recovery code'}
        </button>
        <button type="button" disabled={isLoading} className="block text-sm text-white/70 underline" onClick={() => { setChallenge(null); setCode(''); setError(''); setFieldErrors({}) }}>Back to sign in</button>
      </div> : <>
      <div className="space-y-2">
        <Label htmlFor="email" className="text-white text-sm font-medium">
          Email
        </Label>
        <div className="relative">
          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
          <input
            ref={emailInputRef}
            id="email"
            type="email"
            placeholder="you@company.com"
            aria-invalid={Boolean(fieldErrors.email) || undefined}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              if (fieldErrors.email) setFieldErrors(prev => ({ ...prev, email: undefined }))
            }}
            className={inputClass(Boolean(fieldErrors.email))}
            style={inputStyle}
            dir="ltr"
          />
        </div>
        {fieldErrors.email && (
          <p role="alert" className="text-xs text-status-danger">{fieldErrors.email}</p>
        )}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="password" className="text-white text-sm font-medium">
            Password
          </Label>
          <a href="#" className="text-xs text-white/50 hover:text-white/70 transition-colors">
            Forgot password?
          </a>
        </div>
        <div className="relative">
          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
          <input
            ref={passwordInputRef}
            id="password"
            type={showPassword ? "text" : "password"}
            placeholder="Enter your password"
            aria-invalid={Boolean(fieldErrors.password) || undefined}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
              if (fieldErrors.password) setFieldErrors(prev => ({ ...prev, password: undefined }))
            }}
            className={inputClassPassword(Boolean(fieldErrors.password))}
            style={inputStyle}
            dir="ltr"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60 transition-colors"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
        {fieldErrors.password && (
          <p role="alert" className="text-xs text-status-danger">{fieldErrors.password}</p>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setRemember(!remember)}
          className={`w-4 h-4 rounded border transition-colors flex items-center justify-center ${
            remember
              ? "bg-primary border-primary"
              : "border-white/20 bg-transparent"
          }`}
        >
          {remember && (
            <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          )}
        </button>
        <span className="text-sm text-white/70">Remember me for 30 days</span>
      </div>
      </>}

      <Button type="submit" className="w-full h-11 rounded-xl bg-white text-black hover:bg-white/90 font-semibold transition-all duration-200" disabled={isLoading}>
        {isLoading ? (
          <Loader2 className="h-4 w-4 animate-spin text-current" />
        ) : (
          <>
            {challenge ? 'Verify code' : 'Sign in'}
            <LogIn className="w-4 h-4 ml-1" />
          </>
        )}
      </Button>
      {!isMockMode && !challenge && <Button type="button" variant="outline" disabled={isLoading} onClick={handlePasskey} className="w-full text-white">Sign in with a passkey</Button>}
      {!isMockMode && <a href="/register" className="block text-center text-sm text-white/70">Create an account and workspace</a>}
    </form>
  )
}
