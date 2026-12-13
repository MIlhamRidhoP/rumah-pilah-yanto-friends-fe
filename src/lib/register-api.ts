import { apiFetch } from './api-client';

export interface RegisterPayload {
  name: string;
  email: string;
  phone?: string;
  password: string;
}

export function registerUser(payload: RegisterPayload): Promise<void> {
  return apiFetch<void>('/auth/register', { method: 'POST', body: payload, token: null });
}

export interface VerifyEmailResult {
  /** Present only when the account can sign in immediately; the verify screen ignores it and routes to /login regardless. */
  tokens: { accessToken: string; refreshToken: string } | null;
  /** Set for a pengurus whose komunitas isn't approved yet: email is verified, but no session until an admin approves. */
  pendingKomunitas: { id: string; name: string; status: 'PENDING' | 'REVIEW' | 'REJECTED' } | null;
}

export function verifyEmail(email: string, otp: string): Promise<VerifyEmailResult> {
  return apiFetch<VerifyEmailResult>('/auth/verify-email', { method: 'POST', body: { email, otp }, token: null });
}

export function resendVerification(email: string): Promise<void> {
  return apiFetch<void>('/auth/resend-verification', { method: 'POST', body: { email }, token: null });
}
