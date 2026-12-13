'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { apiFetch, ApiError } from '@/lib/api-client';
import { detikTunggu, kodeGalatAuth, PESAN_JARINGAN, pesanTerlaluBanyak } from '@/lib/auth-kode';
import { WASTE_FACILITY_LABEL } from '@/lib/labels';
import { SELECTABLE_WASTE_FACILITY_TYPES } from '@/lib/waste-types';
import { Chip1 } from '@/components/pwa-1';
import {
  Banner1,
  HeroAuth1,
  KartuAuth1,
  KolomArea1,
  KolomSandi1,
  KolomTeks1,
  LayarAuth1,
  TautanTeks1,
  TombolAuth1,
  TombolOutlineAksi1,
  type VarianBannerAuth
} from '@/components/auth-1/auth-1';
import { StatusKomunitas1 } from '@/components/auth-1/status-komunitas-1';

interface ResubmitPreview {
  komunitasId: string;
  komunitasName: string;
  kecamatan: string;
  kelurahan: string;
  address: string;
  description: string;
  facilities: string[];
  contactName: string;
  contactPhone: string;
  rejectionReason: string | null;
}

/**
 * Keputusan tim No. 62 & 77: pengurus komunitas yang pendaftarannya ditolak dapat memperbaiki data
 * dan mengajukan ulang verifikasi memakai akun yang sama (email + kata sandi yang sudah terdaftar).
 * Auth 1.0 / Daftar komunitas: Ajukan ulang 73507, Ajukan ulang berhasil 73600. Langkah awal (email + kata sandi untuk memuat data lama)
 * tidak punya frame; dibuat dari komponen Auth 1.0 yang sama.
 */
export default function AjukanUlangKomunitasPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [preview, setPreview] = useState<ResubmitPreview | null>(null);
  const [banner, setBanner] = useState<{ varian: VarianBannerAuth; teks: string; jaringan?: boolean } | null>(null);
  const [hasil, setHasil] = useState<string | null>(null);
  const [form, setForm] = useState({
    komunitasName: '',
    kecamatan: '',
    kelurahan: '',
    address: '',
    description: '',
    facilities: [] as string[],
    contactName: '',
    contactPhone: ''
  });

  function petakanGalat(err: unknown, cadangan: string) {
    const kode = kodeGalatAuth(err);
    if (kode === 'JARINGAN') setBanner({ varian: 'galat', teks: PESAN_JARINGAN, jaringan: true });
    else if (kode === 'RATE_LIMITED') setBanner({ varian: 'peringatan', teks: pesanTerlaluBanyak(detikTunggu(err)) });
    else setBanner({ varian: 'galat', teks: err instanceof ApiError ? err.message : cadangan });
  }

  const previewMutation = useMutation({
    mutationFn: () =>
      apiFetch<ResubmitPreview>('/komunitas/resubmit/preview', {
        method: 'POST',
        body: { email: email.trim(), password },
        token: null
      }),
    onSuccess: (data) => {
      setBanner(null);
      setPreview(data);
      setForm({
        komunitasName: data.komunitasName,
        kecamatan: data.kecamatan,
        kelurahan: data.kelurahan,
        address: data.address,
        description: data.description ?? '',
        facilities: data.facilities ?? [],
        contactName: data.contactName,
        contactPhone: data.contactPhone
      });
    },
    onError: (err) => petakanGalat(err, 'Gagal memuat data pendaftaran')
  });

  const resubmitMutation = useMutation({
    mutationFn: () =>
      apiFetch<{ komunitasId: string; name: string; verificationStatus: string }>('/komunitas/resubmit', {
        method: 'POST',
        body: {
          email: email.trim(),
          password,
          komunitasName: form.komunitasName.trim(),
          kecamatan: form.kecamatan.trim(),
          kelurahan: form.kelurahan.trim(),
          address: form.address.trim(),
          description: form.description.trim() || undefined,
          facilities: form.facilities,
          contactName: form.contactName.trim(),
          contactPhone: form.contactPhone.trim()
        },
        token: null
      }),
    onSuccess: (res) => setHasil(res.name),
    onError: (err) => petakanGalat(err, 'Gagal mengajukan ulang pendaftaran')
  });

  function toggleFacility(value: string) {
    setForm((prev) => ({
      ...prev,
      facilities: prev.facilities.includes(value) ? prev.facilities.filter((f) => f !== value) : [...prev.facilities, value]
    }));
  }

  function ubah<K extends keyof typeof form>(k: K) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setForm((s) => ({ ...s, [k]: e.target.value }));
      if (banner && !banner.jaringan) setBanner(null);
    };
  }

  const canSubmitEdit =
    form.komunitasName.trim().length > 0 &&
    form.kecamatan.trim().length > 0 &&
    form.kelurahan.trim().length > 0 &&
    form.address.trim().length > 0 &&
    form.contactName.trim().length > 0 &&
    form.contactPhone.trim().length > 0 &&
    form.facilities.length > 0;

  if (hasil) return <StatusKomunitas1 jenis="diajukan-ulang" komunitas={hasil} />;

  const jaringan = !!banner?.jaringan;

  if (!preview) {
    const memuat = previewMutation.isPending;
    return (
      <LayarAuth1>
        <HeroAuth1 judul="Perbaiki dan ajukan ulang" subjudul="Masuk dengan akun Pengurus untuk memuat data lama." />
        <KartuAuth1>
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              if (!memuat && email.trim() && password) previewMutation.mutate();
            }}
            className="flex flex-col gap-4"
          >
            {banner ? <Banner1 varian={banner.varian}>{banner.teks}</Banner1> : null}
            <p className="text-base text-tinta-500">Masukkan email dan kata sandi akun yang dipakai saat mendaftarkan komunitas.</p>
            <KolomTeks1
              id="resubmit-email"
              label="Email"
              inputMode="email"
              autoComplete="username"
              placeholder="nama@contoh.id"
              bantuan="Email akun Pengurus."
              nonaktif={memuat}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <KolomSandi1
              id="resubmit-password"
              label="Kata sandi"
              autoComplete="current-password"
              placeholder="Masukkan kata sandi"
              bantuan="Kata sandi akun yang sama."
              nonaktif={memuat}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {jaringan ? <p className="text-sm text-tinta-500">Data Anda masih tersimpan di layar ini.</p> : null}
            <TombolAuth1 type="submit" memuat={memuat} teksMemuat="Memeriksa akun..." disabled={!email.trim() || !password}>
              {jaringan ? 'Coba lagi' : 'Lanjutkan'}
            </TombolAuth1>
            <TautanTeks1 href="/login">Kembali ke halaman masuk</TautanTeks1>
          </form>
        </KartuAuth1>
      </LayarAuth1>
    );
  }

  const mengirim = resubmitMutation.isPending;
  return (
    <LayarAuth1>
      <HeroAuth1 judul="Perbaiki dan ajukan ulang" subjudul="Data lama sudah terisi. Ubah yang perlu." />
      <KartuAuth1>
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (canSubmitEdit && !mengirim) resubmitMutation.mutate();
          }}
          className="flex flex-col gap-4"
        >
          {banner ? <Banner1 varian={banner.varian}>{banner.teks}</Banner1> : null}
          {preview.rejectionReason ? <Banner1 varian="galat">Alasan penolakan sebelumnya: {preview.rejectionReason}</Banner1> : null}
          <h2 className="text-lg font-bold text-tinta-900">Data komunitas</h2>
          <KolomTeks1 id="edit-komunitas-name" label="Nama komunitas" bantuan="Nama yang akan dilihat anggota Anda." valid={!!form.komunitasName.trim()} nonaktif={mengirim} value={form.komunitasName} onChange={ubah('komunitasName')} />
          <KolomTeks1 id="edit-kecamatan" label="Kecamatan" bantuan="Tulis nama kecamatan." valid={!!form.kecamatan.trim()} nonaktif={mengirim} value={form.kecamatan} onChange={ubah('kecamatan')} />
          <KolomTeks1 id="edit-kelurahan" label="Kelurahan" bantuan="Tulis nama kelurahan." valid={!!form.kelurahan.trim()} nonaktif={mengirim} value={form.kelurahan} onChange={ubah('kelurahan')} />
          <KolomTeks1 id="edit-address" label="Alamat lengkap" bantuan="Tempat warga menyetor sampah." valid={!!form.address.trim()} nonaktif={mengirim} value={form.address} onChange={ubah('address')} />
          <KolomArea1
            id="edit-description"
            label="Deskripsi singkat"
            opsional
            maks={500}
            bantuan="Boleh dikosongkan. Maksimal 500 karakter."
            nonaktif={mengirim}
            value={form.description}
            onChange={ubah('description')}
          />
          <div className="flex flex-col gap-2">
            <p id="label-fasilitas" className="text-sm font-bold text-tinta-900">
              Fasilitas yang tersedia (pilih minimal 1)
            </p>
            <div role="group" aria-labelledby="label-fasilitas" className="flex flex-wrap gap-2">
              {SELECTABLE_WASTE_FACILITY_TYPES.map((f) => (
                <Chip1 key={f} aktif={form.facilities.includes(f)} disabled={mengirim} onClick={() => toggleFacility(f)}>
                  {WASTE_FACILITY_LABEL[f] ?? f}
                </Chip1>
              ))}
            </div>
          </div>
          <h2 className="text-lg font-bold text-tinta-900">Penanggung jawab</h2>
          <KolomTeks1 id="edit-contact-name" label="Nama penanggung jawab" bantuan="Orang ini menjadi Pengurus." valid={!!form.contactName.trim()} nonaktif={mengirim} value={form.contactName} onChange={ubah('contactName')} />
          <KolomTeks1
            id="edit-contact-phone"
            label="Nomor telepon"
            type="tel"
            inputMode="tel"
            bantuan="Awali dengan 0 atau +62."
            valid={!!form.contactPhone.trim()}
            nonaktif={mengirim}
            value={form.contactPhone}
            onChange={ubah('contactPhone')}
          />
          {jaringan ? <p className="text-sm text-tinta-500">Data Anda masih tersimpan di layar ini.</p> : null}
          <TombolAuth1 type="submit" memuat={mengirim} teksMemuat="Mengajukan ulang..." disabled={!canSubmitEdit}>
            {jaringan ? 'Coba lagi' : 'Ajukan ulang pendaftaran'}
          </TombolAuth1>
          <TombolOutlineAksi1 onClick={() => setPreview(null)} disabled={mengirim}>
            Ganti akun
          </TombolOutlineAksi1>
        </form>
      </KartuAuth1>
    </LayarAuth1>
  );
}
