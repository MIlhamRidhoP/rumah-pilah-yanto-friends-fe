'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { resendVerification, verifyEmail, type VerifyEmailResult } from '@/lib/register-api';
import { ApiError } from '@/lib/api-client';
import {
  batasKirimTercapai,
  catatKirim,
  detikTunggu,
  JEDA_KIRIM_ULANG_DETIK,
  kodeGalatAuth,
  OTP_TTL_MENIT,
  PESAN_JARINGAN,
  pesanTerlaluBanyak,
  REGISTER_NAME_STORAGE_KEY,
  samarkanEmail,
  sisaJedaKirim
} from '@/lib/auth-kode';
import {
  clearPendingEmail,
  LOGIN_EMAIL_STORAGE_KEY,
  LOGIN_NOTICE_STORAGE_KEY,
  readPendingEmail,
  REGISTER_EMAIL_STORAGE_KEY,
  savePendingEmail
} from '@/lib/pending-email';
import {
  Banner1,
  HeroAuth1,
  KartuAuth1,
  LayarAuth1,
  LingkaranBerhasil1,
  TautanTeks1,
  TombolAuth1,
  TombolTautan1,
  type VarianBannerAuth
} from '@/components/auth-1/auth-1';
import { StatusKomunitas1 } from '@/components/auth-1/status-komunitas-1';
import { KotakOtp1 } from '@/components/auth-1/otp-auth-1';

const PESAN_KODE_SALAH = 'Kode salah atau sudah tidak berlaku. Periksa lagi, atau minta kode baru.';

type Hasil = { jenis: 'berhasil' } | { jenis: 'menunggu' | 'ditolak'; komunitas: string };

/**
 * Auth 1.0 / Verifikasi email (section 70225): Normal 72142, Gagal jaringan 75188, Memuat 72352, Batas kirim ulang 72321,
 * Kirim ulang berhasil 72290, Kode kedaluwarsa 72259, Kode salah 72228; lalu Daftar akun Berhasil 72469 / Menunggu persetujuan 72494.
 * BE memakai satu kode OTP_INVALID untuk salah dan kedaluwarsa (sengaja, cegah enumerasi), jadi 72259 tampil sebagai 72228. BUTUH KEPUTUSAN.
 */
export function VerifyEmailForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // A21: email dibaca dari sessionStorage, bukan URL. Tautan lama berformat ?email= tetap diterima sekali lalu dibuang dari URL.
  const [email, setEmail] = useState<string | null>(null);
  const [emailLoaded, setEmailLoaded] = useState(false);
  const [nama, setNama] = useState<string | null>(null);
  useEffect(() => {
    const fromUrl = searchParams.get('email');
    if (fromUrl) {
      savePendingEmail(REGISTER_EMAIL_STORAGE_KEY, fromUrl);
      router.replace('/register/verify');
    }
    const e = fromUrl ?? readPendingEmail(REGISTER_EMAIL_STORAGE_KEY);
    setEmail(e);
    setNama(readPendingEmail(REGISTER_NAME_STORAGE_KEY));
    if (e) {
      setCooldown(sisaJedaKirim('daftar', e));
      setBatas(batasKirimTercapai('daftar', e));
    }
    setEmailLoaded(true);
  }, [searchParams, router]);

  const [kode, setKode] = useState('');
  const [galatKode, setGalatKode] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ varian: VarianBannerAuth; teks: string } | null>(null);
  const [jaringan, setJaringan] = useState(false);
  const [memeriksa, setMemeriksa] = useState(false);
  const [mengirim, setMengirim] = useState(false);
  const [terkirimUlang, setTerkirimUlang] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [batas, setBatas] = useState(false);
  const [hasil, setHasil] = useState<Hasil | null>(null);

  useEffect(() => {
    if (emailLoaded && !email) router.replace('/register');
  }, [emailLoaded, email, router]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((c) => Math.max(c - 1, 0)), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  function ubahKode(nilai: string) {
    setKode(nilai);
    setGalatKode(null);
    setBanner(null);
    setJaringan(false);
    setTerkirimUlang(false);
  }

  async function verifikasi() {
    if (memeriksa || !email) return;
    if (kode.length !== 6) {
      setGalatKode('Masukkan 6 angka kode verifikasi.');
      return;
    }
    setMemeriksa(true);
    setGalatKode(null);
    setBanner(null);
    setJaringan(false);
    setTerkirimUlang(false);
    try {
      const result: VerifyEmailResult = await verifyEmail(email, kode);
      clearPendingEmail(REGISTER_EMAIL_STORAGE_KEY);
      // UA28/UX20: halaman masuk mengisi email otomatis (dibaca sekali dari sessionStorage).
      savePendingEmail(LOGIN_EMAIL_STORAGE_KEY, email);
      if (result.pendingKomunitas) {
        const p = result.pendingKomunitas;
        savePendingEmail(
          LOGIN_NOTICE_STORAGE_KEY,
          p.status === 'REJECTED'
            ? `Email berhasil diverifikasi, tetapi pendaftaran komunitas "${p.name}" ditolak admin. Hubungi admin untuk informasi lebih lanjut.`
            : `Email berhasil diverifikasi. Pendaftaran komunitas "${p.name}" masih menunggu verifikasi admin; Anda bisa masuk setelah komunitas disetujui.`
        );
        setHasil({ jenis: p.status === 'REJECTED' ? 'ditolak' : 'menunggu', komunitas: p.name });
      } else {
        setHasil({ jenis: 'berhasil' });
      }
      clearPendingEmail(REGISTER_NAME_STORAGE_KEY);
    } catch (err) {
      setMemeriksa(false);
      const k = kodeGalatAuth(err);
      if (k === 'JARINGAN') {
        setJaringan(true);
        setBanner({ varian: 'galat', teks: PESAN_JARINGAN });
      } else if (k === 'OTP_INVALID') {
        setGalatKode(PESAN_KODE_SALAH);
        setBanner(null);
      } else if (k === 'EMAIL_ALREADY_VERIFIED') {
        clearPendingEmail(REGISTER_EMAIL_STORAGE_KEY);
        savePendingEmail(LOGIN_EMAIL_STORAGE_KEY, email);
        setHasil({ jenis: 'berhasil' });
      } else if (k === 'RATE_LIMITED') {
        setBanner({ varian: 'peringatan', teks: pesanTerlaluBanyak(detikTunggu(err)) });
      } else {
        setBanner({ varian: 'galat', teks: err instanceof ApiError ? err.message : 'Kode verifikasi belum bisa diperiksa. Coba lagi.' });
      }
    }
  }

  async function kirimUlang() {
    if (!email || mengirim || cooldown > 0) return;
    // BE diam-diam tidak mengirim kode bila sudah 3 dalam 1 jam; FE menghitung sendiri dan tidak memanggil BE (tanpa kode RESEND_LIMIT_REACHED).
    if (batasKirimTercapai('daftar', email)) {
      setBatas(true);
      return;
    }
    setMengirim(true);
    setGalatKode(null);
    setBanner(null);
    setJaringan(false);
    try {
      await resendVerification(email);
      catatKirim('daftar', email);
      setKode('');
      setTerkirimUlang(true);
      setCooldown(JEDA_KIRIM_ULANG_DETIK);
      setBatas(batasKirimTercapai('daftar', email));
    } catch (err) {
      const k = kodeGalatAuth(err);
      if (k === 'RATE_LIMITED') setBanner({ varian: 'peringatan', teks: pesanTerlaluBanyak(detikTunggu(err)) });
      else if (k === 'JARINGAN') setBanner({ varian: 'galat', teks: PESAN_JARINGAN });
      else setBanner({ varian: 'galat', teks: 'Gagal mengirim ulang kode. Coba lagi.' });
    } finally {
      setMengirim(false);
    }
  }

  if (!email && !hasil) return null;

  // Komunitas belum disetujui: layar status Auth 1.0 / Daftar komunitas (73432 Menunggu persetujuan, 73472 Ditolak).
  if (hasil && hasil.jenis !== 'berhasil') return <StatusKomunitas1 jenis={hasil.jenis} komunitas={hasil.komunitas} />;

  if (hasil) {
    return (
      <LayarAuth1>
        <HeroAuth1
          tinggi
          judul="Daftar akun"
          subjudul={nama ? `Selamat datang, ${nama}.` : 'Selamat datang.'}
        />
        <KartuAuth1 className="gap-4">
          <LingkaranBerhasil1 />
          <h2 className="text-center text-[22px] font-bold leading-tight text-tinta-900">Email Anda sudah terverifikasi</h2>
          <p className="text-center text-base text-tinta-700">Silakan masuk dengan email dan kata sandi yang baru Anda buat.</p>
          <TombolAuth1 type="button" onClick={() => router.push('/login')}>
            Masuk
          </TombolAuth1>
        </KartuAuth1>
      </LayarAuth1>
    );
  }

  const bantuanBawah = memeriksa
    ? 'Mohon tunggu sebentar.'
    : galatKode
      ? 'Salah ketik? Ketik lagi dari awal, atau minta kode baru.'
      : batas
        ? `Kode terakhir masih berlaku sampai ${OTP_TTL_MENIT} menit sejak dikirim.`
        : terkirimUlang
          ? 'Cek juga folder spam. Kode lama tidak bisa dipakai lagi.'
          : 'Belum menerima kode? Cek folder spam, atau tunggu sebentar.';
  const labelKirim = mengirim
    ? 'Mengirim ulang kode...'
    : batas
      ? 'Kirim ulang kode (belum bisa)'
      : cooldown > 0
        ? `Kirim ulang kode (${cooldown} detik)`
        : 'Kirim ulang kode';
  const bannerTampil: { varian: VarianBannerAuth; teks: string } | null =
    banner ??
    (batas && !memeriksa ? { varian: 'peringatan', teks: 'Anda sudah meminta 3 kode dalam 1 jam. Kode baru belum bisa dikirim, coba lagi nanti atau pakai kode terakhir.' } : null) ??
    null;
  const bannerAkhir = terkirimUlang && !banner ? { varian: 'sukses' as const, teks: `Kode baru sudah dikirim ke ${samarkanEmail(email as string)}.` } : bannerTampil;

  return (
    <LayarAuth1>
      <HeroAuth1 judul="Periksa email Anda" subjudul="Satu langkah lagi untuk akun Anda." />
      <KartuAuth1>
        <form
          method="post"
          action="/register/verify"
          onSubmit={(e) => {
            e.preventDefault();
            void verifikasi();
          }}
          noValidate
          className="flex flex-col gap-4"
        >
          {bannerAkhir ? <Banner1 varian={bannerAkhir.varian}>{bannerAkhir.teks}</Banner1> : null}
          <p className="text-base text-tinta-900">
            Kami mengirim kode 6 angka ke {samarkanEmail(email as string)}. Kode berlaku {OTP_TTL_MENIT} menit.
          </p>
          <KotakOtp1
            id="kode"
            nilai={kode}
            onUbah={ubahKode}
            galat={galatKode}
            bantuan={galatKode ? undefined : 'Ketik atau tempel 6 angka dari email yang kami kirim.'}
            nonaktif={memeriksa}
            autoFocus
          />
          {jaringan ? <p className="text-sm text-tinta-500">Data Anda masih tersimpan di layar ini.</p> : null}
          <p className="text-sm text-tinta-500">{bantuanBawah}</p>
          <TombolAuth1 type="submit" memuat={memeriksa} teksMemuat="Memeriksa kode...">
            {jaringan ? 'Coba lagi' : 'Verifikasi'}
          </TombolAuth1>
          <TombolTautan1 nonaktif={batas || cooldown > 0 || mengirim} onClick={() => void kirimUlang()}>
            {labelKirim}
          </TombolTautan1>
          <div className="flex flex-col gap-0.5 border-t border-pasir-200 pt-2">
            <TautanTeks1 href="/register">Ubah email</TautanTeks1>
            <TautanTeks1
              href="/login"
              onClick={() => {
                clearPendingEmail(REGISTER_EMAIL_STORAGE_KEY);
                clearPendingEmail(REGISTER_NAME_STORAGE_KEY);
              }}
            >
              Kembali ke halaman masuk
            </TautanTeks1>
          </div>
        </form>
      </KartuAuth1>
    </LayarAuth1>
  );
}
