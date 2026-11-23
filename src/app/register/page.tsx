'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { api } from '@/lib/api'
import { useAuth } from '@/hooks/use-auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export default function RegisterPage() {
  const router = useRouter()
  const { login } = useAuth()
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>
    setError(''); setSaving(true)
    try {
      const result = await api.post('/auth/register', values)
      if (result.error) throw new Error(result.error)
      const signedIn = await login(values.email, values.password)
      if (!signedIn.success) throw new Error(signedIn.error)
      router.replace('/contacts')
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Account creation failed.') }
    finally { setSaving(false) }
  }
  return <main className="min-h-screen flex items-center justify-center bg-background p-6">
    <form onSubmit={submit} className="w-full max-w-md space-y-4 rounded-xl border p-6">
      <h1 className="text-xl font-semibold">Create your account and workspace</h1>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {[
        { name: 'first_name', label: 'First name', type: 'text', maxLength: 100 },
        { name: 'last_name', label: 'Last name', type: 'text', maxLength: 100 },
        { name: 'workspace_name', label: 'Workspace name', type: 'text', maxLength: 200 },
        { name: 'email', label: 'Email', type: 'email', maxLength: 256 },
        { name: 'password', label: 'Password', type: 'password', maxLength: 128 },
      ].map(field => <div key={field.name} className="space-y-1">
        <Label htmlFor={field.name}>{field.label}</Label>
        <Input {...field} id={field.name} required={field.name !== 'last_name'} minLength={field.name === 'password' ? 12 : undefined}
          autoComplete={field.name === 'password' ? 'new-password' : undefined} />
      </div>)}
      <p className="text-xs text-muted-foreground">Use at least 12 characters, including uppercase, lowercase, a number and a symbol.</p>
      <Button disabled={saving} type="submit" className="w-full">{saving ? 'Creating…' : 'Create account'}</Button>
      <a href="/login" className="block text-center text-sm underline">Sign in</a>
    </form>
  </main>
}
