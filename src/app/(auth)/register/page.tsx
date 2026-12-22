'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import { ApiError } from '@/lib/api-client';
import { masalahSandiBaru } from '@/lib/sandi';
import { namaMemuatKarakterTakTampak, namaMemuatTandaKurung, PESAN_NAMA_TAK_TAMPAK, PESAN_NAMA_TANDA_KURUNG } from '@/lib/nama';
import { catatKirim, detikTunggu, kodeGalatAuth, PESAN_JARINGAN, pesanTerlaluBanyak, REGISTER_NAME_STORAGE_KEY } from '@/lib/auth-kode';
import { clearPendingEmail, LOGIN_EMAIL_STORAGE_KEY, readPendingEmail, REGISTER_EMAIL_STORAGE_KEY, savePendingEmail } from '@/lib/pending-email';
import { registerUser } from '@/lib/register-api';
import {
  Banner1,
  HeroAuth1,
  KartuAuth1,
  KekuatanSandi1,
  KolomSandi1,
  KolomTeks1,
  LayarAuth1,
  TautanTeks1,
  TombolAuth1,
  TombolOutlineAuth1,
  hitungKekuatanSandi
} from '@/components/auth-1/auth-1';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const PESAN_EMAIL_TERDAFTAR = 'Email ini sudah terdaftar. Silakan masuk, atau pakai email lain.';
const PESAN_NOMOR_TERDAFTAR = 'Nomor ini sudah dipakai akun lain. Pakai nomor lain atau kosongkan.';
const PESAN_NOMOR_SALAH = 'Nomor telepon belum benar. Awali dengan 0 atau +62.';

const skema = Yup.object({
  name: Yup.string()
    .trim()
    .required('Nama wajib diisi.')
    .test('tanda-kurung', PESAN_NAMA_TANDA_KURUNG, (v) => !namaMemuatTandaKurung(v ?? ''))
    .test('tak-tampak', PESAN_NAMA_TAK_TAMPAK, (v) => !namaMemuatKarakterTakTampak(v ?? '')),
  email: Yup.string().trim().required('Email wajib diisi.').matches(emailPattern, 'Format email belum benar. Contoh: nama@contoh.id'),
  phone: Yup.string().test('telepon', PESAN_NOMOR_SALAH, (v) => {
    const s = (v ?? '').replace(/[\s-]/g, '');
    return s === '' || /^(\+62|62|0)\d{8,14}$/.test(s);
  }),
  password: Yup.string()
    .required('Kata sandi wajib diisi.')
    // Aturan sama dengan BE (lib/sandi.ts): panjang efektif, sandi umum, berulang, berurutan, papan ketik.
    .test('sandi-baru', function (v) {
      const masalah = masalahSandiBaru(v ?? '');
      return masalah ? this.createError({ message: masalah }) : true;
    }),
  confirmPassword: Yup.string()
    .required('Ulangi kata sandi wajib diisi.')
    .test('sama', 'Kata sandi tidak sama dengan yang di atas.', function (v) {
      return v === this.parent.password;
    })
});

interface GalatServer {
  email?: string;
  phone?: string;
  /** Galat yang tidak punya kolom: ditampilkan sebagai banner. */
  banner?: { varian: 'galat' | 'peringatan'; teks: string; jaringan?: boolean };
}

/**
 * Auth 1.0 / Daftar akun (section 70225): Normal 71405, Galat kolom kosong 74731, Gagal jaringan 74639, Terisi 74569, Memuat 71941,
 * Galat kata sandi tidak cocok 71873, nomor sudah terdaftar 71805, email sudah terdaftar 71696. Layar Berhasil 72469 dan Menunggu
 * persetujuan 72494 ada di /register/verify (sesudah kode benar). Galat email/nomor terdaftar tampil di kolomnya, bukan toast.
 */
export default function RegisterPage() {
  const router = useRouter();
  const [galatServer, setGalatServer] = useState<GalatServer>({});
  const [memuat, setMemuat] = useState(false);

  const formik = useFormik({
    initialValues: { name: '', email: '', phone: '', password: '', confirmPassword: '' },
    validationSchema: skema,
    onSubmit: async (values) => {
      setGalatServer({});
      setMemuat(true);
      const email = values.email.trim();
      try {
        await registerUser({ name: values.name.trim(), email, phone: values.phone.trim() || undefined, password: values.password });
        savePendingEmail(REGISTER_EMAIL_STORAGE_KEY, email);
        savePendingEmail(REGISTER_NAME_STORAGE_KEY, values.name.trim());
        catatKirim('daftar', email);
        router.push('/register/verify');
        // Tetap "memuat" sampai halaman berpindah.
      } catch (err) {
        setMemuat(false);
        const kode = kodeGalatAuth(err);
        if (kode === 'EMAIL_TAKEN') setGalatServer({ email: PESAN_EMAIL_TERDAFTAR });
        else if (kode === 'PHONE_TAKEN') setGalatServer({ phone: PESAN_NOMOR_TERDAFTAR });
        else if (kode === 'JARINGAN') setGalatServer({ banner: { varian: 'galat', teks: PESAN_JARINGAN, jaringan: true } });
        else if (kode === 'RATE_LIMITED') setGalatServer({ banner: { varian: 'peringatan', teks: pesanTerlaluBanyak(detikTunggu(err)) } });
        else if (err instanceof ApiError && err.status === 400 && /telepon/i.test(err.message)) setGalatServer({ phone: PESAN_NOMOR_SALAH });
        else setGalatServer({ banner: { varian: 'galat', teks: err instanceof ApiError ? err.message : 'Gagal mendaftar, silakan coba lagi.' } });
      }
    }
  });

  const { values, touched, errors, setFieldValue } = formik;
  useEffect(() => {
    const namaTersimpan = readPendingEmail(REGISTER_NAME_STORAGE_KEY);
    const emailTersimpan = readPendingEmail(REGISTER_EMAIL_STORAGE_KEY);
    if (namaTersimpan) void setFieldValue('name', namaTersimpan, false);
    if (emailTersimpan) void setFieldValue('email', emailTersimpan, false);
  }, [setFieldValue]);
  const tampil = (k: keyof typeof values) => (touched[k] ? (errors[k] as string | undefined) : undefined);
  const galatEmail = tampil('email') ?? galatServer.email ?? null;
  const galatTelepon = tampil('phone') ?? galatServer.phone ?? null;
  const galatNama = tampil('name') ?? null;
  const galatSandi = tampil('password') ?? null;
  const galatUlang = tampil('confirmPassword') ?? null;
  const banner = galatServer.banner;
  const jaringan = !!banner?.jaringan;

  function ubah(e: React.ChangeEvent<HTMLInputElement>) {
    formik.handleChange(e);
    if (galatServer.banner?.jaringan !== true && Object.keys(galatServer).length > 0) setGalatServer({});
  }

  function bersihkanDrafDaftar() {
    clearPendingEmail(REGISTER_EMAIL_STORAGE_KEY);
    clearPendingEmail(REGISTER_NAME_STORAGE_KEY);
  }

  function keLoginDenganEmail() {
    savePendingEmail(LOGIN_EMAIL_STORAGE_KEY, values.email.trim());
    bersihkanDrafDaftar();
  }

  const namaValid = touched.name && !errors.name && values.name.trim().length > 0;
  const emailValid = touched.email && !errors.email && !galatServer.email && values.email.length > 0;

  return (
    <LayarAuth1>
      <HeroAuth1 judul="Buat akun baru" subjudul="Isi data Anda untuk mulai memilah sampah." />
      <KartuAuth1>
        <form method="post" action="/register" onSubmit={(e) => (memuat ? e.preventDefault() : formik.handleSubmit(e))} noValidate className="flex flex-1 flex-col gap-4">
          {banner ? <Banner1 varian={banner.varian}>{banner.teks}</Banner1> : null}
          <KolomTeks1
            id="name"
            name="name"
            label="Nama lengkap"
            autoComplete="name"
            placeholder="Ketik nama lengkap Anda"
            bantuan="Nama yang tampil di aplikasi."
            galat={galatNama}
            valid={namaValid}
            nonaktif={memuat}
            value={values.name}
            onChange={ubah}
            onBlur={formik.handleBlur}
          />
          <KolomTeks1
            id="email"
            name="email"
            label="Email"
            inputMode="email"
            autoComplete="email"
            placeholder="nama@contoh.id"
            bantuan="Kode verifikasi dikirim ke email ini."
            galat={galatEmail}
            valid={emailValid}
            nonaktif={memuat}
            value={values.email}
            onChange={ubah}
            onBlur={formik.handleBlur}
          />
          <KolomTeks1
            id="phone"
            name="phone"
            label="Nomor telepon"
            opsional
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="0812xxxxxxxx"
            bantuan="Awali dengan 0 atau +62."
            galat={galatTelepon}
            nonaktif={memuat}
            value={values.phone}
            onChange={ubah}
            onBlur={formik.handleBlur}
          />
          <KolomSandi1
            id="password"
            name="password"
            label="Kata sandi"
            autoComplete="new-password"
            placeholder="Buat kata sandi"
            bantuan="Minimal 8 karakter."
            galat={galatSandi}
            nonaktif={memuat}
            value={values.password}
            onChange={ubah}
            onBlur={formik.handleBlur}
          />
          {values.password.length > 0 ? <KekuatanSandi1 tingkat={hitungKekuatanSandi(values.password)} /> : null}
          <KolomSandi1
            id="confirmPassword"
            name="confirmPassword"
            label="Ulangi kata sandi"
            autoComplete="new-password"
            placeholder="Ketik ulang kata sandi"
            bantuan="Ketik lagi kata sandi yang sama."
            galat={galatUlang}
            nonaktif={memuat}
            value={values.confirmPassword}
            onChange={ubah}
            onBlur={formik.handleBlur}
          />
          {jaringan ? <p className="text-sm text-tinta-500">Data Anda masih tersimpan di layar ini.</p> : null}
          <div className="mt-2 flex flex-col gap-1">
            <TombolAuth1 type="submit" memuat={memuat}>
              {jaringan ? 'Coba lagi' : 'Daftar'}
            </TombolAuth1>
            {memuat ? (
              <p role="status" className="min-h-11 py-3 text-center text-base text-tinta-700">
                Mohon tunggu, jangan tutup halaman ini.
              </p>
            ) : galatServer.email ? (
              <TombolOutlineAuth1 href="/login" onClick={keLoginDenganEmail}>
                Masuk dengan email ini
              </TombolOutlineAuth1>
            ) : (
              <TautanTeks1 href="/login" onClick={bersihkanDrafDaftar}>
                Sudah punya akun? Masuk
              </TautanTeks1>
            )}
          </div>
          {/* Jalan masuk ke Daftar komunitas sesuai frame 249343 "Daftar akun / Normal · jalan masuk Daftar komunitas", di bawah tautan Masuk. */}
          <div className="rounded-r1-18 border border-krem-200 bg-krem-50 p-4 text-sm text-tinta-700">
            <p className="font-bold text-tinta-900">Mengelola bank sampah atau TPS?</p>
            <p className="mt-1">Daftarkan komunitas Anda sekaligus akun Pengurusnya. Komunitas aktif setelah disetujui Admin.</p>
            <Link href="/daftar-komunitas" className="mt-1 inline-flex min-h-11 items-center text-base font-semibold text-hutan-700 underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
              Daftarkan komunitas
            </Link>
          </div>
        </form>
      </KartuAuth1>
    </LayarAuth1>
  );
}
