import { api } from '@/lib/api'

export interface PasskeyInfo { id: string; name: string; created_at: string }
export interface AccountFactors { two_factor_enabled: boolean; recovery_codes_remaining: number; passkeys: PasskeyInfo[] }
export interface FactorProof { current_password: string; code: string; recovery: boolean }
export interface AuthenticatorSetup { challenge_token: string; shared_key: string; authenticator_uri: string }
interface PasskeyOptions { challenge_token: string; options: Record<string, unknown> }
const path = '/settings/personal-security/factors'

export function supportsPasskeys() {
  return typeof PublicKeyCredential !== 'undefined' && window.isSecureContext &&
    typeof PublicKeyCredential.parseCreationOptionsFromJSON === 'function' && typeof PublicKeyCredential.parseRequestOptionsFromJSON === 'function'
}
function credentialJson(credential: Credential | null) {
  if (!(credential instanceof PublicKeyCredential)) throw new Error('No passkey was selected.')
  return JSON.stringify(credential.toJSON())
}
export const accountFactorsService = {
  get: () => api.get<{ data: AccountFactors }>(path),
  setup: (proof: FactorProof) => api.post<{ data: AuthenticatorSetup }>(path + '/authenticator/setup', proof),
  enable: (challenge_token: string, code: string) => api.post<{ data: { recovery_codes: string[] } }>(path + '/authenticator/enable', { challenge_token, code }),
  disable: (proof: FactorProof) => api.post(path + '/authenticator/disable', proof),
  regenerate: (proof: FactorProof) => api.post<{ data: { recovery_codes: string[] } }>(path + '/recovery-codes', proof),
  remove: (id: string, proof: FactorProof) => api.post(path + '/passkeys/' + encodeURIComponent(id) + '/remove', proof),
  async register(name: string, proof: FactorProof) {
    if (!supportsPasskeys()) throw new Error('Passkeys require a compatible browser on localhost or HTTPS.')
    const { data, error } = await api.post<{ data: PasskeyOptions }>(path + '/passkeys/options', proof)
    if (error || !data) throw new Error(error || 'Could not start passkey registration.')
    const credential = await navigator.credentials.create({ publicKey: PublicKeyCredential.parseCreationOptionsFromJSON(data.data.options as unknown as PublicKeyCredentialCreationOptionsJSON) })
    return api.post(path + '/passkeys', { challenge_token: data.data.challenge_token, credential_json: credentialJson(credential), name })
  },
  async login(remember: boolean) {
    if (!supportsPasskeys()) throw new Error('Passkeys require a compatible browser on localhost or HTTPS.')
    const { data, error } = await api.post<{ data: PasskeyOptions }>('/auth/passkeys/login/options?remember=' + remember)
    if (error || !data) throw new Error(error || 'Could not start passkey sign-in.')
    const credential = await navigator.credentials.get({ publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(data.data.options as unknown as PublicKeyCredentialRequestOptionsJSON) })
    return api.post('/auth/passkeys/login/complete', { challenge_token: data.data.challenge_token, credential_json: credentialJson(credential) })
  },
}
