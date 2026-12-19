'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ChevronRight, ImagePlus } from 'lucide-react';
import type { KomunitasDetail, PaginatedData } from '@green-community/types';
import { toast } from 'sonner';
import { AppBarDetail1, Banner1, KeadaanGagal1, KeadaanKosong1, MemuatBaris1, SheetBawah1, Tombol1 } from '@/components/pwa-1';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import { masalahTandaKurung } from '@/lib/nama';
import { cn } from '@/lib/utils';
import { periksaFoto } from '@/lib/foto';

/*
 * Profil komunitas Pengurus 1.0 (Pengaturan / Profil komunitas 114504, galat kolom 114540, Memuat 114575, Gagal 114595, Petugas 114613).
 * Ukuran dari node: AppBar / Detail 76, konten padding 6/16/16/16 jarak 14, kolom (label 14/700, kotak) jarak 6, kotak tinggi 52 radius 14
 * bergaris garis-kolom 1 (galat: bahaya/600 tebal 2 + teks galat 14/700), kotak terkunci nonaktif-bg tanpa garis, Deskripsi kotak 84 padding 14,
 * Aksi bawah putih padding 12/16/16/16 dengan satu tombol "Simpan perubahan" (nonaktif bila tidak ada perubahan).
 * Kolom dari /app/profil: PATCH /komunitas/:id { name, address, description, contactMembershipId, contactName, contactPhone }.
 * Foto komunitas dan Lokasi (frame Profil komunitas dengan foto dan lokasi, galat koordinat; seksi 17): foto lewat POST /media/upload (folder community)
 * lalu PATCH { photoUrl } saat Simpan ('' = hapus); koordinat PATCH { lat, lng } (lintang -90..90, bujur -180..180; null = hapus). Petugas hanya melihat.
 * Kurs rupiah ke poin ada di Daftar Pengaturan; lambang dan level di /app/kelola/pengaturan/lambang.
 * Galat per kolom muncul setelah Simpan ditekan (K4); galat BE dipetakan ke kolomnya lewat kata kunci pesan.
 */

const MAKS_NAMA = 120;
const MAKS_ALAMAT = 300;
const MAKS_DESKRIPSI = 2000;
const PESAN_TELEPON = 'Nomor kontak tidak valid. Gunakan nomor Indonesia, mis. 081234567890';

type Kolom = 'name' | 'address' | 'description' | 'contactMembershipId' | 'contactPhone' | 'lat' | 'lng';
type Galat = Partial<Record<Kolom, string>>;

interface IsiForm {
  name: string;
  address: string;
  description: string;
  /** null = tanpa narahubung anggota (tertaut). */
  contactMembershipId: string | null;
  contactPhone: string;
  /** '' = tanpa foto. */
  photoUrl: string;
  /** Teks ketikan; kosong = belum diatur. */
  lat: string;
  lng: string;
}

interface AnggotaBaris {
  id: string;
  role: 'PENGURUS' | 'PETUGAS' | 'ANGGOTA';
  status: 'ACTIVE' | 'INACTIVE';
  user: { id: string; name: string };
}

/** Aturan yang sama dengan BE (normalizeWaNumber): nomor Indonesia 11 sampai 15 digit, huruf ditolak. */
function teleponSah(mentah: string): boolean {
  const t = mentah.trim();
  if (!t) return true;
  if (!/^\+?[0-9\s().-]+$/.test(t)) return false;
  let digit = t.replace(/\D/g, '');
  if (digit.startsWith('00')) digit = digit.slice(2);
  if (digit.startsWith('0')) digit = `62${digit.slice(1)}`;
  else if (digit.startsWith('8')) digit = `62${digit}`;
  return /^62[0-9]{9,13}$/.test(digit);
}

/** Angka koordinat dari ketikan ("-6,91474" atau "-6.91474"); null bila bukan angka. */
function angkaKoordinat(teks: string): number | null {
  const t = teks.trim().replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null;
}

function validasi(f: IsiForm): Galat {
  const g: Galat = {};
  const nama = f.name.trim();
  if (!nama) g.name = 'Nama komunitas wajib diisi.';
  else if (nama.length > MAKS_NAMA) g.name = `Nama komunitas maksimal ${MAKS_NAMA} karakter.`;
  else if (masalahTandaKurung(nama)) g.name = masalahTandaKurung(nama) ?? undefined;
  if (!f.address.trim()) g.address = 'Alamat wajib diisi.';
  else if (f.address.length > MAKS_ALAMAT) g.address = `Alamat maksimal ${MAKS_ALAMAT} karakter.`;
  if (f.description.length > MAKS_DESKRIPSI) g.description = `Deskripsi maksimal ${MAKS_DESKRIPSI} karakter.`;
  if (!teleponSah(f.contactPhone)) g.contactPhone = `${PESAN_TELEPON}.`;
  const lat = angkaKoordinat(f.lat);
  const lng = angkaKoordinat(f.lng);
  if (f.lat.trim() === '' && f.lng.trim() !== '') g.lat = 'Isi lintang dan bujur bersama.';
  else if (f.lat.trim() !== '' && (lat === null || Math.abs(lat) > 90)) g.lat = 'Garis lintang harus di antara -90 dan 90';
  if (f.lng.trim() === '' && f.lat.trim() !== '') g.lng = 'Isi lintang dan bujur bersama.';
  else if (f.lng.trim() !== '' && (lng === null || Math.abs(lng) > 180)) g.lng = 'Garis bujur harus di antara -180 dan 180';
  return g;
}

/** Peta pesan BE (class-validator) ke kolomnya; tanpa kecocokan tampil sebagai toast. */
function kolomDariPesan(pesan: string): Kolom | null {
  const p = pesan.toLowerCase();
  if (p.includes('nama komunitas')) return 'name';
  if (p.includes('alamat')) return 'address';
  if (p.includes('deskripsi')) return 'description';
  if (p.includes('nomor kontak') || p.includes('nomor telepon')) return 'contactPhone';
  if (p.includes('narahubung')) return 'contactMembershipId';
  if (p.includes('lintang')) return 'lat';
  if (p.includes('bujur')) return 'lng';
  return null;
}

const kelasKotak = 'w-full rounded-r1-14 bg-kartu px-[14px] text-base text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700';
const kotakGaris = (galat?: string) => (galat ? 'border-2 border-bahaya-600' : 'border border-garis-kolom');

/** Kolom / Teks (frame 114504): label 14/700, kotak 52 radius 14, galat 14/700 bahaya/600 di bawah kotak. */
function KolomTeks({
  id,
  label,
  nilai,
  onUbah,
  galat,
  placeholder,
  bacaSaja,
  inputMode,
  autoComplete
}: {
  id: string;
  label: string;
  nilai: string;
  onUbah: (v: string) => void;
  galat?: string;
  placeholder?: string;
  bacaSaja?: boolean;
  inputMode?: 'tel' | 'decimal';
  autoComplete?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-bold leading-[17px] text-tinta-900">
        {label}
      </label>
      <input
        id={id}
        value={nilai}
        onChange={(e) => onUbah(e.target.value)}
        readOnly={bacaSaja}
        placeholder={bacaSaja ? undefined : placeholder}
        inputMode={inputMode}
        autoComplete={autoComplete}
        aria-invalid={galat ? true : undefined}
        aria-describedby={galat ? `${id}-galat` : undefined}
        className={cn(kelasKotak, 'h-[52px]', kotakGaris(galat))}
      />
      {galat ? (
        <p id={`${id}-galat`} role="alert" className="text-sm font-bold leading-[17px] text-bahaya-600">
          {galat}
        </p>
      ) : null}
    </div>
  );
}

export function ProfilKomunitas1() {
  const api = useApi();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  const pengurus = membership?.role === 'PENGURUS';
  const petugas = membership?.role === 'PETUGAS';

  // Tanpa polling: isian tidak boleh tertimpa refetch latar saat diedit (lihat useKomunitasDetail).
  const detail = useQuery({
    queryKey: ['komunitas-detail', komunitasId],
    queryFn: () => api<KomunitasDetail>(`/komunitas/${komunitasId}`),
    enabled: !!komunitasId && (pengurus || petugas)
  });
  const d = detail.data;

  const anggota = useQuery({
    queryKey: ['komunitas-members', komunitasId, 'contact-picker'],
    queryFn: () => api<PaginatedData<AnggotaBaris>>(`/komunitas/${komunitasId}/members`, { query: { pageSize: 100 } }),
    enabled: !!komunitasId && pengurus
  });

  const awal = useMemo<IsiForm | null>(
    () =>
      d
        ? {
            name: d.name,
            address: d.address,
            description: d.description ?? '',
            contactMembershipId: d.contactMembershipId ?? null,
            // Ikat ke nilai mentah (override), bukan nomor turunan dari anggota narahubung.
            contactPhone: d.contactPhoneOverride ?? '',
            photoUrl: d.photoUrl ?? '',
            lat: d.lat != null ? String(d.lat) : '',
            lng: d.lng != null ? String(d.lng) : ''
          }
        : null,
    [d]
  );
  const [form, setForm] = useState<IsiForm | null>(null);
  const [galat, setGalat] = useState<Galat>({});
  const [sheetNarahubung, setSheetNarahubung] = useState(false);
  const [pilihan, setPilihan] = useState<string | null>(null);
  const [mengunggah, setMengunggah] = useState(false);
  const [mencari, setMencari] = useState(false);
  const inputFoto = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (awal && form === null) setForm(awal);
  }, [awal, form]);

  // Hanya Petugas/Pengurus aktif; narahubung tertaut yang sudah nonaktif tetap tampil agar terlihat terpilih.
  const kandidat = (anggota.data?.items ?? []).filter(
    (m) => (m.role === 'PENGURUS' || m.role === 'PETUGAS') && (m.status === 'ACTIVE' || m.id === d?.contactMembershipId)
  );

  const namaNarahubung = (id: string | null): string => {
    if (id) return kandidat.find((m) => m.id === id)?.user.name ?? (id === d?.contactMembershipId ? d?.contactMember?.name : undefined) ?? '';
    return '';
  };

  const berubah = !!form && !!awal && (form.name !== awal.name || form.address !== awal.address || form.description !== awal.description || form.contactMembershipId !== awal.contactMembershipId || form.contactPhone !== awal.contactPhone || form.photoUrl !== awal.photoUrl || form.lat.trim() !== awal.lat || form.lng.trim() !== awal.lng);

  const simpan = useMutation({
    mutationFn: () => {
      if (!form || !awal) throw new Error('Isian belum siap');
      const narahubungBerubah = form.contactMembershipId !== awal.contactMembershipId;
      return api(`/komunitas/${komunitasId}`, {
        method: 'PATCH',
        body: {
          ...(form.name !== awal.name ? { name: form.name.trim() } : {}),
          ...(form.address !== awal.address ? { address: form.address.trim() } : {}),
          ...(form.description !== awal.description ? { description: form.description } : {}),
          // Memilih narahubung dari staf menghapus nama bebas lama agar yang tampil nama anggota terpilih.
          ...(narahubungBerubah ? { contactMembershipId: form.contactMembershipId, contactName: '' } : {}),
          ...(form.contactPhone !== awal.contactPhone ? { contactPhone: form.contactPhone.trim() } : {}),
          ...(form.photoUrl !== awal.photoUrl ? { photoUrl: form.photoUrl } : {}),
          // Koordinat dikirim berpasangan; kosong dua-duanya = hapus (null).
          ...(form.lat.trim() !== awal.lat || form.lng.trim() !== awal.lng
            ? form.lat.trim() === '' && form.lng.trim() === ''
              ? { lat: null, lng: null }
              : { lat: angkaKoordinat(form.lat), lng: angkaKoordinat(form.lng) }
            : {})
        }
      });
    },
    onSuccess: async () => {
      toast.success('Profil komunitas diperbarui');
      await queryClient.invalidateQueries({ queryKey: ['komunitas-detail', komunitasId] });
      void queryClient.invalidateQueries({ queryKey: ['komunitas-name-history', komunitasId] });
      router.push('/app/kelola/pengaturan');
    },
    onError: (e) => {
      const pesan = e instanceof ApiError ? e.message : 'Profil belum bisa disimpan. Coba lagi.';
      const kolom = e instanceof ApiError && e.status === 400 ? kolomDariPesan(pesan) : null;
      if (kolom) setGalat({ [kolom]: pesan });
      else toast.error(pesan);
    }
  });

  const tekanSimpan = () => {
    if (!form || simpan.isPending) return;
    const g = validasi(form);
    setGalat(g);
    const pertama = (['name', 'address', 'description', 'contactPhone', 'lat', 'lng'] as Kolom[]).find((k) => g[k]);
    if (pertama) {
      document.getElementById(`profil-${pertama}`)?.focus();
      return;
    }
    simpan.mutate();
  };

  const ubah = (k: keyof IsiForm) => (v: string) => {
    setForm((p) => (p ? { ...p, [k]: v } : p));
    if (galat[k as Kolom]) setGalat((p) => ({ ...p, [k]: undefined }));
  };

  async function unggahFoto(file: File) {
    const salah = periksaFoto(file);
    if (salah) {
      toast.error(salah);
      if (inputFoto.current) inputFoto.current.value = '';
      return;
    }
    setMengunggah(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', 'community');
      const { url } = await api<{ url: string }>('/media/upload', { method: 'POST', body: formData });
      setForm((p) => (p ? { ...p, photoUrl: url } : p));
      toast.success('Foto diunggah. Tekan Simpan perubahan untuk menyimpannya.');
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Foto belum bisa diunggah. Coba lagi.');
    } finally {
      setMengunggah(false);
      if (inputFoto.current) inputFoto.current.value = '';
    }
  }

  function pakaiLokasiSaya() {
    if (!navigator.geolocation) {
      toast.error('Perangkat ini tidak mendukung akses lokasi.');
      return;
    }
    setMencari(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((p) => (p ? { ...p, lat: pos.coords.latitude.toFixed(6), lng: pos.coords.longitude.toFixed(6) } : p));
        setGalat((p) => ({ ...p, lat: undefined, lng: undefined }));
        setMencari(false);
        toast.success('Lokasi terkini diambil. Tekan Simpan perubahan untuk menyimpannya.');
      },
      () => {
        toast.error('Lokasi belum bisa diambil. Pastikan izin lokasi diizinkan.');
        setMencari(false);
      }
    );
  }

  const kembali = () => router.push('/app/kelola/pengaturan');

  if (membership && !pengurus && !petugas) {
    return (
      <div>
        <AppBarDetail1 judul="Profil komunitas" onKembali={kembali} />
        <div className="px-4">
          <KeadaanKosong1 judul="Tanpa hak ubah" keterangan="Profil komunitas hanya bisa dibuka oleh Pengurus." />
        </div>
      </div>
    );
  }

  const memuat = detail.isLoading || !membership || (!!d && !form);

  return (
    <div className={cn(pengurus && 'pb-28')}>
      <AppBarDetail1 judul="Profil komunitas" onKembali={kembali} />
      <div className="flex flex-col gap-3.5 px-4 pb-4 pt-1.5">
        {memuat ? (
          <MemuatBaris1 jumlah={5} tinggi={75} label="Memuat profil komunitas" />
        ) : detail.isError || !d || !form ? (
          <KeadaanGagal1 judul="Profil belum bisa dimuat" keterangan="Periksa koneksi internet Anda, lalu coba lagi." onCobaLagi={() => void detail.refetch()} />
        ) : (
          <>
            {petugas ? <Banner1 varian="info">Anda hanya bisa melihat setelan ini. Hanya Pengurus yang bisa mengubahnya.</Banner1> : null}

            <KolomTeks id="profil-name" label="Nama komunitas" nilai={form.name} onUbah={ubah('name')} galat={galat.name} placeholder="Isi nama komunitas" bacaSaja={petugas} autoComplete="organization" />
            <KolomTeks id="profil-address" label="Alamat" nilai={form.address} onUbah={ubah('address')} galat={galat.address} placeholder="Isi alamat komunitas" bacaSaja={petugas} autoComplete="street-address" />

            <div className="flex flex-col gap-1.5">
              <label htmlFor="profil-kecamatan" className="text-sm font-bold leading-[17px] text-tinta-900">
                Kecamatan
              </label>
              <input
                id="profil-kecamatan"
                value={d.kecamatan}
                readOnly
                aria-describedby="profil-kecamatan-bantuan"
                className="h-[52px] w-full cursor-default rounded-r1-14 bg-nonaktif-bg px-[14px] text-base text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
              />
              <p id="profil-kecamatan-bantuan" className="text-sm text-tinta-500">
                Kecamatan diatur saat pendaftaran. Hubungi admin bila perlu diubah.
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="profil-description" className="text-sm font-bold leading-[17px] text-tinta-900">
                Deskripsi
              </label>
              <textarea
                id="profil-description"
                value={form.description}
                onChange={(e) => ubah('description')(e.target.value)}
                readOnly={petugas}
                aria-invalid={galat.description ? true : undefined}
                aria-describedby={galat.description ? 'profil-description-galat' : undefined}
                className={cn(kelasKotak, 'h-[84px] resize-none py-[14px] leading-[19px]', kotakGaris(galat.description))}
              />
              {galat.description ? (
                <p id="profil-description-galat" role="alert" className="text-sm font-bold leading-[17px] text-bahaya-600">
                  {galat.description}
                </p>
              ) : null}
            </div>

            <div className="flex flex-col gap-1.5">
              <span id="profil-narahubung-label" className="text-sm font-bold leading-[17px] text-tinta-900">
                Narahubung
              </span>
              {petugas ? (
                <div className={cn('flex h-[52px] items-center rounded-r1-14 bg-kartu px-[14px] text-base text-tinta-900', kotakGaris())}>
                  <span className="min-w-0 flex-1 truncate">{d.contactName ?? ''}</span>
                </div>
              ) : (
                <button
                  type="button"
                  id="profil-contactMembershipId"
                  aria-labelledby="profil-narahubung-label"
                  aria-haspopup="dialog"
                  onClick={() => {
                    setPilihan(form.contactMembershipId);
                    setSheetNarahubung(true);
                  }}
                  className={cn('flex h-[52px] w-full items-center rounded-r1-14 bg-kartu px-[14px] text-left text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700', kotakGaris(galat.contactMembershipId))}
                >
                  <span className={cn('min-w-0 flex-1 truncate', namaNarahubung(form.contactMembershipId) ? 'text-tinta-900' : 'text-tinta-500')}>
                    {namaNarahubung(form.contactMembershipId) || (form.contactMembershipId === null && d.contactNameOverride ? d.contactNameOverride : 'Pilih narahubung')}
                  </span>
                  <ChevronRight className="h-6 w-6 shrink-0 text-tinta-900" aria-hidden="true" />
                </button>
              )}
              {galat.contactMembershipId ? (
                <p role="alert" className="text-sm font-bold leading-[17px] text-bahaya-600">
                  {galat.contactMembershipId}
                </p>
              ) : null}
            </div>

            <KolomTeks
              id="profil-contactPhone"
              label="Nomor kontak"
              nilai={form.contactPhone}
              onUbah={ubah('contactPhone')}
              galat={galat.contactPhone}
              placeholder={d.contactPhone ?? 'Mis. 081234567890'}
              bacaSaja={petugas}
              inputMode="tel"
              autoComplete="tel"
            />
            {petugas && !form.contactPhone && d.contactPhone ? <p className="-mt-2 text-sm text-tinta-500">Nomor narahubung: {d.contactPhone}</p> : null}

            {/* Foto komunitas (frame Profil komunitas dengan foto dan lokasi): pratinjau 96, Ganti foto (garis) dan Hapus foto (teks bahaya). */}
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-bold leading-[17px] text-tinta-900">Foto komunitas</span>
              <div className="flex items-center gap-3.5">
                <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-r1-16 border border-garis-kolom bg-nonaktif-bg">
                  {form.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={form.photoUrl} alt="Foto komunitas" className="h-full w-full object-cover" />
                  ) : (
                    <span className="flex flex-col items-center gap-1 text-sm text-tinta-500">
                      <ImagePlus className="h-6 w-6" aria-hidden="true" />
                      Belum ada foto
                    </span>
                  )}
                </div>
                {pengurus ? (
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <input
                      ref={inputFoto}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      aria-label="Pilih foto komunitas"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void unggahFoto(file);
                      }}
                    />
                    <Tombol1 varian="garis" className="h-12 w-full" disabled={mengunggah} onClick={() => inputFoto.current?.click()}>
                      {mengunggah ? 'Mengunggah…' : form.photoUrl ? 'Ganti foto' : 'Unggah foto'}
                    </Tombol1>
                    {form.photoUrl ? (
                      <Tombol1 varian="teks" className="w-full text-bahaya-600" disabled={mengunggah} onClick={() => setForm((p) => (p ? { ...p, photoUrl: '' } : p))}>
                        Hapus foto
                      </Tombol1>
                    ) : null}
                  </div>
                ) : null}
              </div>
              {pengurus ? <p className="text-sm text-tinta-500">JPG, PNG, atau WebP. Foto tampil di Profil Komunitas yang dilihat anggota.</p> : null}
            </div>

            {/* Lokasi (frame Profil komunitas dengan foto dan lokasi; galat koordinat): dua kolom lintang dan bujur, tombol lokasi saya, Buka di Peta. */}
            <div className="flex flex-col gap-2.5">
              <span className="text-sm font-bold leading-[17px] text-tinta-900">Lokasi</span>
              <div className="flex gap-3">
                <div className="min-w-0 flex-1"><KolomTeks id="profil-lat" label="Lintang" nilai={form.lat} onUbah={ubah('lat')} galat={galat.lat} placeholder="-6.91474" bacaSaja={petugas} inputMode="decimal" /></div>
                <div className="min-w-0 flex-1"><KolomTeks id="profil-lng" label="Bujur" nilai={form.lng} onUbah={ubah('lng')} galat={galat.lng} placeholder="107.60981" bacaSaja={petugas} inputMode="decimal" /></div>
              </div>
              {pengurus ? (
                <>
                  <Tombol1 varian="garis" className="h-12 w-full" disabled={mencari} onClick={pakaiLokasiSaya}>
                    {mencari ? 'Mengambil lokasi…' : 'Pakai lokasi saya sekarang'}
                  </Tombol1>
                  <p className="text-sm text-tinta-500">Lintang antara -90 dan 90, bujur antara -180 dan 180. Boleh disalin dari Google Maps.</p>
                </>
              ) : null}
              {angkaKoordinat(form.lat) !== null && angkaKoordinat(form.lng) !== null ? (
                <a
                  href={`https://maps.google.com/?q=${angkaKoordinat(form.lat)},${angkaKoordinat(form.lng)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex min-h-11 w-fit items-center text-sm font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
                >
                  Buka di Peta
                </a>
              ) : petugas ? (
                <p className="text-sm text-tinta-500">Koordinat belum diatur.</p>
              ) : null}
            </div>
          </>
        )}
      </div>

      {pengurus && d && form ? (
        // Aksi bawah (frame 114504): putih, padding 12/16/16/16, satu tombol; nonaktif bila tidak ada perubahan.
        <div className="fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-md bg-kartu px-4 pb-[calc(16px+env(safe-area-inset-bottom))] pt-3">
          <Tombol1 className="h-12" disabled={!berubah || simpan.isPending} onClick={tekanSimpan}>
            {simpan.isPending ? 'Menyimpan…' : 'Simpan perubahan'}
          </Tombol1>
        </div>
      ) : null}

      <SheetBawah1 buka={sheetNarahubung} onTutup={() => setSheetNarahubung(false)} judul="Pilih narahubung" judulTersembunyi rapat>
        {/* Sheet / Pilih narahubung (Pengurus 1.0 seksi 17, frame 253269): judul 18/700 dan penjelasan 14 rata kiri, jarak 14, baris 56 radius 16, Aksi Batal + Pilih. */}
        <div className="flex flex-col gap-3.5">
          <h2 className="text-lg font-bold leading-[22px] text-tinta-900">Pilih narahubung</h2>
          <p className="text-sm text-tinta-500">Narahubung dipilih dari Petugas atau Pengurus aktif komunitas ini.</p>
          {anggota.isLoading ? (
            <MemuatBaris1 jumlah={3} tinggi={56} label="Memuat daftar staf" />
          ) : anggota.isError ? (
            <KeadaanGagal1 judul="Daftar staf belum bisa dimuat" keterangan="Periksa koneksi internet Anda, lalu coba lagi." onCobaLagi={() => void anggota.refetch()} />
          ) : (
            <div role="radiogroup" aria-label="Narahubung" className="flex flex-col gap-3.5">
              {kandidat.map((m) => (
                <BarisPilihan key={m.id} teks={m.user.name} aktif={pilihan === m.id} onPilih={() => setPilihan(m.id)} />
              ))}
              <BarisPilihan teks="Tanpa narahubung tertaut" aktif={pilihan === null} onPilih={() => setPilihan(null)} />
            </div>
          )}
          <div className="flex gap-3">
            <Tombol1 varian="garis" className="h-12 flex-1" onClick={() => setSheetNarahubung(false)}>
              Batal
            </Tombol1>
            <Tombol1
              className="h-12 flex-1"
              onClick={() => {
                setForm((p) => (p ? { ...p, contactMembershipId: pilihan } : p));
                setGalat((p) => ({ ...p, contactMembershipId: undefined }));
                setSheetNarahubung(false);
              }}
            >
              Pilih
            </Tombol1>
          </div>
        </div>
      </SheetBawah1>
    </div>
  );
}

/** Baris pilihan sheet (Pengurus 1.0 / Pengaturan / Pilih narahubung, frame 253269): tinggi 56, radius 16; terpilih = daun/100 bergaris daun/600 tebal 2. */
function BarisPilihan({ teks, aktif, onPilih }: { teks: string; aktif: boolean; onPilih: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={aktif}
      onClick={onPilih}
      className={cn(
        'flex min-h-14 w-full items-center gap-3 rounded-r1-16 px-[14px] text-left text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
        aktif ? 'border-2 border-daun-600 bg-daun-100 font-bold text-tinta-900' : 'border border-garis-kolom bg-kartu font-semibold text-tinta-900',
      )}
    >
      <span className="min-w-0 flex-1">{teks}</span>
      {aktif ? <Check className="h-6 w-6 shrink-0 text-hutan-700" aria-hidden="true" /> : null}
    </button>
  );
}
