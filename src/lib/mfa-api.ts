import type { MfaEnrollStart, MfaStatus } from '@green-community/types';
import { apiFetch } from './api-client';

export const MFA_TOKEN_STORAGE_KEY = 'rp-mfa-token';

interface SessionTokens {
  accessToken: string;
  refreshToken: string;
}

/**
 * `token` is either the current session's access token (opt-in from settings) or the
 * short-lived `mfaToken` from a login challenge — the backend accepts both on the
 * enrollment routes and only the `mfaToken` on `verify`.
 */
export const mfaApi = {
  status: (token: string) => apiFetch<MfaStatus>('/auth/mfa/status', { token }),

  enrollStart: (token: string) => apiFetch<MfaEnrollStart>('/auth/mfa/enroll/start', { method: 'POST', token }),

  enrollConfirm: (token: string, code: string) =>
    apiFetch<{ recoveryCodes: string[] } & Partial<SessionTokens>>('/auth/mfa/enroll/confirm', {
      method: 'POST',
      body: { code },
      token
    }),

  verify: (mfaToken: string, code: string) =>
    apiFetch<SessionTokens>('/auth/mfa/verify', { method: 'POST', body: { code }, token: mfaToken }),

  disable: (token: string, code: string) => apiFetch<{ disabled: true }>('/auth/mfa/disable', { method: 'POST', body: { code }, token }),

  regenerateRecoveryCodes: (token: string, code: string) =>
    apiFetch<{ recoveryCodes: string[] }>('/auth/mfa/recovery-codes/regenerate', { method: 'POST', body: { code }, token })
};
