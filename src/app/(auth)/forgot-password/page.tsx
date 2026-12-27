'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { requestPasswordReset } from '@/lib/forgot-password-api';
import { ApiError } from '@/lib/api-client';
import { catatKirim, detikTunggu, kodeGalatAuth, PESAN_JARINGAN, pesanTerlaluBanyak } from '@/lib/auth-kode';
import { clearPendingEmail, readPendingEmail, RESET_EMAIL_STORAGE_KEY, savePendingEmail } from '@/lib/pending-email';
import { Banner1, HeroAuth1, KartuAuth1, KolomTeks1, LayarAuth1, TautanTeks1, TombolAuth1, type VarianBannerAuth } from '@/components/auth-1/auth-1';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Auth 1.0 / Lupa sandi (section 70225): Form 72521, Galat email kosong 74844, Gagal jaringan 74819, Memuat 72547.
 * Lanjut ke /forgot-password/verify (OTP 72622) lalu /forgot-password/reset (kata sandi baru 72572, Berhasil 72694, Gagal 72718).
 */
export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  useEffect(() => {
    const tersimpan = readPendingEmail(RESET_EMAIL_STORAGE_KEY);
    if (tersimpan) setEmail(tersimpan);
  }, []);
  const [galatEmail, setGalatEmail] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ varian: VarianBannerAuth; teks: string } | null>(null);
  const [jaringan, setJaringan] = useState(false);
  const [memuat, setMemuat] = useState(false);

  async function kirim(e: React.FormEvent) {
    e.preventDefault();
    if (memuat) return;
    const bersih = email.trim();
    setBanner(null);
    setJaringan(false);
    if (!bersih) return setGalatEmail('Email wajib diisi.');
    if (!emailPattern.test(bersih)) return setGalatEmail('Format email belum benar. Contoh: nama@contoh.id');
    setGalatEmail(null);
    setMemuat(true);
    try {
      await requestPasswordReset(bersih);
      savePendingEmail(RESET_EMAIL_STORAGE_KEY, bersih);
      catatKirim('reset', bersih);
      router.push('/forgot-password/verify');
    } catch (err) {
      setMemuat(false);
      const k = kodeGalatAuth(err);
      if (k === 'JARINGAN') {
        setJaringan(true);
        setBanner({ varian: 'galat', teks: PESAN_JARINGAN });
      } else if (k === 'RATE_LIMITED') setBanner({ varian: 'peringatan', teks: pesanTerlaluBanyak(detikTunggu(err)) });
      else if (err instanceof ApiError && err.status === 400) setGalatEmail('Format email belum benar. Contoh: nama@contoh.id');
      else setBanner({ varian: 'galat', teks: err instanceof ApiError ? err.message : 'Kode belum bisa dikirim. Coba lagi.' });
    }
  }

  return (
    <LayarAuth1>
      <HeroAuth1 judul="Lupa kata sandi" subjudul="Tenang, kami bantu buat yang baru." />
      <KartuAuth1>
        <form method="post" action="/forgot-password" onSubmit={kirim} noValidate className="flex flex-col gap-4">
          {banner ? <Banner1 varian={banner.varian}>{banner.teks}</Banner1> : null}
          <p className="text-base text-tinta-900">Masukkan email yang Anda pakai untuk mendaftar.</p>
          <KolomTeks1
            id="email"
            name="email"
            label="Email akun Anda"
            inputMode="email"
            autoComplete="email"
            placeholder="nama@contoh.id"
            bantuan="Kami kirim kode 6 angka ke email ini."
            galat={galatEmail}
            nonaktif={memuat}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setGalatEmail(null);
              if (!jaringan) setBanner(null);
            }}
          />
          {jaringan ? <p className="text-sm text-tinta-500">Data Anda masih tersimpan di layar ini.</p> : null}
          <TombolAuth1 type="submit" memuat={memuat} teksMemuat="Mengirim kode...">
            {jaringan ? 'Coba lagi' : 'Kirim kode'}
          </TombolAuth1>
          <p className="text-sm text-tinta-500">Tidak bisa membuka email itu? Minta Pengurus komunitas Anda mengatur ulang sandi. Pengurus menghubungi Admin.</p>
          {memuat ? (
            <p role="status" className="min-h-11 py-3 text-center text-base text-tinta-700">
              Mohon tunggu sebentar.
            </p>
          ) : (
            <TautanTeks1 href="/login" onClick={() => clearPendingEmail(RESET_EMAIL_STORAGE_KEY)}>
              Kembali ke halaman masuk
            </TautanTeks1>
          )}
        </form>
      </KartuAuth1>
    </LayarAuth1>
  );
}
