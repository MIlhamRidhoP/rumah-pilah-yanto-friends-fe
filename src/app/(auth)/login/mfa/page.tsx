'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { useMutation } from '@tanstack/react-query';
import { ApiError } from '@/lib/api-client';
import { kodeGalatAuth, PESAN_JARINGAN } from '@/lib/auth-kode';
import { safeCallbackUrl } from '@/lib/callback-url';
import { MFA_TOKEN_STORAGE_KEY, mfaApi } from '@/lib/mfa-api';
import { SESSION_END_PARAM } from '@/lib/session-retry';
import { Banner1, HeroAuth1, KartuAuth1, KolomTeks1, LayarAuth1, TautanTeks1, TombolAuth1, TombolTautan1 } from '@/components/auth-1/auth-1';
import { KotakOtp1 } from '@/components/auth-1/otp-auth-1';

/*
 * Auth 1.0 / MFA verifikasi (Normal 71559, Gagal jaringan 75075, Galat kode salah 71591, Terkunci 15 menit 71633, Kode pemulihan 71669).
 * Kode BE: MFA_CODE_INVALID (+ attemptsRemaining), MFA_LOCKED (+ retryAfterSeconds), MFA_SESSION_INVALID.
 */

type Galat = { jenis: 'kode' | 'jaringan' | 'umum'; teks: string };

function formatMenitDetik(detik: number): string {
  const m = Math.floor(detik / 60);
  const s = detik % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function MfaChallengePage() {
  const router = useRouter();
  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);
  const [galat, setGalat] = useState<Galat | null>(null);
  const [kunciSampai, setKunciSampai] = useState<number | null>(null);
  const [sisaKunci, setSisaKunci] = useState(0);

  useEffect(() => {
    const stored = sessionStorage.getItem(MFA_TOKEN_STORAGE_KEY);
    if (!stored) {
      router.replace('/login');
      return;
    }
    setMfaToken(stored);
  }, [router]);

  // Hitung mundur kunci: dihitung dari waktu akhir supaya tidak melenceng saat tab di latar belakang.
  useEffect(() => {
    if (kunciSampai === null) return;
    const hitung = () => {
      const sisa = Math.max(0, Math.ceil((kunciSampai - Date.now()) / 1000));
      setSisaKunci(sisa);
      if (sisa <= 0) {
        setKunciSampai(null);
        setGalat(null);
      }
    };
    hitung();
    const timer = setInterval(hitung, 1000);
    return () => clearInterval(timer);
  }, [kunciSampai]);

  const verifyMutation = useMutation({
    mutationFn: (value: string) => mfaApi.verify(mfaToken as string, value),
    onSuccess: async ({ accessToken, refreshToken }) => {
      const result = await signIn('credentials', {
        preAuthAccessToken: accessToken,
        preAuthRefreshToken: refreshToken,
        redirect: false
      });
      sessionStorage.removeItem(MFA_TOKEN_STORAGE_KEY);
      if (result?.error) {
        setGalat({ jenis: 'umum', teks: 'Gagal masuk, silakan ulangi dari halaman login' });
        return;
      }
      router.push(safeCallbackUrl(window.location.search));
      router.refresh();
    },
    onError: (err) => {
      const kode = kodeGalatAuth(err);
      if (kode === 'JARINGAN') {
        // Kode tetap terisi supaya bisa dicoba lagi (frame 75075).
        setGalat({ jenis: 'jaringan', teks: PESAN_JARINGAN });
        return;
      }
      if (kode === 'MFA_SESSION_INVALID') {
        sessionStorage.removeItem(MFA_TOKEN_STORAGE_KEY);
        router.replace(`/login?${SESSION_END_PARAM}=berakhir`);
        return;
      }
      if (kode === 'MFA_LOCKED' && err instanceof ApiError) {
        setKunciSampai(Date.now() + (err.retryAfterSeconds ?? 15 * 60) * 1000);
        setGalat({ jenis: 'umum', teks: 'Terlalu banyak kode salah. Verifikasi dikunci 15 menit demi keamanan akun Anda. Coba lagi nanti.' });
        setCode('');
        return;
      }
      if (kode === 'RATE_LIMITED' && err instanceof ApiError) {
        const detik = err.retryAfterSeconds;
        setGalat({ jenis: 'umum', teks: detik ? `Terlalu banyak percobaan. Coba lagi dalam ${detik} detik.` : 'Terlalu banyak percobaan. Coba lagi beberapa saat lagi.' });
        return;
      }
      if (kode === 'MFA_CODE_INVALID' && err instanceof ApiError) {
        const sisa = err.attemptsRemaining;
        setGalat({ jenis: 'kode', teks: typeof sisa === 'number' ? `Kode salah. Sisa ${sisa} percobaan sebelum dikunci 15 menit.` : 'Kode salah. Periksa lagi lalu coba kembali.' });
        setCode('');
        return;
      }
      setGalat({ jenis: 'umum', teks: err instanceof ApiError ? err.message : 'Kode verifikasi salah' });
      setCode('');
    }
  });

  const terkunci = kunciSampai !== null && sisaKunci > 0;
  const memuat = verifyMutation.isPending;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (terkunci || memuat) return;
    setGalat(null);
    const value = code.trim();
    if (!value || (!useRecovery && value.length < 6)) {
      setGalat({ jenis: 'kode', teks: useRecovery ? 'Masukkan kode pemulihan.' : 'Masukkan 6 angka dari aplikasi pengaman.' });
      return;
    }
    verifyMutation.mutate(value);
  }

  function gantiMode() {
    setUseRecovery((v) => !v);
    setCode('');
    if (!terkunci) setGalat(null);
  }

  if (!mfaToken) return null;

  const galatKolom = galat?.jenis === 'kode' ? galat.teks : null;
  const banner = galat && galat.jenis !== 'kode' ? galat : null;

  return (
    <LayarAuth1>
      <HeroAuth1
        judul={useRecovery ? 'Pakai kode pemulihan' : 'Verifikasi dua langkah'}
        subjudul={useRecovery ? 'Pakai jika aplikasi pengaman tidak bisa dibuka.' : 'Ketik 6 angka dari aplikasi pengaman Anda.'}
      />
      <KartuAuth1>
        <form method="post" action="/login/mfa" onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          {banner ? <Banner1 varian="galat">{banner.teks}</Banner1> : null}
          {useRecovery ? (
            <KolomTeks1
              id="code"
              name="code"
              label="Kode pemulihan"
              autoFocus
              autoComplete="one-time-code"
              placeholder="xxxxx-xxxxx"
              bantuan="Pakai salah satu kode yang Anda simpan saat mengaktifkan. Tiap kode hanya sekali pakai."
              galat={galatKolom}
              nonaktif={terkunci || memuat}
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                if (galat?.jenis === 'kode') setGalat(null);
              }}
            />
          ) : (
            <KotakOtp1
              id="code"
              nilai={code}
              onUbah={(v) => {
                setCode(v);
                if (galat?.jenis === 'kode') setGalat(null);
              }}
              galat={galatKolom}
              bantuan={terkunci ? 'Kolom dikunci sampai hitung mundur selesai.' : 'Kode berganti tiap 30 detik. Ketik yang sedang tampil.'}
              nonaktif={terkunci || memuat}
              autoFocus
            />
          )}
          {galat?.jenis === 'jaringan' ? <p className="text-sm text-tinta-500">Data Anda masih tersimpan di layar ini.</p> : null}
          <TombolAuth1 type="submit" memuat={memuat} disabled={terkunci} teksMemuat="Memverifikasi...">
            {terkunci ? `Coba lagi dalam ${formatMenitDetik(sisaKunci)}` : galat?.jenis === 'jaringan' ? 'Coba lagi' : 'Verifikasi'}
          </TombolAuth1>
          {!terkunci ? <TombolTautan1 onClick={gantiMode}>{useRecovery ? 'Pakai kode dari aplikasi' : 'Pakai kode pemulihan'}</TombolTautan1> : null}
          <TautanTeks1 href="/login">Kembali ke halaman masuk</TautanTeks1>
        </form>
      </KartuAuth1>
    </LayarAuth1>
  );
}
