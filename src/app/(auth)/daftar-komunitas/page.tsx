'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import { toast } from 'sonner';
import { ApiError, apiFetch } from '@/lib/api-client';
import { periksaIsiFoto } from '@/lib/foto';
import { masalahSandiBaru } from '@/lib/sandi';
import { namaMemuatKarakterTakTampak, namaMemuatTandaKurung, PESAN_NAMA_TAK_TAMPAK, PESAN_NAMA_TANDA_KURUNG } from '@/lib/nama';
import { detikTunggu, kodeGalatAuth, PESAN_JARINGAN, pesanTerlaluBanyak } from '@/lib/auth-kode';
import { WASTE_FACILITY_LABEL } from '@/lib/labels';
import { SELECTABLE_WASTE_FACILITY_TYPES } from '@/lib/waste-types';
import { REGISTER_EMAIL_STORAGE_KEY, savePendingEmail } from '@/lib/pending-email';
import { Chip1 } from '@/components/pwa-1';
import {
  Banner1,
  HeroAuth1,
  IndikatorLangkah1,
  KartuAuth1,
  KekuatanSandi1,
  KolomArea1,
  KolomSandi1,
  KolomTeks1,
  LayarAuth1,
  TautanTeks1,
  TombolAuth1,
  TombolOutlineAksi1,
  hitungKekuatanSandi,
  type VarianBannerAuth
} from '@/components/auth-1/auth-1';

/**
 * Auth 1.0 / Daftar komunitas (section 70226): Form 72825, Galat 72905, Form langkah 2 73273, Form langkah 3 73349,
 * Gagal jaringan 75347, Memuat 73389. Layar status (Menunggu persetujuan, Ditolak) ada di StatusKomunitas1 (dibuka dari verifikasi email
 * dan masuk); Ajukan ulang di /daftar-komunitas/ajukan-ulang.
 */

/** A27: tipe yang diterima POST /komunitas/register/:id/upload-photo; batas 10 MB (MAX_UPLOAD_BYTES BE). */
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const PHOTO_MAX_BYTES = 10 * 1024 * 1024;

const STEP_FIELDS: Record<number, string[]> = {
  0: ['komunitasName', 'kecamatan', 'kelurahan', 'address', 'description', 'facilities'],
  1: ['contactName', 'contactPhone', 'email', 'password', 'confirmPassword']
};

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PESAN_EMAIL_TERDAFTAR = 'Email ini sudah terdaftar. Silakan masuk, atau pakai email lain.';
const PESAN_NOMOR_TERDAFTAR = 'Nomor ini sudah dipakai akun lain. Pakai nomor lain.';
const PESAN_NOMOR_SALAH = 'Nomor telepon belum benar. Awali dengan 0 atau +62.';

const registerSchema = Yup.object({
  komunitasName: Yup.string()
    .trim()
    .required('Nama komunitas wajib diisi')
    .test('tanda-kurung', PESAN_NAMA_TANDA_KURUNG, (v) => !namaMemuatTandaKurung(v ?? ''))
    .test('tak-tampak', PESAN_NAMA_TAK_TAMPAK, (v) => !namaMemuatKarakterTakTampak(v ?? '')),
  kecamatan: Yup.string().trim().required('Kecamatan wajib diisi'),
  kelurahan: Yup.string().trim().required('Kelurahan wajib diisi'),
  address: Yup.string().trim().required('Alamat wajib diisi'),
  description: Yup.string().max(500, 'Maksimal 500 karakter'),
  facilities: Yup.array().of(Yup.string().required()).min(1, 'Pilih minimal 1 fasilitas'),
  contactName: Yup.string()
    .trim()
    .required('Nama penanggung jawab wajib diisi')
    .test('tanda-kurung', PESAN_NAMA_TANDA_KURUNG, (v) => !namaMemuatTandaKurung(v ?? ''))
    .test('tak-tampak', PESAN_NAMA_TAK_TAMPAK, (v) => !namaMemuatKarakterTakTampak(v ?? '')),
  contactPhone: Yup.string()
    .trim()
    .required('Nomor telepon wajib diisi')
    .test('telepon', PESAN_NOMOR_SALAH, (v) => /^(\+62|62|0)\d{8,14}$/.test((v ?? '').replace(/[\s-]/g, ''))),
  email: Yup.string().trim().required('Email wajib diisi').matches(emailPattern, 'Format email belum benar. Contoh: nama@contoh.id'),
  password: Yup.string()
    // Aturan sama dengan BE (lib/sandi.ts): panjang efektif, sandi umum, berulang, berurutan, papan ketik.
    .test('sandi-baru', function (v) {
      const masalah = masalahSandiBaru(v ?? '');
      return masalah ? this.createError({ message: masalah }) : true;
    })
    .required('Kata sandi wajib diisi'),
  confirmPassword: Yup.string()
    .oneOf([Yup.ref('password')], 'Kata sandi tidak sama dengan yang di atas.')
    .required('Ulangi kata sandi wajib diisi')
});

interface RegisterPayload {
  komunitasName: string;
  kecamatan: string;
  kelurahan: string;
  address: string;
  description: string;
  contactName: string;
  contactPhone: string;
  email: string;
  password: string;
  facilities: string[];
}

/**
 * A08: langkah tempat galat pendaftaran dari server bisa diperbaiki. Email/telepon/kata sandi di langkah 2 (Penanggung Jawab),
 * data komunitas dan fasilitas di langkah 1; selain itu tetap di Review.
 */
function stepForRegisterError(message: string): { step: number; field?: 'email' | 'contactPhone' } | null {
  const m = message.toLowerCase();
  if (m.includes('email')) return { step: 1, field: 'email' };
  if (m.includes('telepon') || m.includes('phone')) return { step: 1, field: 'contactPhone' };
  if (m.includes('kata sandi') || m.includes('password')) return { step: 1 };
  if (m.includes('fasilitas') || m.includes('facilities') || m.includes('kecamatan') || m.includes('kelurahan') || m.includes('alamat')) return { step: 0 };
  return null;
}

const SUBJUDUL = ['Diperiksa admin dulu sebelum aktif.', 'Siapa yang menjadi Pengurus komunitas?', 'Langkah terakhir sebelum dikirim.'];

export default function DaftarKomunitasPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  // A08: foto dipilih di Review tetapi baru diunggah SETELAH pendaftaran berhasil, memakai photoUploadToken (A07) dari respons.
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [galatFoto, setGalatFoto] = useState<string | null>(null);
  const [percobaanLanjut, setPercobaanLanjut] = useState(false);
  const [banner, setBanner] = useState<{ varian: VarianBannerAuth; teks: string; jaringan?: boolean } | null>(null);
  const [galatServer, setGalatServer] = useState<{ email?: string; contactPhone?: string }>({});
  const [memuat, setMemuat] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  // Kunci sinkron: state baru berubah setelah render berikutnya, jadi klik ganda cepat bisa mengirim dua pendaftaran.
  const submittingRef = useRef(false);

  const formik = useFormik({
    initialValues: {
      komunitasName: '',
      kecamatan: '',
      kelurahan: '',
      address: '',
      description: '',
      facilities: [] as string[],
      contactName: '',
      contactPhone: '',
      email: '',
      password: '',
      confirmPassword: ''
    },
    validationSchema: registerSchema,
    onSubmit: async (values) => {
      // Enter di langkah 1-2 tidak boleh langsung mendaftar tanpa Review.
      if (step !== 2) {
        await goNext();
        return;
      }
      if (submittingRef.current) return;
      submittingRef.current = true;
      setMemuat(true);
      setBanner(null);
      try {
        let created: { id: string; photoUploadToken: string };
        try {
          // A08: akun + komunitas dibuat HANYA saat "Kirim pendaftaran" di langkah Periksa dan kirim.
          created = await apiFetch<{ id: string; photoUploadToken: string }>('/komunitas/register', {
            method: 'POST',
            token: null,
            body: {
              komunitasName: values.komunitasName.trim(),
              kecamatan: values.kecamatan.trim(),
              kelurahan: values.kelurahan.trim(),
              address: values.address.trim(),
              description: values.description,
              contactName: values.contactName.trim(),
              contactPhone: values.contactPhone.trim(),
              email: values.email.trim(),
              password: values.password,
              facilities: values.facilities
            } satisfies RegisterPayload
          });
        } catch (err) {
          setMemuat(false);
          const kode = kodeGalatAuth(err);
          if (kode === 'JARINGAN') {
            setBanner({ varian: 'galat', teks: PESAN_JARINGAN, jaringan: true });
          } else if (kode === 'RATE_LIMITED') {
            setBanner({ varian: 'peringatan', teks: pesanTerlaluBanyak(detikTunggu(err)) });
          } else if (kode === 'EMAIL_TAKEN') {
            setGalatServer({ email: PESAN_EMAIL_TERDAFTAR });
            setStep(1);
          } else if (kode === 'PHONE_TAKEN') {
            setGalatServer({ contactPhone: PESAN_NOMOR_TERDAFTAR });
            setStep(1);
          } else {
            const message = err instanceof ApiError ? err.message : 'Gagal mendaftarkan komunitas';
            const target = stepForRegisterError(message);
            if (target) {
              setStep(target.step);
              if (target.field) setGalatServer(target.field === 'email' ? { email: message } : { contactPhone: message });
            }
            setBanner({ varian: 'galat', teks: message });
          }
          return;
        }

        if (photoFile) {
          try {
            const formData = new FormData();
            formData.append('file', photoFile);
            await apiFetch<{ url: string }>(`/komunitas/register/${created.id}/upload-photo`, {
              method: 'POST',
              body: formData,
              token: created.photoUploadToken
            });
          } catch (err) {
            // Pendaftaran sudah tersimpan; foto tidak wajib, jadi jangan menghalangi verifikasi.
            const detail = err instanceof ApiError ? ` (${err.message})` : '';
            toast.warning(`Pendaftaran tersimpan, tetapi foto gagal diunggah${detail}. Foto bisa ditambahkan nanti di Profil Komunitas.`);
          }
        }

        // Pengurus masih harus memasukkan kode OTP yang dikirim saat pendaftaran sebelum akun terverifikasi.
        savePendingEmail(REGISTER_EMAIL_STORAGE_KEY, values.email.trim());
        router.push('/register/verify');
        // Tetap "memuat" sampai halaman berpindah.
      } finally {
        submittingRef.current = false;
      }
    }
  });

  async function handlePhotoSelect(file: File) {
    // A27: sama dengan daftar yang diterima BE untuk foto pendaftaran (JPEG, PNG, WebP, maksimal 10 MB).
    if (!PHOTO_TYPES.includes(file.type)) {
      setGalatFoto('Format foto harus JPEG, PNG, atau WebP.');
      return;
    }
    if (file.size > PHOTO_MAX_BYTES) {
      setGalatFoto('Foto terlalu besar. Maksimal 10 MB.');
      return;
    }
    const isiSalah = await periksaIsiFoto(file);
    if (isiSalah) {
      setGalatFoto(isiSalah);
      return;
    }
    setGalatFoto(null);
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  }

  function toggleFacility(value: string) {
    const current = formik.values.facilities;
    void formik.setFieldValue('facilities', current.includes(value) ? current.filter((f) => f !== value) : [...current, value]);
    void formik.setFieldTouched('facilities', true, false);
  }

  async function goNext() {
    const fieldsToCheck = STEP_FIELDS[step] ?? [];
    const errors = await formik.validateForm();
    const hasError = fieldsToCheck.some((f) => Boolean(errors[f as keyof typeof errors]));
    fieldsToCheck.forEach((f) => formik.setFieldTouched(f, true, false));
    if (hasError) {
      setPercobaanLanjut(true);
      return;
    }
    setPercobaanLanjut(false);
    setBanner(null);
    setStep((s) => Math.min(s + 1, 2));
  }

  function goBack() {
    setBanner(null);
    setPercobaanLanjut(false);
    setStep((s) => Math.max(s - 1, 0));
  }

  const { values, touched, errors } = formik;
  const tampil = (k: keyof typeof values) => (touched[k] ? (errors[k] as string | undefined) : undefined);
  const ubah = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    formik.handleChange(e);
    if (galatServer.email || galatServer.contactPhone) setGalatServer({});
    if (banner && !banner.jaringan) setBanner(null);
  };

  const galatLangkah = (STEP_FIELDS[step] ?? []).filter((f) => tampil(f as keyof typeof values) || (f === 'email' && galatServer.email) || (f === 'contactPhone' && galatServer.contactPhone));
  const adaGalatKolom = percobaanLanjut && galatLangkah.length > 0;
  const jaringan = !!banner?.jaringan;
  const valid = (k: keyof typeof values) => touched[k] && !errors[k] && String(values[k]).trim().length > 0;

  let subjudul = SUBJUDUL[step];
  if (step === 0 && adaGalatKolom) subjudul = 'Periksa isian yang bertanda merah.';
  if (step === 2 && memuat) subjudul = SUBJUDUL[2];

  const bannerTampil: { varian: VarianBannerAuth; teks: string } | null = banner
    ? banner
    : adaGalatKolom
      ? { varian: 'galat', teks: `Pendaftaran belum bisa dilanjutkan. Ada ${galatLangkah.length} isian yang perlu dilengkapi.` }
      : step === 0
        ? { varian: 'info', teks: 'Pendaftaran akan diperiksa admin dulu. Anda bisa masuk setelah komunitas disetujui.' }
        : null;

  return (
    <LayarAuth1>
      <HeroAuth1 judul="Daftarkan komunitas" subjudul={subjudul} />
      <KartuAuth1>
        <form
          method="post"
          action="/daftar-komunitas"
          onSubmit={(e) => {
            if (memuat || step < 2) {
              e.preventDefault();
              if (!memuat && step < 2) void goNext();
              return;
            }
            formik.handleSubmit(e);
          }}
          noValidate
          className="flex flex-col gap-4"
        >
          <IndikatorLangkah1 langkah={step + 1} />
          {bannerTampil ? <Banner1 varian={bannerTampil.varian}>{bannerTampil.teks}</Banner1> : null}

          {step === 0 ? (
            <>
              <h2 className="text-lg font-bold text-tinta-900">Data komunitas</h2>
              <KolomTeks1
                id="komunitasName"
                name="komunitasName"
                label="Nama komunitas"
                placeholder="Ketik nama komunitas"
                bantuan="Nama yang akan dilihat anggota Anda."
                galat={tampil('komunitasName')}
                valid={valid('komunitasName')}
                value={values.komunitasName}
                onChange={ubah}
                onBlur={formik.handleBlur}
              />
              <KolomTeks1
                id="kecamatan"
                name="kecamatan"
                label="Kecamatan"
                placeholder="Ketik kecamatan"
                bantuan="Tulis nama kecamatan."
                galat={tampil('kecamatan')}
                valid={valid('kecamatan')}
                value={values.kecamatan}
                onChange={ubah}
                onBlur={formik.handleBlur}
              />
              <KolomTeks1
                id="kelurahan"
                name="kelurahan"
                label="Kelurahan"
                placeholder="Ketik kelurahan"
                bantuan="Tulis nama kelurahan."
                galat={tampil('kelurahan')}
                valid={valid('kelurahan')}
                value={values.kelurahan}
                onChange={ubah}
                onBlur={formik.handleBlur}
              />
              <KolomTeks1
                id="address"
                name="address"
                label="Alamat"
                placeholder="Nama jalan dan nomor"
                bantuan="Tempat warga menyetor sampah."
                galat={tampil('address')}
                valid={valid('address')}
                value={values.address}
                onChange={ubah}
                onBlur={formik.handleBlur}
              />
              <KolomArea1
                id="description"
                name="description"
                label="Deskripsi singkat"
                opsional
                maks={500}
                placeholder="Ceritakan kegiatan komunitas Anda"
                bantuan="Boleh dikosongkan. Maksimal 500 karakter."
                galat={tampil('description')}
                value={values.description}
                onChange={ubah}
                onBlur={formik.handleBlur}
              />
              <div className="flex flex-col gap-2">
                <p id="label-fasilitas" className="text-sm font-bold text-tinta-900">
                  Fasilitas yang tersedia (pilih minimal 1)
                </p>
                <div role="group" aria-labelledby="label-fasilitas" className="flex flex-wrap gap-2">
                  {SELECTABLE_WASTE_FACILITY_TYPES.map((f) => (
                    <Chip1 key={f} aktif={values.facilities.includes(f)} onClick={() => toggleFacility(f)}>
                      {WASTE_FACILITY_LABEL[f] ?? f}
                    </Chip1>
                  ))}
                </div>
                {tampil('facilities') ? (
                  <p role="alert" className="flex items-start gap-2 text-sm font-bold text-bahaya-600">
                    {tampil('facilities')}
                  </p>
                ) : null}
              </div>
            </>
          ) : null}

          {step === 1 ? (
            <>
              <h2 className="text-lg font-bold text-tinta-900">Penanggung jawab</h2>
              <KolomTeks1
                id="contactName"
                name="contactName"
                label="Nama penanggung jawab"
                autoComplete="name"
                placeholder="Ketik nama lengkap"
                bantuan="Orang ini menjadi Pengurus dan mengelola komunitas."
                galat={tampil('contactName')}
                valid={valid('contactName')}
                value={values.contactName}
                onChange={ubah}
                onBlur={formik.handleBlur}
              />
              <KolomTeks1
                id="contactPhone"
                name="contactPhone"
                label="Nomor telepon"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="0812xxxxxxxx"
                bantuan="Awali dengan 0 atau +62."
                galat={tampil('contactPhone') ?? galatServer.contactPhone ?? null}
                valid={valid('contactPhone') && !galatServer.contactPhone}
                value={values.contactPhone}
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
                bantuan="Kode verifikasi akan dikirim ke email ini."
                galat={tampil('email') ?? galatServer.email ?? null}
                valid={valid('email') && !galatServer.email}
                value={values.email}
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
                galat={tampil('password')}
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
                bantuan="Ketik sekali lagi agar tidak salah."
                galat={tampil('confirmPassword')}
                value={values.confirmPassword}
                onChange={ubah}
                onBlur={formik.handleBlur}
              />
            </>
          ) : null}

          {step === 2 && memuat ? (
            <div role="status" className="flex flex-col gap-4">
              <h2 className="text-lg font-bold text-tinta-900">Sedang mengirim pendaftaran</h2>
              <p className="text-base text-tinta-500">Mohon tunggu sebentar dan jangan tutup halaman ini.</p>
              {[0, 1].map((i) => (
                <div key={i} aria-hidden="true" className="flex items-center gap-3 rounded-[18px] border-[1.5px] border-krem-200 bg-krem-50 p-4">
                  <span className="h-14 w-14 shrink-0 animate-pulse rounded-r1-12 bg-pasir-200 motion-reduce:animate-none" />
                  <span className="flex flex-1 flex-col gap-2">
                    <span className="h-4 w-3/4 animate-pulse rounded bg-pasir-200 motion-reduce:animate-none" />
                    <span className="h-4 w-1/2 animate-pulse rounded bg-pasir-200 motion-reduce:animate-none" />
                  </span>
                </div>
              ))}
            </div>
          ) : null}

          {step === 2 && !memuat ? (
            <>
              <h2 className="text-lg font-bold text-tinta-900">Periksa dan kirim</h2>
              <p className="text-base text-tinta-500">
                Periksa data di bawah. Akun dan komunitas baru dibuat setelah Anda menekan Kirim pendaftaran. Sebelum itu Anda masih bisa kembali dan mengubah data.
              </p>
              <div className="flex flex-col gap-1 rounded-[18px] border-[1.5px] border-krem-200 bg-krem-50 p-4">
                <p className="text-base font-bold text-tinta-900">{values.komunitasName}</p>
                <p className="text-sm text-tinta-500">
                  {values.kelurahan}, {values.kecamatan}
                </p>
                <p className="text-sm text-tinta-500">{values.address}</p>
                <p className="text-sm text-tinta-900">Fasilitas: {values.facilities.map((f) => WASTE_FACILITY_LABEL[f] ?? f).join(', ')}</p>
              </div>
              <div className="flex flex-col gap-1 rounded-[18px] border-[1.5px] border-krem-200 bg-krem-50 p-4">
                <p className="text-base font-bold text-tinta-900">{values.contactName} (Pengurus)</p>
                <p className="break-all text-sm text-tinta-500">
                  {values.contactPhone} · {values.email}
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <p className="text-sm font-bold text-tinta-900">Foto komunitas (opsional)</p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={PHOTO_TYPES.join(',')}
                  className="hidden"
                  aria-label="Pilih foto komunitas"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handlePhotoSelect(file);
                    e.target.value = '';
                  }}
                />
                <div className="flex items-center gap-3">
                  {photoPreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={photoPreview} alt="Pratinjau foto komunitas" className="h-14 w-14 shrink-0 rounded-r1-12 border border-krem-200 object-cover" />
                  ) : null}
                  <TombolOutlineAksi1 onClick={() => fileInputRef.current?.click()}>{photoPreview ? 'Ganti foto' : 'Pilih foto'}</TombolOutlineAksi1>
                </div>
                {galatFoto ? (
                  <p role="alert" className="text-sm font-bold text-bahaya-600">
                    {galatFoto}
                  </p>
                ) : (
                  <p className="text-sm text-tinta-500">JPEG, PNG, atau WebP, maksimal 10 MB. Foto diunggah setelah pendaftaran terkirim.</p>
                )}
              </div>
            </>
          ) : null}

          {jaringan ? <p className="text-sm text-tinta-500">Data Anda masih tersimpan di layar ini.</p> : null}

          {step < 2 ? (
            <TombolAuth1 key="lanjut" type="button" onClick={() => void goNext()}>
              Lanjut
            </TombolAuth1>
          ) : (
            <TombolAuth1 key="kirim" type="submit" memuat={memuat} teksMemuat="Mengirim...">
              {jaringan ? 'Coba lagi' : 'Kirim pendaftaran'}
            </TombolAuth1>
          )}
          {step > 0 ? (
            <TombolOutlineAksi1 onClick={goBack} disabled={memuat}>
              Kembali
            </TombolOutlineAksi1>
          ) : (
            <TautanTeks1 href="/login">Sudah punya akun? Masuk</TautanTeks1>
          )}
        </form>
      </KartuAuth1>
    </LayarAuth1>
  );
}
