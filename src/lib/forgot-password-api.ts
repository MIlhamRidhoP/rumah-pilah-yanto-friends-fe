import { apiFetch } from './api-client';

export const RESET_TOKEN_STORAGE_KEY = 'forgot-password-reset-token';

export function requestPasswordReset(email: string): Promise<void> {
  return apiFetch<void>('/auth/forgot-password', { method: 'POST', body: { email }, token: null });
}

export function verifyOtp(email: string, otp: string): Promise<{ resetToken: string }> {
  return apiFetch<{ resetToken: string }>('/auth/verify-otp', { method: 'POST', body: { email, otp }, token: null });
}

export function resetPassword(resetToken: string, newPassword: string): Promise<void> {
  return apiFetch<void>('/auth/reset-password', { method: 'POST', body: { resetToken, newPassword }, token: null });
}
