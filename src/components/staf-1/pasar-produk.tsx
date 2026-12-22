'use client';

import { useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Check, Leaf, Search } from 'lucide-react';
import { toast } from 'sonner';
import { rupiah1 } from '@/components/anggota-1/umum';
import { AvatarInisial1, useDaftarAnggota } from '@/components/staf-1/anggota';
import { cn } from '@/lib/utils';
import { masalahTandaKurung } from '@/lib/nama';
import { AksiBawah1, AppBarDetail1 } from '@/components/pwa-1/koreksi';
import { Banner1, Chip1, KeadaanGagal1, KeadaanKosong1, Lencana1, MemuatBaris1, Tombol1 } from '@/components/pwa-1/elemen';
import { SheetBawah1 } from '@/components/pwa-1/sheet';
import { CATEGORY_LABEL, MARKET_CATEGORIES, PRODUCT_STATUS_LABEL } from '@/components/pasar/labels';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { useAdjustStock, useManageProduct, useSaveProduct, type ProductInput } from '@/hooks/use-market';
import { ApiError } from '@/lib/api-client';
import { PESAN_ANGKA_NEGATIF, saringBulat } from '@/lib/angka';
import type { MarketOwnerType, MarketProductCategory, MarketProductStatus } from '@green-community/types';
import { periksaFoto } from '@/lib/foto';

/*
 * Form dan detail produk Pasar staf 1.0 (Pengurus 1.0 section 25): Tambah produk 125419, Form galat kolom 126098, Ubah produk 126023,
 * Pilih pemilik (anggota) 132571, Detail produk 126534, Menyimpan 129231, Stok kurang 126608.
 * Payload sama dengan form lama: POST/PATCH /market/komunitas/:id/manage/products, stok lewat POST .../stock {delta}, foto lewat POST /media/upload.
 * Pemilik hanya dipilih saat membuat (frame Ubah: "Pemilik tidak bisa diubah setelah produk dibuat."); penanda "Dari olahan" dibawa BE
 * (fromProcessing) dan dipertahankan saat ubah, tidak diubah dari form.
 */

const MAKS_HARGA = 100_000_000;
const MAKS_STOK = 1_000_000;

const kelasKotak = 'w-full rounded-r1-12 border-[1.5px] border-garis-kolom bg-kartu px-4 text-base text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 disabled:border-pasir-200 disabled:bg-krem-200 disabled:text-tinta-500';

function pesan(e: unknown, bawaan: string): string {
  return e instanceof ApiError && e.message ? e.message : bawaan;
}

/** Pasar / Kolom isian (125342): label 14/600, kotak 52 radius 12 garis 1,5, bantuan 14. */
function Kolom({ id, label, galat, bantuan, children }: { id: string; label: string; galat?: string | null; bantuan?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-tinta-900">
        {label}
      </label>
      {children}
      {galat ? (
        <p id={`${id}-galat`} role="alert" className="text-sm font-bold text-bahaya-600">
          {galat}
        </p>
      ) : bantuan ? (
        <p id={`${id}-bantuan`} className="text-sm text-tinta-500">
          {bantuan}
        </p>
      ) : null}
    </div>
  );
}

/** Foto produk 80x80 radius 14 (gradasi daun bila kosong). */
function FotoProduk({ url, nama, ukuran, className }: { url: string | null; nama: string; ukuran: number; className?: string }) {
  return url ? (
    <Image src={url} alt={nama} width={ukuran} height={ukuran} unoptimized className={cn('shrink-0 rounded-r1-14 object-cover', className)} style={{ width: ukuran, height: ukuran }} />
  ) : (
    <span aria-hidden="true" style={{ width: ukuran, height: ukuran }} className={cn('flex shrink-0 items-center justify-center rounded-r1-14 bg-daun-100 text-hutan-700', className)}>
      <Leaf className="h-6 w-6" />
    </span>
  );
}

function TanpaHak({ judul }: { judul: string }) {
  const router = useRouter();
  return (
    <div>
      <AppBarDetail1 judul={judul} onKembali={() => router.push('/app/akun')} />
      <div className="px-5">
        <KeadaanKosong1 judul="Layar ini untuk Pengurus" keterangan="Hanya Pengurus yang bisa mengelola produk Pasar komunitas." />
      </div>
    </div>
  );
}

/** Pilih pemilik (anggota) (132571): sheet dengan cari, baris anggota aktif, hanya satu terpilih. Data: GET komunitas/:id/members. */
function PilihPemilikSheet({ buka, onTutup, pilihId, onPilih }: { buka: boolean; onTutup: () => void; pilihId: string; onPilih: (id: string, nama: string) => void }) {
  const daftar = useDaftarAnggota();
  const [cari, setCari] = useState('');
  const [dipilih, setDipilih] = useState(pilihId);
  const kata = cari.trim().toLowerCase();
  const kandidat = useMemo(
    () => (daftar.data?.items ?? []).filter((m) => m.role === 'ANGGOTA' && m.status === 'ACTIVE').filter((m) => !kata || m.user.name.toLowerCase().includes(kata) || (m.memberCode ?? '').toLowerCase().includes(kata)),
    [daftar.data, kata]
  );
  const terpilih = (daftar.data?.items ?? []).find((m) => m.id === dipilih);
  return (
    <SheetBawah1 buka={buka} onTutup={onTutup} judul="Pilih anggota pemilik">
      <label className="flex h-[52px] items-center gap-2.5 rounded-r1-12 border-[1.5px] border-garis-kolom bg-kartu px-4 focus-within:ring-2 focus-within:ring-hutan-700">
        <Search className="h-6 w-6 shrink-0 text-tinta-500" aria-hidden="true" />
        <span className="sr-only">Cari nama atau kode anggota</span>
        <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari nama atau kode anggota" className="h-full min-w-0 flex-1 bg-transparent text-base text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none" />
      </label>
      <div className="flex max-h-[40dvh] flex-col gap-2 overflow-y-auto" role="radiogroup" aria-label="Anggota">
        {daftar.isLoading ? (
          <MemuatBaris1 jumlah={3} tinggi={68} label="Memuat anggota" />
        ) : daftar.isError ? (
          <KeadaanGagal1 judul="Anggota belum bisa dimuat" keterangan="Periksa koneksi internet, lalu coba lagi." onCobaLagi={() => void daftar.refetch()} />
        ) : kandidat.length === 0 ? (
          <p className="py-6 text-center text-sm text-tinta-500">{kata ? 'Tidak ada anggota yang cocok.' : 'Belum ada anggota aktif.'}</p>
        ) : (
          kandidat.map((m) => {
            const aktif = m.id === dipilih;
            return (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={aktif}
                onClick={() => setDipilih(m.id)}
                className={cn('flex min-h-[68px] items-center gap-3 rounded-r1-16 border px-3 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700', aktif ? 'border-daun-600 bg-daun-100' : 'border-pasir-200 bg-kartu')}
              >
                <AvatarInisial1 nama={m.user.name} ukuran={40} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-bold text-tinta-900">{m.user.name}</span>
                  <span className="block truncate text-sm text-tinta-500">
                    {m.memberCode ?? 'Tanpa kode'}
                    {typeof m.points === 'number' ? ` · ${m.points.toLocaleString('id-ID')} pts` : ''}
                  </span>
                </span>
                {aktif ? <Check className="h-5 w-5 shrink-0 text-hutan-700" aria-hidden="true" /> : <Lencana1 varian="terverifikasi">Aktif</Lencana1>}
              </button>
            );
          })
        )}
      </div>
      <p className="text-sm text-tinta-500">Hanya anggota aktif yang bisa menjadi pemilik produk.</p>
      <div className="flex gap-3">
        <Tombol1 varian="garis" className="flex-1 px-4" onClick={onTutup}>
          Batal
        </Tombol1>
        <Tombol1 className="h-12 flex-1 px-4" disabled={!terpilih} onClick={() => terpilih && onPilih(terpilih.id, terpilih.user.name)}>
          {terpilih ? `Pilih ${terpilih.user.name.split(' ')[0]}` : 'Pilih'}
        </Tombol1>
      </div>
    </SheetBawah1>
  );
}

const STATUS_PILIHAN: { nilai: MarketProductStatus; label: string }[] = [
  { nilai: 'DRAFT', label: 'Draf' },
  { nilai: 'ACTIVE', label: 'Tayang' },
  { nilai: 'INACTIVE', label: 'Nonaktif' }
];

/** Tambah produk (125419, 126098, 132571) dan Ubah produk (126023). `id` kosong = tambah. */
export function ProdukFormStaf1({ id }: { id?: string }) {
  const router = useRouter();
  const api = useApi();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.role === 'PENGURUS' ? membership.komunitasId : undefined;
  const baru = !id;
  const { data: komunitas } = useKomunitasDetail(komunitasId);
  const satu = useManageProduct(komunitasId, id);
  const simpan = useSaveProduct(komunitasId);
  const ada = satu.data;

  const [nama, setNama] = useState<string | null>(null);
  const [deskripsi, setDeskripsi] = useState<string | null>(null);
  const [kategori, setKategori] = useState<MarketProductCategory | null>(null);
  const [satuan, setSatuan] = useState<string | null>(null);
  const [harga, setHarga] = useState<string | null>(null);
  // Audit M11/N7: tanda minus ditolak dengan pesan, bukan dibuang diam-diam.
  const [negatif, setNegatif] = useState<{ harga: boolean; stok: boolean }>({ harga: false, stok: false });
  const [stok, setStok] = useState('0');
  const [foto, setFoto] = useState<string | null>(null);
  const [status, setStatus] = useState<MarketProductStatus | null>(null);
  const [pemilik, setPemilik] = useState<MarketOwnerType>('KOMUNITAS');
  const [pemilikId, setPemilikId] = useState('');
  const [pemilikNama, setPemilikNama] = useState('');
  const [sheetPemilik, setSheetPemilik] = useState(false);
  const [mengunggah, setMengunggah] = useState(false);
  const [dicoba, setDicoba] = useState(false);
  // Galat pemilik baru tampil setelah Simpan ditekan dengan Anggota tanpa pemilik; memilih chip tidak boleh memicunya.
  const [pemilikDicoba, setPemilikDicoba] = useState(false);
  const [selesai, setSelesai] = useState(false);
  const [galatServer, setGalatServer] = useState<string | null>(null);
  const berkas = useRef<HTMLInputElement>(null);

  // Nilai awal dari server (mode ubah) tanpa efek: null = belum disentuh pengguna.
  const vNama = nama ?? ada?.name ?? '';
  const vDeskripsi = deskripsi ?? ada?.description ?? '';
  const vKategori = kategori ?? ada?.category ?? 'OLAHAN';
  const vSatuan = satuan ?? ada?.unit ?? '';
  const vHarga = harga ?? (ada ? String(ada.price) : '');
  const vFoto = foto ?? ada?.photoUrl ?? '';
  const vStatus = status ?? ada?.status ?? 'DRAFT';
  const ditangguhkan = !!komunitas?.suspendedAt;

  const galat = {
    nama: vNama.trim().length < 2 ? 'Nama produk minimal 2 karakter' : masalahTandaKurung(vNama),
    satuan: !vSatuan.trim() ? 'Satuan wajib diisi (mis. kg, botol)' : null,
    harga: !Number.isInteger(Number(vHarga)) || Number(vHarga) < 1 || Number(vHarga) > MAKS_HARGA || !vHarga ? 'Harga harus bilangan bulat rupiah, minimal 1' : null,
    stok: baru && (!Number.isInteger(Number(stok)) || Number(stok) < 0 || Number(stok) > MAKS_STOK) ? 'Stok awal harus bilangan bulat 0 atau lebih' : null,
    pemilik: baru && pemilik === 'ANGGOTA' && !pemilikId ? 'Pilih anggota pemilik produk' : null
  };
  const daftarGalat = Object.values(galat).filter((g): g is string => !!g);

  async function unggah(file: File) {
    const salah = periksaFoto(file);
    if (salah) {
      toast.error(salah);
      if (berkas.current) berkas.current.value = '';
      return;
    }
    setMengunggah(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('folder', 'market-products');
      const hasil = await api<{ url: string }>('/media/upload', { method: 'POST', body: fd });
      setFoto(hasil.url);
    } catch (e) {
      toast.error(pesan(e, 'Foto belum bisa diunggah. Pastikan berkas berupa gambar.'));
    } finally {
      setMengunggah(false);
      if (berkas.current) berkas.current.value = '';
    }
  }

  async function kirim(statusKirim: MarketProductStatus) {
    if (selesai || simpan.isPending) return;
    if (daftarGalat.length > 0) {
      setDicoba(true);
      setPemilikDicoba(!!galat.pemilik);
      return;
    }
    setGalatServer(null);
    const body: ProductInput & { id?: string } = {
      ...(baru ? {} : { id }),
      name: vNama.trim(),
      description: vDeskripsi.trim(),
      category: vKategori,
      unit: vSatuan.trim(),
      price: Number(vHarga),
      ...(baru ? { stock: Number(stok) } : {}),
      photoUrl: baru && !vFoto ? undefined : vFoto, // string kosong pada ubah = lepas foto
      status: statusKirim,
      ...(baru ? { ownerType: pemilik, ...(pemilik === 'ANGGOTA' ? { ownerMembershipId: pemilikId } : {}) } : {})
    };
    try {
      await simpan.mutateAsync(body);
      setSelesai(true);
      toast.success(statusKirim === 'ACTIVE' && ada?.status !== 'ACTIVE' ? 'Produk disetujui dan tayang' : baru ? 'Produk disimpan' : 'Perubahan produk disimpan');
      router.push('/app/pasar/kelola?tab=produk');
    } catch (e) {
      setGalatServer(pesan(e, 'Produk belum tersimpan. Coba lagi.'));
    }
  }

  if (!membership) return null;
  if (membership.role !== 'PENGURUS') return <TanpaHak judul={baru ? 'Produk baru' : 'Ubah produk'} />;
  const kembali = () => router.push(baru ? '/app/pasar/kelola?tab=produk' : `/app/pasar/kelola/produk/${id}`);
  const tampilGalat = dicoba;
  const galatRingkas = daftarGalat.filter((g) => g !== galat.pemilik || pemilikDicoba);
  const sibuk = simpan.isPending || mengunggah || selesai;
  const nonaktifSimpan = sibuk || ditangguhkan;

  return (
    <div className="pb-48">
      <AppBarDetail1 judul={baru ? 'Produk baru' : 'Ubah produk'} onKembali={kembali} />
      <div className="flex flex-col gap-4 px-4 pt-2">
        {ditangguhkan ? <Banner1 varian="peringatan" judul="Pasar sementara dihentikan">Komunitas ini sedang ditangguhkan sehingga aktivitas Pasar sementara dihentikan.</Banner1> : null}
        {!baru && satu.isLoading ? <MemuatBaris1 jumlah={3} tinggi={96} label="Memuat produk" /> : null}
        {!baru && satu.isError && !ada ? (
          satu.error instanceof ApiError && satu.error.status === 404 ? (
            <KeadaanKosong1 judul="Produk tidak ditemukan" keterangan="Produk ini tidak ada di komunitas Anda." />
          ) : (
            <KeadaanGagal1 judul="Produk belum bisa dimuat" keterangan="Periksa koneksi internet, lalu coba lagi." onCobaLagi={() => void satu.refetch()} />
          )
        ) : null}
        {baru || ada ? (
          <>
            {galatServer ? <Banner1 varian="galat">{galatServer}</Banner1> : null}
            <Kolom id="pr-nama" label="Nama produk" galat={tampilGalat ? galat.nama : null} bantuan="Minimal 2 karakter.">
              <input id="pr-nama" maxLength={120} value={vNama} placeholder="Mis. kompos cair 1 liter" aria-invalid={tampilGalat && !!galat.nama} onChange={(e) => setNama(e.target.value)} className={cn(kelasKotak, 'h-[52px]', tampilGalat && galat.nama && 'border-bahaya-600 bg-bahaya-50')} />
            </Kolom>
            <Kolom id="pr-deskripsi" label="Deskripsi (opsional)">
              <textarea id="pr-deskripsi" maxLength={1000} rows={3} value={vDeskripsi} placeholder="Bahan, ukuran, cara pakai" onChange={(e) => setDeskripsi(e.target.value)} className={cn(kelasKotak, 'min-h-24 resize-none py-3.5')} />
            </Kolom>
            <div className="flex flex-col gap-2" role="group" aria-label="Kategori">
              <span className="text-sm font-semibold text-tinta-900">Kategori</span>
              <div className="flex flex-wrap gap-1.5">
                {MARKET_CATEGORIES.map((c) => (
                  <Chip1 key={c} aktif={vKategori === c} onClick={() => setKategori(c)}>
                    {CATEGORY_LABEL[c]}
                  </Chip1>
                ))}
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Kolom id="pr-satuan" label="Satuan" galat={tampilGalat ? galat.satuan : null}>
                <input id="pr-satuan" maxLength={20} value={vSatuan} placeholder="kg, botol, pcs" aria-invalid={tampilGalat && !!galat.satuan} onChange={(e) => setSatuan(e.target.value)} className={cn(kelasKotak, 'h-[52px]', tampilGalat && galat.satuan && 'border-bahaya-600 bg-bahaya-50')} />
              </Kolom>
              <Kolom id="pr-harga" label="Harga satuan (Rp)" galat={negatif.harga ? PESAN_ANGKA_NEGATIF : tampilGalat ? galat.harga : null}>
                <input
                  id="pr-harga"
                  inputMode="numeric"
                  value={vHarga ? Number(vHarga).toLocaleString('id-ID') : ''}
                  placeholder="0"
                  aria-invalid={tampilGalat && !!galat.harga}
                  onChange={(e) => {
                    const h = saringBulat(e.target.value);
                    setHarga(h.nilai.slice(0, 9));
                    setNegatif((n) => ({ ...n, harga: h.negatif }));
                  }}
                  className={cn(kelasKotak, 'h-[52px]', tampilGalat && galat.harga && 'border-bahaya-600 bg-bahaya-50')}
                />
              </Kolom>
            </div>
            {baru ? (
              <Kolom id="pr-stok" label="Stok awal" galat={negatif.stok ? PESAN_ANGKA_NEGATIF : tampilGalat ? galat.stok : null} bantuan="Setelah tersimpan, stok hanya diubah lewat Kurangi atau Tambah (selisih).">
                <input id="pr-stok" inputMode="numeric" value={stok} onChange={(e) => {
                    const h = saringBulat(e.target.value);
                    setStok(h.nilai.slice(0, 7));
                    setNegatif((n) => ({ ...n, stok: h.negatif }));
                  }} className={cn(kelasKotak, 'h-[52px]')} />
              </Kolom>
            ) : (
              <Kolom id="pr-stok" label="Stok" bantuan="Ubah dari daftar produk dengan Kurangi atau Tambah.">
                <input id="pr-stok" readOnly disabled value={`${ada?.stock ?? 0} ${ada?.unit ?? ''}`} className={cn(kelasKotak, 'h-[52px]')} />
              </Kolom>
            )}
            <div className="flex flex-col gap-2">
              <span className="text-sm font-semibold text-tinta-900">Foto produk (opsional)</span>
              <div className="flex items-center gap-3">
                <FotoProduk url={vFoto || null} nama={vNama || 'Foto produk'} ukuran={80} />
                <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
                  <input ref={berkas} type="file" accept="image/jpeg,image/png,image/gif,image/webp" className="sr-only" aria-label="Pilih berkas foto produk" tabIndex={-1} onChange={(e) => e.target.files?.[0] && void unggah(e.target.files[0])} />
                  <Tombol1 varian="garis" className="w-auto" disabled={mengunggah} onClick={() => berkas.current?.click()}>
                    {mengunggah ? 'Mengunggah...' : vFoto ? 'Ganti foto' : 'Unggah foto'}
                  </Tombol1>
                  <p className="text-sm text-tinta-500">JPG, PNG, GIF, atau WEBP</p>
                  {vFoto ? (
                    <button type="button" onClick={() => setFoto('')} className="inline-flex min-h-11 items-center text-sm font-bold text-bahaya-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
                      Hapus foto
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
            <div className="flex flex-col gap-2" role="group" aria-label="Pemilik produk">
              <span className="text-sm font-semibold text-tinta-900">Pemilik produk</span>
              {baru ? (
                <>
                  <div className="flex flex-wrap gap-1.5">
                    <Chip1 aktif={pemilik === 'KOMUNITAS'} onClick={() => (setPemilik('KOMUNITAS'), setPemilikDicoba(false))}>
                      Komunitas
                    </Chip1>
                    <Chip1 aktif={pemilik === 'ANGGOTA'} onClick={() => (setPemilik('ANGGOTA'), setPemilikDicoba(false), setSheetPemilik(true))}>
                      Anggota
                    </Chip1>
                  </div>
                  {pemilik === 'ANGGOTA' ? (
                    <div className="flex flex-col gap-1.5">
                      <button type="button" onClick={() => setSheetPemilik(true)} className="flex min-h-12 items-center justify-between gap-2 rounded-r1-16 border border-pasir-200 bg-kartu px-4 text-left text-base text-tinta-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
                        <span className="min-w-0 truncate">{pemilikNama || 'Pilih anggota pemilik'}</span>
                        <span className="shrink-0 text-sm font-bold text-hutan-700">{pemilikId ? 'Ganti' : 'Pilih'}</span>
                      </button>
                      {pemilikDicoba && galat.pemilik ? (
                        <p role="alert" className="text-sm font-bold text-bahaya-600">
                          {galat.pemilik}
                        </p>
                      ) : (
                        <p className="text-sm text-tinta-500">Anggota yang dipilih mendapat pemberitahuan sebagai pemilik produk.</p>
                      )}
                    </div>
                  ) : null}
                </>
              ) : (
                <>
                  <div className="flex flex-wrap gap-1.5">
                    <Chip1 aktif disabled aria-disabled>
                      {ada?.ownerType === 'ANGGOTA' ? `Anggota${ada.ownerName ? `: ${ada.ownerName}` : ''}` : 'Komunitas'}
                    </Chip1>
                  </div>
                  <p className="text-sm text-tinta-500">Pemilik tidak bisa diubah setelah produk dibuat.</p>
                </>
              )}
            </div>
            {!baru ? (
              <div className="flex flex-col gap-2" role="group" aria-label="Status">
                <span className="text-sm font-semibold text-tinta-900">Status</span>
                <div className="flex flex-wrap gap-1.5">
                  {STATUS_PILIHAN.map((s) => (
                    <Chip1 key={s.nilai} aktif={vStatus === s.nilai} onClick={() => setStatus(s.nilai)}>
                      {s.label}
                    </Chip1>
                  ))}
                </div>
              </div>
            ) : null}
            {tampilGalat && galatRingkas.length > 0 ? (
              <div role="alert" className="rounded-r1-16 bg-bahaya-100 p-3.5 text-sm text-bahaya-600">
                <p className="font-bold">Yang perlu diperbaiki</p>
                <p className="whitespace-pre-line">{galatRingkas.map((g) => `• ${g}`).join('\n')}</p>
              </div>
            ) : null}
          </>
        ) : null}
      </div>
      {baru || ada ? (
        <AksiBawah1>
          <div className="flex w-full flex-col gap-2">
            <div className="flex gap-2.5">
              <Tombol1 varian="garis" className="w-[100px] shrink-0 px-2" onClick={kembali}>
                Batal
              </Tombol1>
              {baru || ada?.status === 'DRAFT' ? (
                <Tombol1 className="h-12 flex-1 px-2" disabled={nonaktifSimpan} onClick={() => void kirim('ACTIVE')}>
                  {simpan.isPending ? 'Menyimpan...' : 'Simpan dan tayangkan'}
                </Tombol1>
              ) : (
                <Tombol1 className="h-12 flex-1 px-2" disabled={nonaktifSimpan} onClick={() => void kirim(vStatus)}>
                  {simpan.isPending ? 'Menyimpan...' : 'Simpan perubahan'}
                </Tombol1>
              )}
            </div>
            {baru || ada?.status === 'DRAFT' ? (
              <Tombol1 varian="teks" disabled={nonaktifSimpan} onClick={() => void kirim('DRAFT')}>
                {baru ? 'Simpan sebagai draf' : 'Simpan perubahan'}
              </Tombol1>
            ) : null}
          </div>
        </AksiBawah1>
      ) : null}
      {baru ? (
        <PilihPemilikSheet
          buka={sheetPemilik}
          onTutup={() => setSheetPemilik(false)}
          pilihId={pemilikId}
          onPilih={(mid, mnama) => {
            setPemilikId(mid);
            setPemilikNama(mnama);
            setSheetPemilik(false);
          }}
        />
      ) : null}
    </div>
  );
}

/** Penyesuaian stok 1.0 (126568, Stok kurang 126608): selisih bulat, atomik di BE (POST .../stock {delta}). */
function PenyesuaianStok1({ komunitasId, productId, stok, satuan, menunggu, dikunci }: { komunitasId: string; productId: string; stok: number; satuan: string; menunggu: number; dikunci: boolean }) {
  const [jumlah, setJumlah] = useState('1');
  const [minusJumlah, setMinusJumlah] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const ubah = useAdjustStock(komunitasId);
  const n = Number(jumlah);
  const sah = Number.isInteger(n) && n >= 1 && n <= MAKS_STOK;
  const kurangiTerlalu = sah && stok - n < 0;
  const tambahTerlalu = sah && stok + n > MAKS_STOK;
  const petunjuk = !sah ? 'Isi jumlah penyesuaian, minimal 1.' : kurangiTerlalu ? `Kurangi paling banyak ${stok} ${satuan} (sebanyak stok sekarang).` : tambahTerlalu ? `Stok paling banyak ${MAKS_STOK.toLocaleString('id-ID')} ${satuan}.` : null;
  async function terapkan(tanda: 1 | -1) {
    if (!sah) return;
    setGalat(null);
    try {
      const hasil = await ubah.mutateAsync({ id: productId, delta: tanda * n });
      toast.success(`Stok sekarang ${hasil.stock} ${satuan}`);
    } catch (e) {
      setGalat(pesan(e, 'Stok belum bisa diubah. Coba lagi.'));
    }
  }
  return (
    <div className="flex flex-col gap-3 rounded-r1-16 border border-pasir-200 bg-kartu p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm text-tinta-500">Stok sekarang</span>
        <span className="text-lg font-bold text-tinta-900">
          {stok} {satuan}
        </span>
      </div>
      {menunggu > 0 ? (
        <p className="text-sm font-bold text-kuning-900">
          Pesanan menunggu: {menunggu} {satuan}
        </p>
      ) : null}
      <div className="flex items-center gap-2">
        <Tombol1 varian="garis" className="flex-1 px-3" disabled={dikunci || !sah || kurangiTerlalu || ubah.isPending} onClick={() => void terapkan(-1)}>
          Kurangi
        </Tombol1>
        <input
          inputMode="numeric"
          aria-label="Jumlah penyesuaian stok"
          aria-invalid={!sah}
          value={jumlah}
          onChange={(e) => {
            const h = saringBulat(e.target.value);
            setJumlah(h.nilai.slice(0, 7));
            setMinusJumlah(h.negatif);
          }}
          className="h-12 w-[72px] shrink-0 rounded-r1-12 border-[1.5px] border-garis-kolom bg-kartu text-center text-base font-bold text-tinta-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
        />
        <Tombol1 className="h-12 flex-1 px-3" disabled={dikunci || !sah || tambahTerlalu || ubah.isPending} onClick={() => void terapkan(1)}>
          Tambah
        </Tombol1>
      </div>
      {minusJumlah ? (
        <p role="alert" className="text-sm font-bold text-bahaya-600">
          {PESAN_ANGKA_NEGATIF} Untuk mengurangi stok pakai tombol Kurangi.
        </p>
      ) : galat ? (
        <p role="alert" className="text-sm font-bold text-bahaya-600">
          {galat}
        </p>
      ) : petunjuk ? (
        <p role="status" className="text-sm font-bold text-bahaya-600">
          {petunjuk}
        </p>
      ) : (
        <p className="text-sm text-tinta-500">Stok diubah dengan selisih, bukan diganti angka baru.</p>
      )}
    </div>
  );
}

/** Detail produk (126534): foto, nama, harga, status, rincian, penyesuaian stok; Aksi bawah "Ubah produk". */
export function ProdukDetailStaf1({ id }: { id: string }) {
  const router = useRouter();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.role === 'PENGURUS' ? membership.komunitasId : undefined;
  const { data: komunitas } = useKomunitasDetail(komunitasId);
  const { data: p, isLoading, isError, error, refetch } = useManageProduct(komunitasId, id);
  if (!membership) return null;
  if (membership.role !== 'PENGURUS') return <TanpaHak judul="Detail produk" />;
  const ditangguhkan = !!komunitas?.suspendedAt;
  const baris: { label: string; nilai: string }[] = p
    ? [
        { label: 'Kategori', nilai: CATEGORY_LABEL[p.category] },
        { label: 'Pemilik', nilai: p.ownerType === 'ANGGOTA' ? (p.ownerName ?? 'Anggota') : 'Komunitas' },
        { label: 'Satuan', nilai: p.unit },
        ...(p.fromProcessing ? [{ label: 'Asal', nilai: 'Dari olahan' }] : []),
        ...(p.description ? [{ label: 'Deskripsi', nilai: p.description }] : [])
      ]
    : [];
  return (
    <div className={p ? 'pb-28' : 'pb-8'}>
      <AppBarDetail1 judul="Detail produk" onKembali={() => router.push('/app/pasar/kelola?tab=produk')} />
      <div className="flex flex-col gap-4 px-4">
        {isLoading ? <MemuatBaris1 jumlah={3} tinggi={110} label="Memuat produk" /> : null}
        {isError && !p ? (
          error instanceof ApiError && error.status === 404 ? (
            <KeadaanKosong1 judul="Produk tidak ditemukan" keterangan="Produk ini tidak ada di komunitas Anda." />
          ) : (
            <KeadaanGagal1 judul="Produk belum bisa dimuat" keterangan="Periksa koneksi internet, lalu coba lagi." onCobaLagi={() => void refetch()} />
          )
        ) : null}
        {ditangguhkan ? <Banner1 varian="peringatan" judul="Pasar sementara dihentikan">Komunitas ini sedang ditangguhkan sehingga aktivitas Pasar sementara dihentikan.</Banner1> : null}
        {p && komunitasId ? (
          <>
            {p.photoUrl ? (
              <Image src={p.photoUrl} alt={p.name} width={358} height={140} unoptimized className="h-[140px] w-full rounded-r1-16 object-cover" />
            ) : (
              <span aria-hidden="true" className="flex h-[140px] w-full items-center justify-center rounded-r1-16 bg-daun-100 text-hutan-700">
                <Leaf className="h-8 w-8" />
              </span>
            )}
            <div className="flex flex-col gap-1.5">
              <h2 className="break-words text-xl font-bold text-tinta-900">{p.name}</h2>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-base font-bold text-hutan-700">
                  {rupiah1(p.price)} / {p.unit}
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {p.fromProcessing ? <Lencana1 className="bg-limau-100 text-limau-900">Dari olahan</Lencana1> : null}
                  <Lencana1 varian={p.status === 'ACTIVE' ? 'terverifikasi' : p.status === 'DRAFT' ? 'menunggu' : 'netral'}>{p.status === 'DRAFT' ? 'Draf' : PRODUCT_STATUS_LABEL[p.status]}</Lencana1>
                </div>
              </div>
            </div>
            <dl className="flex flex-col rounded-r1-16 border border-pasir-200 bg-kartu px-3.5">
              {baris.map((b) => (
                <div key={b.label} className="flex items-start gap-3 border-b border-pasir-200 py-3 last:border-b-0">
                  <dt className="w-24 shrink-0 text-sm text-tinta-500">{b.label}</dt>
                  <dd className="min-w-0 flex-1 break-words text-base text-tinta-900">{b.nilai}</dd>
                </div>
              ))}
            </dl>
            <PenyesuaianStok1 komunitasId={komunitasId} productId={p.id} stok={p.stock} satuan={p.unit} menunggu={p.pendingOrderQty ?? 0} dikunci={ditangguhkan} />
          </>
        ) : null}
      </div>
      {p ? (
        <AksiBawah1>
          <Tombol1 disabled={ditangguhkan} onClick={() => router.push(`/app/pasar/kelola/produk/${p.id}/ubah`)}>
            Ubah produk
          </Tombol1>
        </AksiBawah1>
      ) : null}
    </div>
  );
}
