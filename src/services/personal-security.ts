import { api } from '@/lib/api'

export interface PasswordPolicy {
  required_length: number
  require_digit: boolean
  require_lowercase: boolean
  require_uppercase: boolean
  require_non_alphanumeric: boolean
  required_unique_chars: number
  maximum_length: number
}
export interface AccountSecurity {
  email: string
  email_confirmed: boolean
  has_password: boolean
  password_policy: PasswordPolicy
}
export interface AccountSession { id: string; created_at: string; expires_at: string; current: boolean }
const path = '/settings/personal-security'

export const personalSecurityService = {
  get: () => api.get<{ data: AccountSecurity }>(path),
  password: (current_password: string, new_password: string, confirm_password: string) =>
    api.post(path + '/password', { current_password, new_password, confirm_password }),
  email: (current_password: string, new_email: string) => api.post(path + '/email', { current_password, new_email }),
  logoutAll: () => api.post(path + '/logout-all'),
  sessions: () => api.get<{ data: AccountSession[] }>('/auth/sessions'),
  revoke: (id: string) => api.delete('/auth/sessions/' + id),
}
