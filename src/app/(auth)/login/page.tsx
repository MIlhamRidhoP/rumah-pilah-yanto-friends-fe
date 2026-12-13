'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import type { AuthUser, MfaChallenge } from '@green-community/types';
import { ApiError, apiFetch, SERVER_ERROR_MESSAGE } from '@/lib/api-client';
import { mfaPathWithCallback, safeCallbackUrl } from '@/lib/callback-url';
import { MFA_TOKEN_STORAGE_KEY } from '@/lib/mfa-api';
import { SESSION_END_PARAM, sessionEndMessageFromSearch } from '@/lib/session-retry';
import { clearPendingEmail, LOGIN_EMAIL_STORAGE_KEY, LOGIN_NOTICE_STORAGE_KEY, readPendingEmail } from '@/lib/pending-email';
import {
  Banner1,
  HeroAuth1,
  KartuAuth1,
  KolomSandi1,
  KolomTeks1,
  LayarAuth1,
  TautanTeks1,
  TombolAuth1,
  TombolOutlineAuth1,
  type VarianBannerAuth
} from '@/components/auth-1/auth-1';
import { DidukungOleh1, PerkenalanPeran1 } from '@/components/auth-1/perkenalan-1';

// A04: BE hanya menerima email (LoginDto @IsEmail). Login dengan nomor HP belum didukung; itu keputusan tim, bukan perbaikan ini.
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface LoginResponseData {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

const loginSchema = Yup.object({
  email: Yup.string().trim().required('Email wajib diisi.').matches(emailPattern, 'Masukkan alamat email yang valid.'),
  password: Yup.string().required('Kata sandi wajib diisi.').min(6, 'Kata sandi minimal 6 karakter.')
});

// Teks frame Auth 1.0 / Masuk. Pemetaan dari pesan BE yang ada di auth.service.ts (BE tidak memberi kode galat untuk login).
const PESAN_SANDI_SALAH = 'Email atau kata sandi belum cocok. Periksa lagi, atau pilih "Lupa kata sandi?"';
const PESAN_SUSPEND = 'Akun Anda sedang ditangguhkan admin sehingga belum bisa dipakai. Hubungi admin komunitas atau admin RumahPilah.';
const PESAN_JARINGAN = 'Tidak bisa terhubung. Periksa koneksi Anda lalu coba lagi.';
const PESAN_TERLALU_BANYAK = 'Terlalu banyak percobaan masuk.';
const PESAN_SESI_BERAKHIR = 'Sesi Anda berakhir. Silakan masuk lagi.';

interface GalatMasuk {
  jenis: 'sandi' | 'banner' | 'jaringan' | 'tunggu';
  varian?: VarianBannerAuth;
  teks: string;
  ajukanUlang?: boolean;
  detik?: number;
}

function petakanGalat(err: unknown): GalatMasuk {
  if (!(err instanceof ApiError)) return { jenis: 'banner', varian: 'galat', teks: SERVER_ERROR_MESSAGE };
  // A10: status 0 = tidak ada jawaban dari server.
  if (err.status === 0) return { jenis: 'jaringan', teks: PESAN_JARINGAN };
  if (err.status === 429) {
    // RGA02: BE menjawab "Terlalu banyak percobaan. Coba lagi dalam N detik."
    const detik = Number(/dalam (\d+) detik/.exec(err.message)?.[1]);
    return Number.isFinite(detik) && detik > 0 ? { jenis: 'tunggu', varian: 'peringatan', teks: PESAN_TERLALU_BANYAK, detik } : { jenis: 'banner', varian: 'peringatan', teks: err.message };
  }
  const pesan = err.message;
  if (pesan === 'Email atau kata sandi salah') return { jenis: 'sandi', teks: PESAN_SANDI_SALAH };
  if (pesan.startsWith('Akun Anda sedang disuspend')) return { jenis: 'banner', varian: 'galat', teks: PESAN_SUSPEND };
  // Teks BE dipakai apa adanya (memuat nama komunitas dan alasan penolakan).
  if (/^pendaftaran komunitas anda ditolak/i.test(pesan)) return { jenis: 'banner', varian: 'galat', teks: pesan, ajukanUlang: true };
  if (/menunggu verifikasi admin/i.test(pesan)) return { jenis: 'banner', varian: 'info', teks: pesan };
  return { jenis: 'banner', varian: 'galat', teks: pesan };
}

export default function LoginPage() {
  const router = useRouter();
  const [galat, setGalat] = useState<GalatMasuk | null>(null);
  const [sisaDetik, setSisaDetik] = useState(0);
  // UI06: pesan bila sesi sebelumnya diakhiri paksa (`?sesi=` diisi src/lib/session-end.ts); dibaca setelah hidrasi, tanpa Suspense.
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  useEffect(() => {
    const search = window.location.search;
    const alasan = new URLSearchParams(search).get(SESSION_END_PARAM);
    // Frame "Sesi berakhir": kedaluwarsa dan berakhir memakai teks frame; "dicabut" tetap menjelaskan sebabnya (perubahan akun/sandi).
    setSessionNotice(alasan === 'kedaluwarsa' || alasan === 'berakhir' ? PESAN_SESI_BERAKHIR : sessionEndMessageFromSearch(search));
  }, []);
  // A30: Formik mengembalikan isSubmitting ke false begitu onSubmit selesai, jadi status memuat dipertahankan sampai pindah halaman.
  const [navigating, setNavigating] = useState(false);

  const formik = useFormik({
    initialValues: { email: '', password: '' },
    validationSchema: loginSchema,
    onSubmit: async (values, { setSubmitting }) => {
      setGalat(null);
      try {
        // Call the backend directly first: it may answer with a session or an MFA
        // challenge, and it surfaces the real error message (signIn() masks it).
        const data = await apiFetch<LoginResponseData | MfaChallenge>('/auth/login', {
          method: 'POST',
          body: { ...values, email: values.email.trim() },
          token: null
        });

        if ('mfa' in data) {
          sessionStorage.setItem(MFA_TOKEN_STORAGE_KEY, data.mfaToken);
          setNavigating(true);
          router.push(mfaPathWithCallback(data.mfa === 'ENROLL_REQUIRED' ? '/login/mfa/enroll' : '/login/mfa', window.location.search));
          return;
        }

        const result = await signIn('credentials', {
          preAuthAccessToken: data.accessToken,
          preAuthRefreshToken: data.refreshToken,
          redirect: false
        });
        setSubmitting(false);
        if (result?.error) {
          setGalat({ jenis: 'banner', varian: 'galat', teks: 'Gagal masuk, silakan coba lagi' });
          return;
        }
        setNavigating(true);
        // Sandi sementara: middleware mengalihkan /app dan /admin ke /ganti-sandi bila sesi menandai mustChangePassword.
        router.push(safeCallbackUrl(window.location.search));
        router.refresh();
      } catch (err) {
        setSubmitting(false);
        // A10: hanya jawaban server (ApiError, mis. 401) yang ditampilkan apa adanya; galat lain bukan "sandi salah".
        const dipetakan = petakanGalat(err);
        setGalat(dipetakan);
        setSisaDetik(dipetakan.detik ?? 0);
      }
    }
  });

  // Hitung mundur dari angka detik pada pesan 429; tombol aktif lagi dan pesan hilang saat habis.
  useEffect(() => {
    if (sisaDetik <= 0) return;
    const timer = setTimeout(() => {
      setSisaDetik((s) => {
        if (s <= 1) setGalat((g) => (g?.jenis === 'tunggu' ? null : g));
        return s - 1;
      });
    }, 1000);
    return () => clearTimeout(timer);
  }, [sisaDetik]);

  // UA28/UX20: setelah verifikasi email, pesan keberhasilan tetap terlihat di sini dan email terisi otomatis (dibaca sekali dari
  // sessionStorage, bukan URL, sesuai A21).
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const { setFieldValue } = formik;
  useEffect(() => {
    const notice = readPendingEmail(LOGIN_NOTICE_STORAGE_KEY);
    const email = readPendingEmail(LOGIN_EMAIL_STORAGE_KEY);
    clearPendingEmail(LOGIN_NOTICE_STORAGE_KEY);
    clearPendingEmail(LOGIN_EMAIL_STORAGE_KEY);
    if (notice) setSuccessNotice(notice);
    if (email) void setFieldValue('email', email, false);
  }, [setFieldValue]);

  const memuat = formik.isSubmitting || navigating;
  const galatEmail = formik.touched.email && formik.errors.email ? formik.errors.email : null;
  const galatSandi = formik.touched.password && formik.errors.password ? formik.errors.password : galat?.jenis === 'sandi' ? galat.teks : null;
  const banner: { varian: VarianBannerAuth; teks: string } | null =
    galat && galat.jenis !== 'sandi' && galat.jenis !== 'jaringan'
      ? { varian: galat.varian ?? 'galat', teks: galat.teks }
      : galat?.jenis === 'jaringan'
        ? { varian: 'galat', teks: galat.teks }
        : sessionNotice
          ? { varian: 'peringatan', teks: sessionNotice }
          : successNotice
            ? { varian: 'sukses', teks: successNotice }
            : null;
  // Catatan frame 76468: hero tinggi hanya untuk keadaan awal; keadaan galat memakai hero rendah supaya tombol Masuk tetap terlihat.
  const heroTinggi = !banner && !galatEmail && !galatSandi;
  const menunggu = galat?.jenis === 'tunggu' && sisaDetik > 0;

  return (
    <LayarAuth1>
      <HeroAuth1 tinggi={heroTinggi} judul="Selamat datang kembali" subjudul="Masuk untuk lanjut mengelola sampah Anda." />
      <KartuAuth1>
        <form
          // method="post" tanpa action: bila form terkirim sebelum hidrasi, browser mengirim POST ke /login (badan permintaan), bukan GET yang menaruh email dan sandi di URL.
          method="post"
          onSubmit={(e) => {
            // Selalu preventDefault setelah hidrasi: login hanya lewat signIn, bukan POST native.
            e.preventDefault();
            if (!memuat) formik.handleSubmit(e);
          }}
          noValidate
          className="flex flex-col gap-4"
        >
          {banner ? <Banner1 varian={banner.varian}>{banner.teks}</Banner1> : null}
          <KolomTeks1
            id="email"
            name="email"
            label="Email"
            inputMode="email"
            autoComplete="username"
            placeholder="nama@contoh.id"
            bantuan={memuat ? 'Sedang memeriksa data Anda.' : 'Email akun Anda.'}
            galat={galatEmail}
            nonaktif={memuat}
            value={formik.values.email}
            onChange={(e) => {
              formik.handleChange(e);
              if (galat && galat.jenis !== 'tunggu') setGalat(null);
            }}
            onBlur={formik.handleBlur}
          />
          <KolomSandi1
            id="password"
            name="password"
            label="Kata sandi"
            autoComplete="current-password"
            placeholder="Masukkan kata sandi"
            bantuan={memuat ? 'Sedang memeriksa data Anda.' : 'Ketik kata sandi akun Anda.'}
            galat={galatSandi}
            nonaktif={memuat}
            value={formik.values.password}
            onChange={(e) => {
              formik.handleChange(e);
              if (galat && galat.jenis !== 'tunggu') setGalat(null);
            }}
            onBlur={formik.handleBlur}
          />
          <TautanTeks1 href="/forgot-password">Lupa kata sandi?</TautanTeks1>
          {galat?.jenis === 'jaringan' ? <p className="text-sm text-tinta-500">Data Anda masih tersimpan di layar ini.</p> : null}
          <TombolAuth1 type="submit" memuat={memuat} disabled={menunggu}>
            {menunggu ? `Coba lagi dalam ${sisaDetik} detik` : galat?.jenis === 'jaringan' ? 'Coba lagi' : 'Masuk'}
          </TombolAuth1>
          {memuat ? <p className="text-center text-sm text-tinta-500">Mohon tunggu, jangan tutup halaman ini.</p> : null}
          {galat?.ajukanUlang ? (
            <TombolOutlineAuth1 href="/daftar-komunitas/ajukan-ulang">Ajukan ulang pendaftaran</TombolOutlineAuth1>
          ) : (
            <TombolOutlineAuth1 href="/register">Daftar akun baru</TombolOutlineAuth1>
          )}
          <TautanTeks1 href="/pengetahuan">Lihat Pengetahuan tanpa masuk</TautanTeks1>
        </form>
        {/* Perkenalan peran dan Didukung oleh: frame "Auth 1.0 / Masuk / Normal · perkenalan peran" (10 Des). */}
        <div className="mt-2 flex flex-col gap-6">
          <PerkenalanPeran1 />
          <DidukungOleh1 />
        </div>
      </KartuAuth1>
    </LayarAuth1>
  );
}
