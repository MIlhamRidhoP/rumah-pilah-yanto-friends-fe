'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { safeCallbackUrl } from '@/lib/callback-url';
import { MFA_TOKEN_STORAGE_KEY, mfaApi } from '@/lib/mfa-api';
import { MfaDaftar1 } from '@/components/auth-1/mfa-daftar-1';

/*
 * Auth 1.0 / MFA pendaftaran wajib (login Admin): memakai MfaDaftar1 (Pindai QR 72009, Gagal jaringan 75128, Kode pemulihan 72048/74417,
 * Gagal 72080, Berhasil 72099). Panggilan memakai mfaToken sementara dari tantangan login; token sesi dari konfirmasi disimpan
 * sampai pengguna menekan "Selesai", lalu masuk lewat signIn seperti alur sebelumnya.
 */

type ApiFn = <T>(path: string, options?: { method?: 'GET' | 'POST'; body?: unknown }) => Promise<T>;

export default function MfaEnrollPage() {
  const router = useRouter();
  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const pendingTokens = useRef<{ accessToken: string; refreshToken: string } | null>(null);
  const finishing = useRef(false);

  useEffect(() => {
    const stored = sessionStorage.getItem(MFA_TOKEN_STORAGE_KEY);
    if (!stored) {
      router.replace('/login');
      return;
    }
    setMfaToken(stored);
  }, [router]);

  if (!mfaToken) return null;

  // Adaptor `api` untuk MfaDaftar1: hanya dua rute pendaftaran, keduanya memakai mfaToken login.
  const api: ApiFn = async <T,>(path: string, options?: { method?: 'GET' | 'POST'; body?: unknown }) => {
    if (path === '/auth/mfa/enroll/start') return (await mfaApi.enrollStart(mfaToken)) as T;
    if (path === '/auth/mfa/enroll/confirm') {
      const code = (options?.body as { code: string }).code;
      const data = await mfaApi.enrollConfirm(mfaToken, code);
      if (data.accessToken && data.refreshToken) {
        pendingTokens.current = { accessToken: data.accessToken, refreshToken: data.refreshToken };
      }
      return { recoveryCodes: data.recoveryCodes } as T;
    }
    throw new Error(`Rute MFA tidak didukung: ${path}`);
  };

  async function selesai() {
    const tokens = pendingTokens.current;
    if (!tokens || finishing.current) return;
    finishing.current = true;
    const result = await signIn('credentials', {
      preAuthAccessToken: tokens.accessToken,
      preAuthRefreshToken: tokens.refreshToken,
      redirect: false
    });
    sessionStorage.removeItem(MFA_TOKEN_STORAGE_KEY);
    if (result?.error) {
      router.push('/login');
      return;
    }
    router.push(safeCallbackUrl(window.location.search));
    router.refresh();
  }

  // Batal: sebelumnya tidak ada tombol batal; kembali ke halaman masuk dan buang token sementara.
  function batal() {
    sessionStorage.removeItem(MFA_TOKEN_STORAGE_KEY);
    router.push('/login');
  }

  return <MfaDaftar1 api={api} onSelesai={selesai} onBatal={batal} />;
}
