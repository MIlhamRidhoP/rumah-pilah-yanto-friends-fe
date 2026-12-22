'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { RESET_TOKEN_STORAGE_KEY, resetPassword } from '@/lib/forgot-password-api';
import { ApiError } from '@/lib/api-client';
import { masalahSandiBaru } from '@/lib/sandi';
import { detikTunggu, kodeGalatAuth, PESAN_JARINGAN, pesanTerlaluBanyak } from '@/lib/auth-kode';
import {
  clearPendingEmail,
  LOGIN_EMAIL_STORAGE_KEY,
  LOGIN_NOTICE_STORAGE_KEY,
  readPendingEmail,
  RESET_EMAIL_STORAGE_KEY,
  savePendingEmail
} from '@/lib/pending-email';
import {
  Banner1,
  HeroAuth1,
  KartuAuth1,
  KekuatanSandi1,
  KolomSandi1,
  LayarAuth1,
  LingkaranBerhasil1,
  LingkaranStatus1,
  TautanTeks1,
  TombolAuth1,
  hitungKekuatanSandi,
  type VarianBannerAuth
} from '@/components/auth-1/auth-1';

type Layar = 'form' | 'berhasil' | 'gagal';

/**
 * Auth 1.0 / Lupa sandi baru (section 70225): Normal 72572, Gagal jaringan 75294, Galat sandi tidak cocok 72771, Berhasil 72694, Gagal 72718.
 * "Gagal" = token reset tidak berlaku (BE: RESET_TOKEN_INVALID / RESET_TOKEN_EXPIRED, atau 401 pada BE lama).
 */
function hapusTokenReset(): void {
  try {
    sessionStorage.removeItem(RESET_TOKEN_STORAGE_KEY);
  } catch {
    // diabaikan pada mode privat ketat
  }
}

export default function ResetPasswordPage() {
  const router = useRouter();
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [layar, setLayar] = useState<Layar>('form');
  const [baru, setBaru] = useState('');
  const [ulang, setUlang] = useState('');
  const [dikirim, setDikirim] = useState(false);
  const [sentuhUlang, setSentuhUlang] = useState(false);
  const [galatBaruServer, setGalatBaruServer] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ varian: VarianBannerAuth; teks: string } | null>(null);
  const [jaringan, setJaringan] = useState(false);
  const [memuat, setMemuat] = useState(false);

  useEffect(() => {
    let token: string | null = null;
    try {
      token = sessionStorage.getItem(RESET_TOKEN_STORAGE_KEY);
    } catch {
      token = null;
    }
    if (!token) {
      router.replace('/forgot-password');
      return;
    }
    setResetToken(token);
    setChecked(true);
  }, [router]);

  const galatBaru =
    galatBaruServer ?? (dikirim && baru.length === 0 ? 'Kata sandi wajib diisi.' : dikirim ? masalahSandiBaru(baru) : null);
  const galatUlang =
    ulang.length > 0 && ulang !== baru && (sentuhUlang || dikirim)
      ? 'Kata sandi tidak sama dengan yang di atas.'
      : dikirim && ulang.length === 0
        ? 'Ulangi kata sandi wajib diisi.'
        : null;

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    if (memuat || !resetToken) return;
    setDikirim(true);
    setBanner(null);
    setJaringan(false);
    setGalatBaruServer(null);
    if (masalahSandiBaru(baru) !== null || baru.length === 0 || ulang !== baru) return;
    setMemuat(true);
    try {
      await resetPassword(resetToken, baru);
      hapusTokenReset();
      const emailTersimpan = readPendingEmail(RESET_EMAIL_STORAGE_KEY);
      if (emailTersimpan) savePendingEmail(LOGIN_EMAIL_STORAGE_KEY, emailTersimpan);
      savePendingEmail(LOGIN_NOTICE_STORAGE_KEY, 'Kata sandi baru berhasil disimpan. Silakan masuk dengan kata sandi baru.');
      clearPendingEmail(RESET_EMAIL_STORAGE_KEY);
      setBaru('');
      setUlang('');
      setLayar('berhasil');
    } catch (err) {
      setMemuat(false);
      const k = kodeGalatAuth(err);
      if (k === 'JARINGAN') {
        setJaringan(true);
        setBanner({ varian: 'galat', teks: PESAN_JARINGAN });
      } else if (k === 'RESET_TOKEN_INVALID' || k === 'RESET_TOKEN_EXPIRED' || (err instanceof ApiError && err.status === 401)) {
        hapusTokenReset();
        setResetToken(null);
        setLayar('gagal');
      } else if (k === 'RATE_LIMITED') setBanner({ varian: 'peringatan', teks: pesanTerlaluBanyak(detikTunggu(err)) });
      else if (err instanceof ApiError && err.status === 400) setGalatBaruServer(err.message);
      else setBanner({ varian: 'galat', teks: err instanceof ApiError ? err.message : 'Kata sandi belum bisa disimpan. Coba lagi.' });
    }
  }

  if (!checked && layar === 'form') return null;

  if (layar === 'berhasil') {
    return (
      <LayarAuth1>
        <HeroAuth1 tinggi judul="Lupa kata sandi" subjudul="Akun Anda aman kembali." />
        <KartuAuth1 className="gap-4">
          <LingkaranBerhasil1 />
          <h2 className="text-center text-[22px] font-bold leading-tight text-tinta-900">Kata sandi baru tersimpan</h2>
          <p className="text-center text-base text-tinta-700">Perangkat lain yang sedang masuk akan keluar otomatis. Silakan masuk dengan kata sandi baru.</p>
          <TombolAuth1 type="button" onClick={() => router.push('/login')}>
            Masuk
          </TombolAuth1>
        </KartuAuth1>
      </LayarAuth1>
    );
  }

  if (layar === 'gagal') {
    return (
      <LayarAuth1>
        <HeroAuth1 tinggi judul="Lupa kata sandi" subjudul="Kata sandi Anda belum berubah." />
        <KartuAuth1 className="gap-4">
          <LingkaranStatus1 varian="ditolak" />
          <h2 className="text-center text-[22px] font-bold leading-tight text-tinta-900">Kode sudah tidak berlaku</h2>
          <p className="text-center text-base text-tinta-700">
            Waktu habis atau koneksi terputus. Kata sandi Anda belum berubah. Coba lagi, atau minta kode baru.
          </p>
          <TombolAuth1 type="button" onClick={() => router.replace('/forgot-password/verify')}>
            Coba lagi
          </TombolAuth1>
          <TautanTeks1 href="/forgot-password">Minta kode baru</TautanTeks1>
        </KartuAuth1>
      </LayarAuth1>
    );
  }

  return (
    <LayarAuth1>
      <HeroAuth1 judul="Buat kata sandi baru" subjudul="Satu langkah terakhir." />
      <KartuAuth1>
        <form method="post" action="/forgot-password/reset" onSubmit={simpan} noValidate className="flex flex-col gap-4">
          {banner ? <Banner1 varian={banner.varian}>{banner.teks}</Banner1> : null}
          <p className="text-base text-tinta-900">Pilih kata sandi yang mudah Anda ingat, tetapi sulit ditebak orang lain.</p>
          <KolomSandi1
            id="newPassword"
            name="newPassword"
            label="Kata sandi baru"
            autoComplete="new-password"
            placeholder="Ketik kata sandi baru"
            bantuan="Minimal 8 karakter."
            galat={galatBaru}
            nonaktif={memuat}
            value={baru}
            onChange={(e) => {
              setBaru(e.target.value);
              setGalatBaruServer(null);
              if (!jaringan) setBanner(null);
            }}
          />
          {baru.length > 0 ? <KekuatanSandi1 tingkat={hitungKekuatanSandi(baru)} /> : null}
          <KolomSandi1
            id="confirmPassword"
            name="confirmPassword"
            label="Ulangi kata sandi baru"
            autoComplete="new-password"
            placeholder="Ketik ulang sandi baru"
            bantuan="Ketik lagi kata sandi yang sama."
            galat={galatUlang}
            nonaktif={memuat}
            value={ulang}
            onChange={(e) => setUlang(e.target.value)}
            onBlur={() => setSentuhUlang(true)}
          />
          {jaringan ? <p className="text-sm text-tinta-500">Data Anda masih tersimpan di layar ini.</p> : null}
          <TombolAuth1 type="submit" memuat={memuat} teksMemuat="Menyimpan...">
            {jaringan ? 'Coba lagi' : 'Simpan kata sandi baru'}
          </TombolAuth1>
          <TautanTeks1
            href="/login"
            onClick={() => {
              hapusTokenReset();
              clearPendingEmail(RESET_EMAIL_STORAGE_KEY);
            }}
          >
            Batal, kembali ke halaman masuk
          </TautanTeks1>
        </form>
      </KartuAuth1>
    </LayarAuth1>
  );
}
