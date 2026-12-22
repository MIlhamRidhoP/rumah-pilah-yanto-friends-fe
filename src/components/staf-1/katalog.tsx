'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronRight, LineChart, Search } from 'lucide-react';
import { toast } from 'sonner';
import { NoKomunitasNotice } from '@/components/app-shell/no-komunitas-notice';
import { kelasIsian1, kelasLabel1, rupiah1 } from '@/components/anggota-1/umum';
import { AksiBawah1, AppBarDetail1 } from '@/components/pwa-1/koreksi';
import { picuCentangSukses1 } from '@/components/pwa-1/centang-sukses';
import { LencanaKode1 } from '@/components/pwa-1/catat';
import { Banner1, Chip1, KeadaanGagal1, KeadaanKosong1, Lencana1, MemuatBaris1, TabSub1, Tombol1 } from '@/components/pwa-1/elemen';
import { DialogKonfirmasi1, SheetBawah1 } from '@/components/pwa-1/sheet';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { usePointRules } from '@/hooks/use-point-rules';
import { ApiError } from '@/lib/api-client';
import { PESAN_ANGKA_NEGATIF, PESAN_HARGA_NOL, saringBulat } from '@/lib/angka';
import { CATALOG_CATEGORY_LABEL } from '@/lib/labels';
import { cn } from '@/lib/utils';
import { catalogCategoriesForFacilities, type CatalogScheduledPrice, type PaginatedData, type WasteCatalogItemSummary } from '@green-community/types';
import { tanggalLokal1 } from './umum';

/*
 * Katalog dan harga staf 1.0 (Pengurus 1.0 section 18: Daftar Aktif 112075, Nonaktif 113306, Detail jenis 112269, Ubah harga 112696,
 * Riwayat harga 112934, Tambah jenis 114119, Ubah jenis 114344, konfirmasi 112324/113828/112530, Tanpa hak (Petugas) 114010, keadaan 113570/113656/113742).
 * Data dan payload SAMA dengan layar lama (DaftarHargaLama): GET /waste-catalog, POST /waste-catalog, PATCH /waste-catalog/:id,
 * PATCH /waste-catalog/:id/price {price, effectiveFrom?} (tahap 5: tanggal "Berlaku mulai", frame 251121; tanggal masa depan = jadwal, respons memuat scheduledPrice),
 * DELETE /waste-catalog/:id/price-schedule (batalkan jadwal), GET /waste-catalog/:id/price-history (riwayat dengan changedByName dan `scheduled`, frame 251200).
 * Tambahan: DELETE /waste-catalog/:id (hanya usageCount 0, S8) dan PATCH {status:'ACTIVE'} (BE sudah ada). Satuan hanya bisa diubah bila usageCount 0 (BE 409 bila terpakai).
 */

/** Item katalog dari GET /waste-catalog (tahap 5): + jumlah setoran yang memakai jenis dan jadwal harga aktif. */
type ItemKatalog = WasteCatalogItemSummary & { usageCount?: number; scheduledPrice?: CatalogScheduledPrice | null };
interface BarisRiwayatHarga {
  id: string;
  /** Harga LAMA yang diganti pada effectiveDate. */
  price: number | null;
  effectiveDate: string;
  changedByName: string | null;
}
interface RiwayatHarga {
  items: BarisRiwayatHarga[];
  total: number;
  scheduled: CatalogScheduledPrice | null;
}

const KATEGORI_URUT = ['BESI', 'ELEKTRONIK', 'KACA', 'KERTAS', 'LOGAM', 'ORGANIK', 'PLASTIK', 'SENG_KAWAT', 'LAIN'];
const SATUAN_LABEL: Record<string, string> = { KG: 'Kilogram (kg)', PCS: 'Buah (pcs)' };
const SATUAN_TERKUNCI = 'Satuan tidak bisa diubah karena jenis ini sudah dipakai setoran. Buat jenis baru.';

type Layar = { nama: 'daftar' } | { nama: 'detail'; id: string } | { nama: 'form'; id?: string } | { nama: 'riwayat'; id: string };

function ada(i: ItemKatalog): boolean {
  return i.status !== 'PENDING' && i.currentPrice !== null && Number.isFinite(Number(i.currentPrice));
}

function hargaTeks(i: ItemKatalog): string {
  return `${rupiah1(Number(i.currentPrice))} / ${i.uom === 'PCS' ? 'pcs' : 'kg'}`;
}

function poinTeks(i: ItemKatalog, poinPerKg: number): string {
  return i.uom === 'PCS' ? 'Tanpa poin per kg' : `${poinPerKg.toLocaleString('id-ID')} pts / kg`;
}

function tanggalHarga(iso: string): string {
  return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Tanggal "11 Des 2026" dari kunci YYYY-MM-DD atau ISO. */
function tglPanjang(v: string): string {
  return new Date(v.length === 10 ? `${v}T00:00:00` : v).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

function pesanGalat(e: unknown, bawaan: string): string {
  return e instanceof ApiError ? e.message : bawaan;
}

/** Baris / Katalog (node 112051): kartu putih radius 16, padding 14, gap 8; kode, nama, lencana status; meta; harga dan poin. */
function BarisKatalog1({ item, poinPerKg, onKlik }: { item: ItemKatalog; poinPerKg: number; onKlik?: () => void }) {
  const arsip = item.status === 'ARCHIVED';
  const punyaHarga = ada(item);
  const isi = (
    <>
      <span className="flex items-center gap-2.5">
        <LencanaKode1 kode={item.sku} />
        <span className="min-w-0 flex-1 text-base font-bold text-tinta-900">{item.name}</span>
        {arsip ? <Lencana1>Nonaktif</Lencana1> : !punyaHarga ? <Lencana1 varian="menunggu">Belum ada harga</Lencana1> : null}
        {onKlik ? <ChevronRight className="h-5 w-5 shrink-0 text-tinta-500" aria-hidden="true" /> : null}
      </span>
      <span className="text-sm text-tinta-500">
        {CATALOG_CATEGORY_LABEL[item.category] ?? item.category} · {item.uom === 'PCS' ? 'pcs' : 'kg'}
      </span>
      {arsip ? (
        <span className="text-sm text-tinta-500">{punyaHarga ? `Harga terakhir ${hargaTeks(item)}` : 'Belum pernah diberi harga'}</span>
      ) : punyaHarga ? (
        <span className="flex items-center justify-between gap-2">
          <span className="text-base font-bold text-hutan-700">{hargaTeks(item)}</span>
          <span className="text-sm text-tinta-500">{poinTeks(item, poinPerKg)}</span>
        </span>
      ) : null}
    </>
  );
  const kelas = 'flex w-full flex-col gap-2 rounded-r1-16 border border-pasir-200 bg-kartu p-3.5 text-left';
  return onKlik ? (
    <button type="button" onClick={onKlik} className={cn(kelas, 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700')}>
      {isi}
    </button>
  ) : (
    <div className={kelas}>{isi}</div>
  );
}

function Kolom1({ label, bantuan, galat, children, htmlFor }: { label: string; bantuan?: string; galat?: string | null; children: React.ReactNode; htmlFor?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className={kelasLabel1}>
        {label}
      </label>
      {children}
      {galat ? (
        <p role="alert" className="text-sm font-semibold text-bahaya-600">
          {galat}
        </p>
      ) : bantuan ? (
        <p className="text-sm text-tinta-500">{bantuan}</p>
      ) : null}
    </div>
  );
}

/** Daftar Harga untuk PETUGAS (hanya lihat, frame 114010) dan PENGURUS (kelola katalog dan harga). */
export function DaftarHargaStaf1() {
  const api = useApi();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  const pengurus = membership?.role === 'PENGURUS';
  const { data: komunitas } = useKomunitasDetail(komunitasId);
  const { pointsPerKg } = usePointRules();
  const [layar, setLayar] = useState<Layar>({ nama: 'daftar' });
  const [tab, setTab] = useState<'aktif' | 'nonaktif'>('aktif');
  const [cari, setCari] = useState('');
  const [kategori, setKategori] = useState('');

  const daftar = useQuery({
    queryKey: ['waste-catalog', komunitasId, 'staf-1'],
    queryFn: () => api<PaginatedData<ItemKatalog>>('/waste-catalog', { query: { komunitasId, pageSize: 100 } }),
    enabled: !!komunitasId,
    retry: 1
  });
  // R-5: BE menyembunyikan jenis NONAKTIF (ARCHIVED) dari daftar bawaan; staf mengambilnya lewat ?status=ARCHIVED supaya tab Nonaktif dan
  // layar detail (termasuk setelah menonaktifkan) menemukan jenisnya dan menawarkan "Aktifkan kembali". Hanya Pengurus yang membuka layar ini.
  const daftarNonaktif = useQuery({
    queryKey: ['waste-catalog', komunitasId, 'staf-1', 'nonaktif'],
    queryFn: () => api<PaginatedData<ItemKatalog>>('/waste-catalog', { query: { komunitasId, status: 'ARCHIVED', pageSize: 100 } }),
    enabled: !!komunitasId && pengurus,
    retry: 1
  });
  const semua = useMemo(() => {
    const aktif = daftar.data?.items ?? [];
    const ids = new Set(aktif.map((i) => i.id));
    return [...aktif, ...(daftarNonaktif.data?.items ?? []).filter((i) => !ids.has(i.id))];
  }, [daftar.data, daftarNonaktif.data]);
  const aktifSemua = useMemo(() => semua.filter((i) => i.status !== 'ARCHIVED'), [semua]);
  const nonaktifSemua = useMemo(() => semua.filter((i) => i.status === 'ARCHIVED'), [semua]);
  const kategoriDimiliki = useMemo(() => KATEGORI_URUT.filter((k) => semua.some((i) => i.category === k)), [semua]);
  const kategoriBuat = useMemo(() => {
    const boleh = new Set<string>(catalogCategoriesForFacilities(komunitas?.facilities ?? []));
    return KATEGORI_URUT.filter((k) => boleh.has(k));
  }, [komunitas?.facilities]);

  const [galat, setGalat] = useState<string | null>(null);
  const [sheetHarga, setSheetHarga] = useState(false);
  const [hargaBaru, setHargaBaru] = useState('');
  const [minusHargaBaru, setMinusHargaBaru] = useState(false);
  const [berlakuMulai, setBerlakuMulai] = useState(tanggalLokal1());
  const [konfirmasi, setKonfirmasi] = useState<null | 'nonaktif' | 'aktif' | 'hapus' | 'batal-jadwal'>(null);
  const [form, setForm] = useState({ sku: '', name: '', category: '', uom: 'KG', currentPrice: '' });
  const [minusHargaAwal, setMinusHargaAwal] = useState(false);

  const sasaranId = layar.nama === 'detail' || layar.nama === 'riwayat' ? layar.id : layar.nama === 'form' ? layar.id : undefined;
  const sasaranDariDaftar = sasaranId ? semua.find((i) => i.id === sasaranId) : undefined;
  // R-5: bila jenis belum ada di kedua daftar (mis. baru dinonaktifkan, daftar belum dimuat ulang), ambil langsung GET /waste-catalog/:id.
  const sasaranLangsung = useQuery({
    queryKey: ['waste-catalog', komunitasId, 'staf-1', 'item', sasaranId],
    queryFn: () => api<ItemKatalog>(`/waste-catalog/${sasaranId}`),
    enabled: !!sasaranId && pengurus && !sasaranDariDaftar && !daftar.isLoading && !daftarNonaktif.isLoading,
    retry: false
  });
  const sasaran = sasaranDariDaftar ?? sasaranLangsung.data;

  const timeline = useQuery({
    queryKey: ['waste-catalog-riwayat-staf-1', sasaranId],
    queryFn: () => api<RiwayatHarga>(`/waste-catalog/${sasaranId}/price-history`, { query: { page: 1, pageSize: 50 } }),
    enabled: !!sasaranId && pengurus && (layar.nama === 'detail' || layar.nama === 'riwayat')
  });

  const segarkan = () => {
    void queryClient.invalidateQueries({ queryKey: ['waste-catalog'] });
    void queryClient.invalidateQueries({ queryKey: ['waste-catalog-riwayat-staf-1'] });
  };

  // Payload sama dengan layar lama (DaftarHargaLama): POST /waste-catalog.
  const buat = useMutation({
    mutationFn: (body: Record<string, unknown>) => api('/waste-catalog', { method: 'POST', body }),
    onSuccess: () => {
      segarkan();
      toast.success('Item ditambahkan');
      setLayar({ nama: 'daftar' });
    },
    onError: (e) => setGalat(pesanGalat(e, 'Gagal menambahkan item'))
  });
  // PATCH /waste-catalog/:id {name, category} (EditCatalogItemDialog lama).
  const ubahItem = useMutation({
    mutationFn: ({ id, name, category, uom }: { id: string; name: string; category: string; uom?: string }) => api(`/waste-catalog/${id}`, { method: 'PATCH', body: { name, category, ...(uom ? { uom } : {}) } }),
    onSuccess: (_d, v) => {
      segarkan();
      toast.success('Item katalog diperbarui');
      setLayar({ nama: 'detail', id: v.id });
    },
    onError: (e) => setGalat(pesanGalat(e, 'Gagal memperbarui item'))
  });
  // PATCH /waste-catalog/:id/price {price, effectiveFrom?}: tanpa effectiveFrom/hari ini = langsung, masa depan = jadwal.
  const ubahHarga = useMutation({
    mutationFn: ({ id, price, effectiveFrom }: { id: string; price: number; effectiveFrom?: string }) => api(`/waste-catalog/${id}/price`, { method: 'PATCH', body: { price, ...(effectiveFrom ? { effectiveFrom } : {}) } }),
    onSuccess: (_d, v) => {
      segarkan();
      toast.success(v.effectiveFrom ? 'Perubahan harga dijadwalkan' : 'Harga diperbarui');
      picuCentangSukses1();
      setSheetHarga(false);
      setGalat(null);
    },
    onError: (e) => setGalat(pesanGalat(e, 'Gagal memperbarui harga'))
  });
  // PATCH /waste-catalog/:id {status} (layar lama memakai ARCHIVED; ACTIVE untuk Aktifkan kembali).
  const ubahStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'ARCHIVED' | 'ACTIVE' }) => api(`/waste-catalog/${id}`, { method: 'PATCH', body: { status } }),
    onSuccess: (_d, v) => {
      segarkan();
      toast.success(v.status === 'ARCHIVED' ? 'Item dinonaktifkan' : 'Item diaktifkan kembali');
      setKonfirmasi(null);
      setGalat(null);
    },
    onError: (e) => {
      setKonfirmasi(null);
      setGalat(pesanGalat(e, 'Gagal mengubah status item'));
    }
  });
  // DELETE /waste-catalog/:id/price-schedule (404 bila jadwal sudah tidak ada).
  const batalJadwal = useMutation({
    mutationFn: (id: string) => api(`/waste-catalog/${id}/price-schedule`, { method: 'DELETE' }),
    onSuccess: () => {
      segarkan();
      toast.success('Jadwal harga dibatalkan');
      setKonfirmasi(null);
      setGalat(null);
    },
    onError: (e) => {
      setKonfirmasi(null);
      setGalat(pesanGalat(e, 'Gagal membatalkan jadwal harga'));
    }
  });
  const hapus = useMutation({
    mutationFn: (id: string) => api(`/waste-catalog/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      segarkan();
      toast.success('Item dihapus');
      setKonfirmasi(null);
      setLayar({ nama: 'daftar' });
    },
    onError: (e) => {
      setKonfirmasi(null);
      setGalat(pesanGalat(e, 'Gagal menghapus item'));
    }
  });

  if (!membership) return <NoKomunitasNotice title="Daftar Harga" />;

  const bukaForm = (id?: string) => {
    const item = id ? semua.find((i) => i.id === id) : undefined;
    setForm({ sku: item?.sku ?? '', name: item?.name ?? '', category: item?.category ?? kategoriBuat[0] ?? '', uom: item?.uom ?? 'KG', currentPrice: '' });
    setGalat(null);
    setLayar({ nama: 'form', id });
  };

  const gagalMuat = daftar.isError && !daftar.data;
  const kembaliKeDaftar = () => {
    setGalat(null);
    setLayar({ nama: 'daftar' });
  };

  // ---------- Riwayat harga (112934) ----------
  if (pengurus && layar.nama === 'riwayat') {
    const baris = timeline.data?.items ?? [];
    const jadwal = timeline.data?.scheduled ?? null;
    const sekarang = sasaran && ada(sasaran) ? Number(sasaran.currentPrice) : null;
    // Baris riwayat menyimpan harga LAMA; harga barunya = harga lama baris yang lebih baru, atau harga sekarang untuk baris terbaru.
    const perubahan = baris.map((r, i) => ({ ...r, baru: i === 0 ? sekarang : baris[i - 1].price }));
    const teksSelisih = (dari: number | null, ke: number | null) => {
      if (dari === null || ke === null) return ke === null ? '' : `Harga awal ${rupiah1(ke)}`;
      const d = ke - dari;
      return `${rupiah1(dari)} ke ${rupiah1(ke)} (${d >= 0 ? '+' : '-'}${rupiah1(Math.abs(d))})`;
    };
    return (
      <div>
        <AppBarDetail1 judul="Riwayat harga" onKembali={() => setLayar({ nama: 'detail', id: layar.id })} />
        <div className="flex flex-col gap-3.5 px-4 pb-8">
          {sasaran ? (
            <div className="flex flex-col gap-1.5 rounded-r1-16 bg-kartu p-3.5">
              <span className="flex items-center gap-2.5">
                <LencanaKode1 kode={sasaran.sku} />
                <span className="text-base font-bold text-tinta-900">{sasaran.name}</span>
              </span>
              {ada(sasaran) ? <span className="text-sm font-bold text-hutan-700">Harga sekarang {hargaTeks(sasaran)}</span> : null}
            </div>
          ) : null}
          <h2 className="text-[17px] font-bold text-tinta-900">Perubahan harga</h2>
          {timeline.isLoading ? (
            <MemuatBaris1 jumlah={3} tinggi={72} label="Memuat riwayat harga" />
          ) : timeline.isError ? (
            <KeadaanGagal1 judul="Riwayat harga belum bisa dimuat" keterangan="Periksa koneksi internet, lalu coba lagi." onCobaLagi={() => void timeline.refetch()} />
          ) : perubahan.length === 0 && !jadwal ? (
            <KeadaanKosong1 judul="Belum ada perubahan harga" keterangan="Perubahan harga akan tercatat di sini setiap kali harga diubah." />
          ) : (
            <ol className="flex flex-col">
              {jadwal ? (
                <li className="flex gap-3">
                  <span aria-hidden="true" className="flex w-4 flex-col items-center">
                    <span className="mt-1.5 h-3 w-3 rounded-full bg-kuning-500" />
                    {perubahan.length > 0 ? <span className="w-0.5 flex-1 bg-krem-200" /> : null}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1 pb-4">
                    <Lencana1 varian="menunggu" className="w-fit">
                      Terjadwal · berlaku {tglPanjang(jadwal.effectiveFrom)}
                    </Lencana1>
                    <span className="text-sm text-tinta-500">Dijadwalkan {tglPanjang(jadwal.createdAt)}</span>
                    <span className="text-sm font-bold text-tinta-900">{teksSelisih(sekarang, jadwal.price)}</span>
                    {jadwal.createdByName ? <span className="text-sm text-tinta-500">oleh {jadwal.createdByName}</span> : null}
                  </span>
                </li>
              ) : null}
              {perubahan.map((p, i) => (
                <li key={p.id} className="flex gap-3">
                  <span aria-hidden="true" className="flex w-4 flex-col items-center">
                    <span className={cn('mt-1.5 h-3 w-3 rounded-full', i === 0 ? 'bg-daun-600' : 'bg-tinta-500')} />
                    {i < perubahan.length - 1 ? <span className="w-0.5 flex-1 bg-krem-200" /> : null}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1 pb-4">
                    {i === 0 ? (
                      <Lencana1 varian="terverifikasi" className="w-fit">
                        Berlaku sekarang
                      </Lencana1>
                    ) : null}
                    <span className="text-sm text-tinta-500">{tanggalHarga(p.effectiveDate)}</span>
                    <span className="text-sm font-bold text-tinta-900">{teksSelisih(p.price, p.baru)}</span>
                    {p.changedByName ? <span className="text-sm text-tinta-500">oleh {p.changedByName}</span> : null}
                  </span>
                </li>
              ))}
            </ol>
          )}
          <Banner1>Harga baru berlaku mulai tanggal yang dipilih. Setoran dinilai dengan harga pada tanggal timbangnya.</Banner1>
        </div>
      </div>
    );
  }

  // ---------- Tambah jenis (114119) dan Ubah jenis (114344) ----------
  if (pengurus && layar.nama === 'form') {
    const ubah = !!layar.id && !!sasaran;
    const hargaAwal = form.currentPrice ? Number(form.currentPrice) : undefined;
    // M6: harga yang diisi harus lebih dari Rp 0 (BE menolak 0; kosongkan bila belum ada harga).
    const hargaAwalNol = !!form.currentPrice && Number(form.currentPrice) < 1;
    const siap = !hargaAwalNol && (ubah ? form.name.trim().length > 0 && !!form.category : form.sku.trim().length > 0 && form.name.trim().length > 0 && !!form.category);
    const sibuk = buat.isPending || ubahItem.isPending;
    const pilihanKategori = ubah && sasaran && !kategoriBuat.includes(sasaran.category) ? [sasaran.category, ...kategoriBuat] : kategoriBuat;
    return (
      <div className="pb-24">
        <AppBarDetail1 judul={ubah ? 'Ubah jenis' : 'Tambah jenis'} onKembali={() => (ubah ? setLayar({ nama: 'detail', id: layar.id! }) : kembaliKeDaftar())} />
        <div className="flex flex-col gap-4 px-4">
          {galat ? <Banner1 varian="galat">{galat}</Banner1> : null}
          <Kolom1 label="Kode" htmlFor="kode-jenis" bantuan={ubah ? 'Kode tidak bisa diubah.' : 'Unik di komunitas Anda. Kode tidak bisa diubah setelah disimpan.'}>
            <input id="kode-jenis" value={form.sku} disabled={ubah} onChange={(e) => setForm((s) => ({ ...s, sku: e.target.value }))} placeholder="Kode jenis" className={kelasIsian1} />
          </Kolom1>
          <Kolom1 label="Nama jenis" htmlFor="nama-jenis">
            <input id="nama-jenis" value={form.name} onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))} placeholder="Nama jenis" className={kelasIsian1} />
          </Kolom1>
          <Kolom1 label="Kategori" htmlFor="kategori-jenis" bantuan="Hanya kategori yang fasilitasnya aktif di komunitas Anda.">
            <select id="kategori-jenis" value={form.category} onChange={(e) => setForm((s) => ({ ...s, category: e.target.value }))} className={kelasIsian1}>
              {pilihanKategori.length === 0 ? <option value="">Belum ada fasilitas aktif</option> : null}
              {pilihanKategori.map((k) => (
                <option key={k} value={k}>
                  {CATALOG_CATEGORY_LABEL[k] ?? k}
                </option>
              ))}
            </select>
          </Kolom1>
          {ubah ? (
            sasaran?.usageCount === 0 ? (
              <div className="flex flex-col gap-1.5">
                <span className={kelasLabel1}>Satuan</span>
                <div className="flex gap-2" role="group" aria-label="Satuan">
                  {(['KG', 'PCS'] as const).map((u) => (
                    <Chip1 key={u} aktif={form.uom === u} onClick={() => setForm((st) => ({ ...st, uom: u }))}>
                      {SATUAN_LABEL[u]}
                    </Chip1>
                  ))}
                </div>
                <p className="text-sm text-tinta-500">Satuan masih bisa diubah karena jenis ini belum dipakai setoran.</p>
              </div>
            ) : (
              <Kolom1 label="Satuan" bantuan={sasaran?.usageCount && sasaran.usageCount > 0 ? SATUAN_TERKUNCI : 'Satuan tidak bisa diubah setelah dipakai. Harga diubah lewat Ubah harga.'}>
                <p className="flex h-12 items-center rounded-r1-16 border border-pasir-200 bg-krem-200 px-4 text-[15px] text-tinta-700">{SATUAN_LABEL[form.uom] ?? form.uom}</p>
              </Kolom1>
            )
          ) : (
            <>
              <div className="flex flex-col gap-1.5">
                <span className={kelasLabel1}>Satuan</span>
                <div className="flex gap-2" role="group" aria-label="Satuan">
                  {(['KG', 'PCS'] as const).map((u) => (
                    <Chip1 key={u} aktif={form.uom === u} onClick={() => setForm((s) => ({ ...s, uom: u }))}>
                      {SATUAN_LABEL[u]}
                    </Chip1>
                  ))}
                </div>
              </div>
              <Kolom1 label={`Harga awal per ${form.uom === 'PCS' ? 'pcs' : 'kg'} (boleh dikosongkan)`} htmlFor="harga-awal" galat={minusHargaAwal ? PESAN_ANGKA_NEGATIF : hargaAwalNol ? PESAN_HARGA_NOL : null} bantuan="Tanpa harga, jenis menunggu harga dan belum bisa dipilih di Catat setoran.">
                <input
                  id="harga-awal"
                  inputMode="numeric"
                  value={form.currentPrice ? rupiah1(Number(form.currentPrice)) : ''}
                  onChange={(e) => {
                    const h = saringBulat(e.target.value);
                    setMinusHargaAwal(h.negatif);
                    setForm((s) => ({ ...s, currentPrice: h.nilai }));
                  }}
                  placeholder="Rp 0"
                  className={kelasIsian1}
                />
              </Kolom1>
            </>
          )}
        </div>
        <AksiBawah1>
          <Tombol1 varian="garis" className="flex-1 px-4" onClick={() => (ubah ? setLayar({ nama: 'detail', id: layar.id! }) : kembaliKeDaftar())}>
            Batal
          </Tombol1>
          <Tombol1
            className="flex-1 px-4"
            disabled={!siap || sibuk || !komunitasId}
            onClick={() => {
              setGalat(null);
              if (ubah && layar.id) ubahItem.mutate({ id: layar.id, name: form.name.trim(), category: form.category, ...(sasaran && form.uom !== sasaran.uom ? { uom: form.uom } : {}) });
              else
                buat.mutate({
                  komunitasId,
                  sku: form.sku.trim(),
                  name: form.name.trim(),
                  category: form.category,
                  uom: form.uom,
                  exampleHints: undefined,
                  currentPrice: hargaAwal
                });
            }}
          >
            {sibuk ? 'Menyimpan...' : ubah ? 'Simpan perubahan' : 'Simpan jenis'}
          </Tombol1>
        </AksiBawah1>
      </div>
    );
  }

  // ---------- Detail jenis (112269, 112696, 112324, 112530, 112476) ----------
  if (pengurus && layar.nama === 'detail') {
    if (!sasaran) {
      return (
        <div>
          <AppBarDetail1 judul="Detail jenis" onKembali={kembaliKeDaftar} />
          <div className="px-4">
            {daftar.isLoading || daftarNonaktif.isLoading || sasaranLangsung.isLoading ? <MemuatBaris1 jumlah={2} tinggi={110} label="Memuat jenis" /> : <KeadaanKosong1 judul="Jenis tidak ditemukan" keterangan="Jenis ini mungkin sudah dihapus." aksi={<Tombol1 onClick={kembaliKeDaftar}>Kembali ke daftar</Tombol1>} />}
          </div>
        </div>
      );
    }
    const arsip = sasaran.status === 'ARCHIVED';
    const punyaHarga = ada(sasaran);
    const jumlahPerubahan = timeline.data?.total ?? 0;
    const terjadwal = sasaran.scheduledPrice ?? null;
    const bolehHapus = sasaran.usageCount === 0;
    const mulaiBerlaku = timeline.data?.items[0]?.effectiveDate;
    const angkaBaru = Number(hargaBaru);
    const hargaBaruNol = hargaBaru !== '' && angkaBaru < 1;
    const selisih = punyaHarga ? angkaBaru - Number(sasaran.currentPrice) : 0;
    const hariIni = tanggalLokal1();
    const masaDepan = berlakuMulai > hariIni;
    const batasAtas = (() => {
      const d = new Date();
      d.setDate(d.getDate() + 366);
      return tanggalLokal1(d);
    })();
    const tanggalValid = !!berlakuMulai && berlakuMulai >= hariIni && berlakuMulai <= batasAtas;
    const persen = punyaHarga && Number(sasaran.currentPrice) > 0 ? (Math.abs(selisih) / Number(sasaran.currentPrice)) * 100 : 0;
    return (
      <div className="pb-8">
        <AppBarDetail1 judul="Detail jenis" onKembali={kembaliKeDaftar} />
        <div className="flex flex-col gap-3.5 px-4">
          {galat ? <Banner1 varian="galat">{galat}</Banner1> : null}
          <div className="flex flex-col gap-2.5 rounded-r1-16 border border-pasir-200 bg-kartu p-3.5">
            <span className="flex items-center gap-2.5">
              <LencanaKode1 kode={sasaran.sku} />
              <span className="min-w-0 flex-1 text-base font-bold text-tinta-900">{sasaran.name}</span>
              {arsip ? <Lencana1>Nonaktif</Lencana1> : punyaHarga ? <Lencana1 varian="terverifikasi">Aktif</Lencana1> : <Lencana1 varian="menunggu">Belum ada harga</Lencana1>}
            </span>
            <span className="flex justify-between text-sm">
              <span className="text-tinta-500">Kategori</span>
              <span className="font-bold text-tinta-900">{CATALOG_CATEGORY_LABEL[sasaran.category] ?? sasaran.category}</span>
            </span>
            <span className="flex justify-between text-sm">
              <span className="text-tinta-500">Satuan</span>
              <span className="font-bold text-tinta-900">{SATUAN_LABEL[sasaran.uom] ?? sasaran.uom}</span>
            </span>
          </div>
          <div className="flex flex-col gap-1 rounded-r1-16 bg-daun-100 p-3.5 text-hutan-900">
            <span className="text-sm">{arsip ? 'Harga terakhir' : 'Harga sekarang'}</span>
            <span className="text-[26px] font-bold leading-8">{punyaHarga ? hargaTeks(sasaran) : 'Belum ditetapkan'}</span>
            <span className="text-sm">{punyaHarga ? (sasaran.uom === 'PCS' ? 'Tanpa poin per kg' : `Setara ${pointsPerKg.toLocaleString('id-ID')} pts per kg`) : 'Belum bisa dipilih di Catat setoran'}</span>
            <span className="text-sm">{punyaHarga ? (mulaiBerlaku ? `Harga berlaku untuk setoran bertanggal timbang mulai ${new Date(mulaiBerlaku).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}. Setoran lama tidak berubah.` : 'Setoran dinilai dengan harga pada tanggal timbangnya. Setoran lama tidak berubah.') : 'Belum ada riwayat harga.'}</span>
          </div>
          {terjadwal ? (
            <div className="flex flex-col gap-2 rounded-r1-16 border border-kuning-300 bg-kuning-100 p-3.5 text-kuning-900">
              <span className="text-sm font-bold">Perubahan harga terjadwal</span>
              <span className="text-base font-bold">
                {rupiah1(terjadwal.price)} / {sasaran.uom === 'PCS' ? 'pcs' : 'kg'} mulai {tglPanjang(terjadwal.effectiveFrom)}
              </span>
              <span className="text-sm">Harga sekarang tetap berlaku sampai tanggal itu.{terjadwal.createdByName ? ` Dijadwalkan oleh ${terjadwal.createdByName}.` : ''}</span>
              <Tombol1 varian="garis" disabled={batalJadwal.isPending} onClick={() => setKonfirmasi('batal-jadwal')}>
                Batalkan jadwal
              </Tombol1>
            </div>
          ) : null}
          <button
            type="button"
            onClick={() => setLayar({ nama: 'riwayat', id: sasaran.id })}
            className="flex min-h-[56px] items-center gap-3 rounded-r1-16 bg-kartu p-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
          >
            <span aria-hidden="true" className="flex h-11 w-11 items-center justify-center rounded-full bg-daun-100 text-hutan-900">
              <LineChart className="h-5 w-5" />
            </span>
            <span className="flex-1 text-base font-bold text-tinta-900">Riwayat harga</span>
            <span className="text-sm text-tinta-500">{jumlahPerubahan > 0 ? `${jumlahPerubahan} perubahan` : 'Belum ada'}</span>
            <ChevronRight className="h-5 w-5 text-tinta-500" aria-hidden="true" />
          </button>
          {arsip ? (
            <Tombol1 disabled={ubahStatus.isPending} onClick={() => setKonfirmasi('aktif')}>
              Aktifkan kembali
            </Tombol1>
          ) : (
            <Tombol1
              onClick={() => {
                setGalat(null);
                setHargaBaru(punyaHarga ? String(Math.round(Number(sasaran.currentPrice))) : '');
                setBerlakuMulai(tanggalLokal1());
                setSheetHarga(true);
              }}
            >
              {punyaHarga ? 'Ubah harga' : 'Tetapkan harga'}
            </Tombol1>
          )}
          <Tombol1 varian="garis" onClick={() => bukaForm(sasaran.id)}>
            Ubah nama atau kategori
          </Tombol1>
          <h2 className="pt-1 text-sm font-bold text-tinta-900">Tindakan lain</h2>
          {!arsip ? (
            <Tombol1 varian="garis" onClick={() => setKonfirmasi('nonaktif')}>
              Nonaktifkan
            </Tombol1>
          ) : null}
          {bolehHapus ? (
            <Tombol1 varian="bahaya" onClick={() => setKonfirmasi('hapus')}>
              Hapus jenis
            </Tombol1>
          ) : (
            <Banner1>
              {sasaran.usageCount ? `Jenis ini sudah dipakai di ${sasaran.usageCount.toLocaleString('id-ID')} setoran, jadi tidak bisa dihapus. Nonaktifkan saja.` : 'Jenis yang sudah dipakai di setoran tidak bisa dihapus. Nonaktifkan saja.'}
            </Banner1>
          )}
        </div>

        <SheetBawah1 buka={sheetHarga} onTutup={() => setSheetHarga(false)} judul={`${punyaHarga ? 'Ubah' : 'Tetapkan'} harga ${sasaran.name}`}>
          {punyaHarga ? (
            <div className="flex justify-between text-sm">
              <span className="text-tinta-500">Harga sekarang</span>
              <span className="font-bold text-tinta-900">{hargaTeks(sasaran)}</span>
            </div>
          ) : null}
          <Kolom1 label={`Harga baru per ${sasaran.uom === 'PCS' ? 'pcs' : 'kg'}`} htmlFor="harga-baru" galat={minusHargaBaru ? PESAN_ANGKA_NEGATIF : hargaBaruNol ? PESAN_HARGA_NOL : null}>
            <input id="harga-baru" inputMode="numeric" value={hargaBaru ? rupiah1(angkaBaru) : ''} onChange={(e) => {
              const h = saringBulat(e.target.value);
              setMinusHargaBaru(h.negatif);
              setHargaBaru(h.nilai);
            }} placeholder="Rp 0" className={kelasIsian1} />
          </Kolom1>
          <Kolom1 label="Berlaku mulai" htmlFor="berlaku-mulai" bantuan="Setoran ditimbang sebelum tanggal ini tetap memakai harga lama.">
            <input id="berlaku-mulai" type="date" value={berlakuMulai} min={hariIni} max={batasAtas} onChange={(e) => setBerlakuMulai(e.target.value)} className={kelasIsian1} />
            {!tanggalValid ? <p role="alert" className="text-sm font-semibold text-bahaya-600">Pilih hari ini sampai 366 hari ke depan.</p> : null}
          </Kolom1>
          {punyaHarga && hargaBaru && selisih !== 0 ? (
            <div className="rounded-r1-16 bg-daun-100 p-3 text-sm text-hutan-900">
              <p className="font-bold">
                {selisih > 0 ? 'Naik' : 'Turun'} {rupiah1(Math.abs(selisih))} per {sasaran.uom === 'PCS' ? 'pcs' : 'kg'} ({persen.toLocaleString('id-ID', { maximumFractionDigits: 1 })}%)
              </p>
              <p>Berlaku untuk setoran bertanggal timbang mulai {tglPanjang(berlakuMulai || hariIni)}. Setoran yang sudah tercatat tidak berubah.</p>
            </div>
          ) : (
            <p className="rounded-r1-16 bg-daun-100 p-3 text-sm text-hutan-900">Berlaku untuk setoran bertanggal timbang mulai {tglPanjang(berlakuMulai || hariIni)}. Setoran yang sudah tercatat tidak berubah.</p>
          )}
          {galat ? <Banner1 varian="galat">{galat}</Banner1> : null}
          <div className="flex gap-3 pt-1">
            <Tombol1 varian="garis" className="flex-1 px-4" onClick={() => setSheetHarga(false)}>
              Batal
            </Tombol1>
            <Tombol1 className="flex-1 px-4" disabled={!hargaBaru || hargaBaruNol || !tanggalValid || ubahHarga.isPending} onClick={() => ubahHarga.mutate({ id: sasaran.id, price: Number(hargaBaru), ...(masaDepan ? { effectiveFrom: berlakuMulai } : {}) })}>
              {ubahHarga.isPending ? 'Menyimpan...' : masaDepan ? 'Jadwalkan harga' : 'Simpan harga'}
            </Tombol1>
          </div>
        </SheetBawah1>

        <DialogKonfirmasi1
          buka={konfirmasi === 'nonaktif'}
          onTutup={() => setKonfirmasi(null)}
          judul={`Nonaktifkan ${sasaran.name}?`}
          isi="Jenis tidak muncul lagi di Catat setoran dan Daftar Harga. Setoran lama tetap utuh. Anda bisa mengaktifkannya kembali."
          labelYa="Ya, nonaktifkan"
          labelBatal="Batal"
          sibuk={ubahStatus.isPending}
          onYa={() => ubahStatus.mutate({ id: sasaran.id, status: 'ARCHIVED' })}
        />
        <DialogKonfirmasi1
          buka={konfirmasi === 'aktif'}
          onTutup={() => setKonfirmasi(null)}
          judul={`Aktifkan kembali ${sasaran.name}?`}
          isi={`Jenis ini muncul lagi di Catat setoran dan Daftar Harga${punyaHarga ? ` dengan harga terakhir ${hargaTeks(sasaran)}` : ''}. Setoran lama tidak berubah.`}
          labelYa="Ya, aktifkan"
          labelBatal="Batal"
          sibuk={ubahStatus.isPending}
          onYa={() => ubahStatus.mutate({ id: sasaran.id, status: 'ACTIVE' })}
        />
        <DialogKonfirmasi1
          buka={konfirmasi === 'batal-jadwal'}
          onTutup={() => setKonfirmasi(null)}
          judul="Batalkan jadwal harga?"
          isi="Harga sekarang tetap berlaku dan perubahan terjadwal tidak akan dipakai."
          labelYa="Ya, batalkan jadwal"
          labelBatal="Kembali"
          sibuk={batalJadwal.isPending}
          onYa={() => batalJadwal.mutate(sasaran.id)}
        />
        <DialogKonfirmasi1
          buka={konfirmasi === 'hapus'}
          onTutup={() => setKonfirmasi(null)}
          judul={`Hapus ${sasaran.name}?`}
          isi="Jenis yang belum pernah dipakai pada setoran dihapus permanen, tidak bisa dibatalkan."
          labelYa="Ya, hapus"
          labelBatal="Batal"
          sibuk={hapus.isPending}
          onYa={() => hapus.mutate(sasaran.id)}
        />
      </div>
    );
  }

  // ---------- Daftar (112075, 113306, 114010 untuk Petugas, keadaan 113570/113656/113742/113484) ----------
  const dasar = pengurus ? (tab === 'aktif' ? aktifSemua : nonaktifSemua) : aktifSemua;
  const kata = cari.trim().toLowerCase();
  const tampil = dasar.filter((i) => (!kategori || i.category === kategori) && (!kata || i.sku.toLowerCase().includes(kata) || i.name.toLowerCase().includes(kata)));

  return (
    <div className={pengurus ? 'pb-28' : 'pb-8'}>
      <AppBarDetail1 judul={pengurus ? 'Katalog dan harga' : 'Daftar harga'} onKembali={() => router.back()} />
      <div className="flex flex-col gap-3 px-4">
        {!pengurus ? <Banner1>Anda hanya bisa melihat daftar harga. Hanya Pengurus yang bisa mengubah katalog dan harga.</Banner1> : null}
        {pengurus ? (
          <TabSub1
            label="Status jenis"
            nilai={tab}
            pilihan={[
              { id: 'aktif', label: `Aktif ${aktifSemua.length}` },
              { id: 'nonaktif', label: `Nonaktif ${nonaktifSemua.length}` }
            ]}
            onUbah={(t) => setTab(t)}
          />
        ) : null}
        <label className="flex h-[52px] items-center gap-2.5 rounded-[18px] border-[1.5px] border-pasir-200 bg-kartu px-4 focus-within:ring-2 focus-within:ring-hutan-700">
          <Search className="h-6 w-6 shrink-0 text-tinta-500" aria-hidden="true" />
          <span className="sr-only">Cari kode atau nama jenis</span>
          <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari kode atau nama jenis" className="min-w-0 flex-1 bg-transparent text-base text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none" />
        </label>
        {kategoriDimiliki.length > 1 ? (
          <div className="no-scrollbar flex gap-2 overflow-x-auto" role="group" aria-label="Kategori">
            <Chip1 aktif={kategori === ''} onClick={() => setKategori('')}>
              Semua
            </Chip1>
            {kategoriDimiliki.map((k) => (
              <Chip1 key={k} aktif={kategori === k} onClick={() => setKategori(k)}>
                {CATALOG_CATEGORY_LABEL[k] ?? k}
              </Chip1>
            ))}
          </div>
        ) : null}
        {pengurus && tab === 'nonaktif' ? <Banner1>Jenis nonaktif tidak muncul di Catat setoran dan Daftar Harga. Setoran lama tetap utuh.</Banner1> : null}
        {daftar.isLoading ? (
          <MemuatBaris1 jumlah={4} tinggi={107} label="Memuat katalog" />
        ) : gagalMuat ? (
          <KeadaanGagal1 judul="Katalog belum bisa dimuat" keterangan="Periksa koneksi internet, lalu coba lagi." onCobaLagi={() => void daftar.refetch()} />
        ) : tampil.length === 0 ? (
          <KeadaanKosong1
            judul={kata || kategori ? 'Jenis tidak ditemukan' : pengurus && tab === 'nonaktif' ? 'Tidak ada jenis nonaktif' : 'Belum ada jenis'}
            keterangan={kata || kategori ? 'Coba kata kunci atau kategori lain.' : pengurus && tab === 'aktif' ? 'Tambahkan jenis sampah pertama komunitas Anda.' : 'Daftar harga komunitas belum diisi.'}
          />
        ) : (
          <>
            <p className="text-sm text-tinta-500">
              {tampil.length} jenis {pengurus && tab === 'nonaktif' ? 'nonaktif' : 'aktif'}
            </p>
            {tampil.map((i) => (
              <BarisKatalog1 key={i.id} item={i} poinPerKg={pointsPerKg} onKlik={pengurus ? () => (setGalat(null), setLayar({ nama: 'detail', id: i.id })) : undefined} />
            ))}
          </>
        )}
      </div>
      {pengurus ? (
        <AksiBawah1>
          <Tombol1 disabled={kategoriBuat.length === 0} onClick={() => bukaForm()}>
            Tambah jenis
          </Tombol1>
        </AksiBawah1>
      ) : null}
    </div>
  );
}
