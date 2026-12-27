'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { RESET_TOKEN_STORAGE_KEY, requestPasswordReset, verifyOtp } from '@/lib/forgot-password-api';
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
  samarkanEmail,
  sisaJedaKirim
} from '@/lib/auth-kode';
import { clearPendingEmail, readPendingEmail, RESET_EMAIL_STORAGE_KEY, savePendingEmail } from '@/lib/pending-email';
import { Banner1, HeroAuth1, KartuAuth1, LayarAuth1, TautanTeks1, TombolAuth1, TombolTautan1, type VarianBannerAuth } from '@/components/auth-1/auth-1';
import { KotakOtp1 } from '@/components/auth-1/otp-auth-1';

const PESAN_KODE_SALAH = 'Kode salah atau sudah tidak berlaku. Periksa lagi, atau minta kode baru.';

/** Auth 1.0 / Lupa sandi OTP (section 70225): Normal 72622, Kode salah 72653, Gagal jaringan 75241. */
export function VerifyOtpForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  // A21: email dibaca dari sessionStorage, bukan URL. Tautan lama berformat ?email= tetap diterima sekali lalu dibuang dari URL.
  const [email, setEmail] = useState<string | null>(null);
  const [emailLoaded, setEmailLoaded] = useState(false);
  useEffect(() => {
    const fromUrl = searchParams.get('email');
    if (fromUrl) {
      savePendingEmail(RESET_EMAIL_STORAGE_KEY, fromUrl);
      router.replace('/forgot-password/verify');
    }
    const e = fromUrl ?? readPendingEmail(RESET_EMAIL_STORAGE_KEY);
    setEmail(e);
    if (e) {
      setCooldown(sisaJedaKirim('reset', e));
      setBatas(batasKirimTercapai('reset', e));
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

  useEffect(() => {
    if (emailLoaded && !email) router.replace('/forgot-password');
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
      setGalatKode('Masukkan 6 angka kode.');
      return;
    }
    setMemeriksa(true);
    setGalatKode(null);
    setBanner(null);
    setJaringan(false);
    setTerkirimUlang(false);
    try {
      const { resetToken } = await verifyOtp(email, kode);
      sessionStorage.setItem(RESET_TOKEN_STORAGE_KEY, resetToken);
      router.push('/forgot-password/reset');
    } catch (err) {
      setMemeriksa(false);
      const k = kodeGalatAuth(err);
      if (k === 'JARINGAN') {
        setJaringan(true);
        setBanner({ varian: 'galat', teks: PESAN_JARINGAN });
      } else if (k === 'OTP_INVALID') setGalatKode(PESAN_KODE_SALAH);
      else if (k === 'RATE_LIMITED') setBanner({ varian: 'peringatan', teks: pesanTerlaluBanyak(detikTunggu(err)) });
      else setBanner({ varian: 'galat', teks: err instanceof ApiError ? err.message : 'Kode belum bisa diperiksa. Coba lagi.' });
    }
  }

  async function kirimUlang() {
    if (!email || mengirim || cooldown > 0) return;
    if (batasKirimTercapai('reset', email)) {
      setBatas(true);
      return;
    }
    setMengirim(true);
    setGalatKode(null);
    setBanner(null);
    setJaringan(false);
    try {
      await requestPasswordReset(email);
      catatKirim('reset', email);
      setKode('');
      setTerkirimUlang(true);
      setCooldown(JEDA_KIRIM_ULANG_DETIK);
      setBatas(batasKirimTercapai('reset', email));
    } catch (err) {
      const k = kodeGalatAuth(err);
      if (k === 'RATE_LIMITED') setBanner({ varian: 'peringatan', teks: pesanTerlaluBanyak(detikTunggu(err)) });
      else if (k === 'JARINGAN') setBanner({ varian: 'galat', teks: PESAN_JARINGAN });
      else setBanner({ varian: 'galat', teks: 'Gagal mengirim ulang kode. Coba lagi.' });
    } finally {
      setMengirim(false);
    }
  }

  if (!email) return null;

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
  const bannerAkhir: { varian: VarianBannerAuth; teks: string } | null =
    banner ??
    (terkirimUlang ? { varian: 'sukses', teks: `Kode baru sudah dikirim ke ${samarkanEmail(email)}.` } : null) ??
    (batas ? { varian: 'peringatan', teks: 'Anda sudah meminta 3 kode dalam 1 jam. Kode baru belum bisa dikirim, coba lagi nanti atau pakai kode terakhir.' } : null);

  return (
    <LayarAuth1>
      <HeroAuth1 judul="Masukkan kode" subjudul="Kode untuk membuat kata sandi baru." />
      <KartuAuth1>
        <form
          method="post"
          action="/forgot-password/verify"
          onSubmit={(e) => {
            e.preventDefault();
            void verifikasi();
          }}
          noValidate
          className="flex flex-col gap-4"
        >
          {bannerAkhir ? <Banner1 varian={bannerAkhir.varian}>{bannerAkhir.teks}</Banner1> : null}
          <p className="text-base text-tinta-900">
            Jika email ini terdaftar, kami sudah mengirim kode 6 angka ke {samarkanEmail(email)}. Kode berlaku {OTP_TTL_MENIT} menit.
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
          <p className="text-sm text-tinta-500">Tidak bisa membuka email itu? Minta Pengurus komunitas Anda mengatur ulang sandi. Pengurus menghubungi Admin.</p>
          <div className="flex flex-col gap-0.5 border-t border-pasir-200 pt-2">
            <TautanTeks1 href="/forgot-password">Ubah email</TautanTeks1>
            <TautanTeks1 href="/login" onClick={() => clearPendingEmail(RESET_EMAIL_STORAGE_KEY)}>
              Kembali ke halaman masuk
            </TautanTeks1>
          </div>
        </form>
      </KartuAuth1>
    </LayarAuth1>
  );
}
