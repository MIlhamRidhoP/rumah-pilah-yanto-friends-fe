'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Check, ChevronRight, Hourglass, Leaf, Plus, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { AppBarDetail1, rupiah1, Saklar1 } from '@/components/anggota-1/umum';
import { AksiBawah1, AppBarDetail1 as AppBarDetailStaf1 } from '@/components/pwa-1/koreksi';
import { Banner1, Chip1, KeadaanGagal1, KeadaanKosong1, Lencana1, MemuatBaris1, TabSub1, Tombol1, type VarianLencana1 } from '@/components/pwa-1/elemen';
import { DialogAlasan1, DialogKonfirmasi1 } from '@/components/pwa-1/sheet';
import { DirectOrderDialog } from '@/components/pasar/direct-order-dialog';
import { CATEGORY_LABEL, ORDER_STATUS_LABEL, PRODUCT_STATUS_LABEL } from '@/components/pasar/labels';
import { ProductPhoto } from '@/components/pasar/product-card';
import { WaButton } from '@/components/pasar/wa-button';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useKomunitasDetail } from '@/hooks/use-komunitas-detail';
import { useChangeOrderStatus, useManageOrders, useManageOrdersSummary, useManageProducts, useMarketOrder, useSaveProduct } from '@/hooks/use-market';
import { ApiError } from '@/lib/api-client';
import { formatDateTime, formatNumber, formatRupiah, waitingSinceLabel } from '@/lib/format';
import type { MarketManageOrderItem, MarketOrdersMonthSummary, MarketOrderStatus, MarketProductManage, MarketProductStatus } from '@green-community/types';

/*
 * Kelola Pasar staf 1.0 (Pengurus 1.0 section 25: Pesanan Baru 126668, Diproses 127082, Selesai 127156, Dibatalkan 127230, Produk Semua 124885,
 * Detail pesanan Baru 128012/Diproses 128323, Terima 128408, Tolak alasan 128465, Selesaikan 128522, Batalkan 132481, Tanpa hak (Petugas) 129090,
 * Gagal 129052, Kosong 129015, Memuat 128968). BE hanya mengizinkan PENGURUS mengelola Pasar (market-access.ts).
 * Payload sama dengan layar lama: PATCH /market/orders/:id/status {status, reason}, POST manage/orders (DirectOrderDialog dipindah tanpa perubahan),
 * stok lewat StockAdjuster lama (POST manage/products/:id/stock {delta}).
 */

type Tab = 'pesanan' | 'produk';
type SubPesanan = 'baru' | 'diproses' | 'selesai' | 'batal';

const VARIAN_STATUS: Record<MarketOrderStatus, VarianLencana1> = {
  PENDING: 'menunggu',
  CONFIRMED: 'netral',
  COMPLETED: 'terverifikasi',
  REJECTED: 'ditolak',
  CANCELLED: 'netral'
};

const FILTER_PRODUK: { label: string; value: MarketProductStatus | undefined }[] = [
  { label: 'Semua', value: undefined },
  { label: 'Tayang', value: 'ACTIVE' },
  { label: 'Draf', value: 'DRAFT' },
  { label: 'Nonaktif', value: 'INACTIVE' }
];

function pesanGalat(e: unknown, bawaan: string): string {
  return e instanceof ApiError ? e.message : bawaan;
}

function TanpaHak1({ judul }: { judul: string }) {
  return (
    <div>
      <AppBarDetail1 judul={judul} />
      <div className="px-5">
        <KeadaanKosong1 judul="Layar ini untuk Pengurus" keterangan="Hanya Pengurus yang bisa mengelola Pasar komunitas." />
      </div>
    </div>
  );
}

type Aksi = { tipe: 'terima' | 'tolak' | 'selesai' | 'batal' | 'batal-pembeli'; id: string; nomor: string };

/** Dialog aksi status pesanan, dipakai daftar dan detail. */
function AksiPesanan1({ aksi, onTutup, onGalat, onSelesai }: { aksi: Aksi | null; onTutup: () => void; onGalat: (pesan: string) => void; onSelesai?: () => void }) {
  const ubah = useChangeOrderStatus();
  const kirim = async (status: Exclude<MarketOrderStatus, 'PENDING'>, reason?: string) => {
    if (!aksi) return;
    try {
      await ubah.mutateAsync({ id: aksi.id, status, reason: reason?.trim() || undefined });
      toast.success('Status pesanan diperbarui');
      onTutup();
      onSelesai?.();
    } catch (e) {
      onTutup();
      onGalat(pesanGalat(e, 'Status belum bisa diubah. Coba lagi.'));
    }
  };
  return (
    <>
      <DialogKonfirmasi1
        buka={aksi?.tipe === 'terima'}
        onTutup={onTutup}
        judul={`Terima ${aksi?.nomor ?? 'pesanan'}?`}
        isi="Stok seluruh produk dalam pesanan akan dikurangi. Bila ada produk yang stoknya kurang, pesanan tidak jadi dikonfirmasi."
        labelYa="Ya, terima"
        labelBatal="Batal"
        sibuk={ubah.isPending}
        onYa={() => void kirim('CONFIRMED')}
      />
      <DialogKonfirmasi1
        buka={aksi?.tipe === 'selesai'}
        onTutup={onTutup}
        judul={`Selesaikan ${aksi?.nomor ?? 'pesanan'}?`}
        isi="Pesanan yang selesai tidak bisa diubah lagi."
        labelYa="Ya, selesaikan"
        labelBatal="Batal"
        sibuk={ubah.isPending}
        onYa={() => void kirim('COMPLETED')}
      />
      {/* Pembeli membatalkan pesanannya sendiri: alasan tidak wajib, sama dengan layar lama dan Anggota 1.0. */}
      <DialogKonfirmasi1
        buka={aksi?.tipe === 'batal-pembeli'}
        onTutup={onTutup}
        judul={`Batalkan ${aksi?.nomor ?? 'pesanan'}?`}
        isi="Pesanan yang dibatalkan tidak bisa dikembalikan."
        labelYa="Ya, batalkan"
        labelBatal="Tidak"
        sibuk={ubah.isPending}
        onYa={() => void kirim('CANCELLED')}
      />
      <DialogAlasan1
        buka={aksi?.tipe === 'tolak'}
        onTutup={onTutup}
        judul={`Tolak ${aksi?.nomor ?? 'pesanan'}?`}
        isi="Pembeli akan diberi tahu. Stok tidak berubah."
        labelField="Alasan penolakan"
        placeholder="Tulis alasan singkat"
        maksimum={300}
        labelAksi="Tolak pesanan"
        sibuk={ubah.isPending}
        onKirim={(alasan) => void kirim('REJECTED', alasan)}
      />
      <DialogAlasan1
        buka={aksi?.tipe === 'batal'}
        onTutup={onTutup}
        judul={`Batalkan ${aksi?.nomor ?? 'pesanan'}?`}
        isi="Gunakan setelah disepakati dengan pembeli lewat WhatsApp. Stok produk akan dikembalikan."
        labelField="Alasan pembatalan"
        placeholder="Tulis alasan singkat"
        maksimum={300}
        labelAksi="Batalkan pesanan"
        sibuk={ubah.isPending}
        onKirim={(alasan) => void kirim('CANCELLED', alasan)}
      />
    </>
  );
}

function usiaTeks(o: MarketManageOrderItem): string {
  if (o.status !== 'PENDING') return '';
  return o.ageDays >= 1 ? `Menunggu ${o.ageDays} hari` : 'Menunggu hari ini';
}

function KartuPesanan1({ o, onAksi }: { o: MarketManageOrderItem; onAksi: (a: Aksi) => void }) {
  return (
    <div className="flex flex-col gap-2.5 rounded-r1-16 border border-pasir-200 bg-kartu p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-base font-bold text-tinta-900">{o.orderNumber}</p>
          <p className="break-words text-sm text-tinta-500">{o.buyerName}</p>
        </div>
        <Lencana1 varian={VARIAN_STATUS[o.status]}>{ORDER_STATUS_LABEL[o.status]}</Lencana1>
      </div>
      <p className="flex items-center justify-between text-sm text-tinta-500">
        <span>{o.lineCount} produk</span>
        {o.status === 'PENDING' ? (
          <span className="flex items-center gap-1 font-bold text-kuning-900">
            <Hourglass className="h-4 w-4" aria-hidden="true" />
            {usiaTeks(o)}
          </span>
        ) : null}
      </p>
      <div className="flex items-center justify-between">
        <span className="text-base font-bold text-tinta-900">{rupiah1(o.totalAmount)}</span>
        <Link href={`/app/pasar/pesanan/${o.id}`} className="inline-flex min-h-11 items-center px-3 text-sm font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
          Detail
        </Link>
      </div>
      {o.status === 'PENDING' ? (
        <div className="flex gap-2.5">
          <Tombol1 varian="bahaya" className="flex-1 px-3" onClick={() => onAksi({ tipe: 'tolak', id: o.id, nomor: o.orderNumber })}>
            <X className="h-5 w-5" aria-hidden="true" />
            Tolak
          </Tombol1>
          <Tombol1 className="h-12 flex-1 px-3" onClick={() => onAksi({ tipe: 'terima', id: o.id, nomor: o.orderNumber })}>
            <Check className="h-5 w-5" aria-hidden="true" />
            Terima
          </Tombol1>
        </div>
      ) : null}
    </div>
  );
}

const bulanJakarta = (iso: string | Date) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' }).slice(0, 7);

/**
 * Pasar / Ringkasan penjualan (132277): Pendapatan bulan ini, Pesanan baru, Stok terendah. Pendapatan, pesanan selesai, dan pesanan baru dari
 * GET manage/orders/summary?month= (BE 7719615: bulan completedAt, WIB); stok terendah dihitung dari GET manage/products (100 terbaru).
 */
function RingkasanPenjualan1({ ringkasan, produk }: { ringkasan: { data?: MarketOrdersMonthSummary; isLoading: boolean; isError: boolean }; produk: MarketProductManage[] | undefined }) {
  const r = ringkasan.data;
  const pendapatan = r?.pendapatanBulanIni ?? 0;
  const baru = r?.pesananBaru ?? 0;
  const tayang = (produk ?? []).filter((p) => p.status === 'ACTIVE');
  const terendah = [...tayang].sort((a, b) => a.stock - b.stock)[0];
  const kelasUbin = 'flex min-h-[116px] flex-col gap-0.5 rounded-r1-20 border border-pasir-200 bg-kartu p-3.5';
  return (
    <section aria-label="Ringkasan penjualan" className="flex flex-col gap-2.5">
      <div className="relative flex flex-col gap-0.5 overflow-hidden rounded-r1-20 bg-gradient-to-b from-limau-400 to-limau-100 p-4 text-hutan-900">
        <Leaf aria-hidden="true" className="absolute -bottom-3 right-3 h-[72px] w-[72px] text-daun-600 opacity-30" />
        <p className="text-sm font-bold">Pendapatan bulan ini</p>
        <p className="text-[28px] font-bold leading-9">{r ? rupiah1(pendapatan) : '-'}</p>
        <p className="text-sm">{r ? `Dari ${formatNumber(r.pesananSelesai)} pesanan selesai` : ringkasan.isError ? 'Ringkasan belum bisa dimuat' : 'Memuat ringkasan'}</p>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <div className={kelasUbin}>
          <p className="text-sm text-tinta-500">Pesanan baru</p>
          <p className="text-[26px] font-bold leading-[31px] text-tinta-900">{r ? formatNumber(baru) : '-'}</p>
          <p className="text-sm text-tinta-900">Menunggu konfirmasi</p>
        </div>
        <div className={kelasUbin}>
          <p className="text-sm text-tinta-500">Stok terendah</p>
          <p className="text-[26px] font-bold leading-[31px] text-tinta-900">{terendah ? (terendah.stock <= 0 ? 'Habis' : `${formatNumber(terendah.stock)} ${terendah.unit}`) : '-'}</p>
          <p className="break-words text-sm text-tinta-900">{terendah ? `${terendah.name}, dari ${formatNumber(tayang.length)} produk` : produk ? 'Belum ada produk tayang' : 'Memuat produk'}</p>
        </div>
      </div>
    </section>
  );
}

function PesananTab1({ komunitasId }: { komunitasId: string }) {
  const [sub, setSub] = useState<SubPesanan>('baru');
  const [aksi, setAksi] = useState<Aksi | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [langsungBuka, setLangsungBuka] = useState(false);
  const { data, isLoading, isError, refetch } = useManageOrders(komunitasId, undefined);
  const produk = useManageProducts(komunitasId, undefined);
  const ringkasan = useManageOrdersSummary(komunitasId, bulanJakarta(new Date()));
  const semua = useMemo(() => data?.items ?? [], [data]);
  const kelompok = useMemo(() => {
    const urut = (a: MarketManageOrderItem, b: MarketManageOrderItem) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    return {
      baru: semua.filter((o) => o.status === 'PENDING').sort(urut),
      diproses: semua.filter((o) => o.status === 'CONFIRMED').sort(urut),
      selesai: semua.filter((o) => o.status === 'COMPLETED').sort((a, b) => urut(b, a)),
      batal: semua.filter((o) => o.status === 'CANCELLED' || o.status === 'REJECTED').sort((a, b) => urut(b, a))
    };
  }, [semua]);
  const daftar = kelompok[sub];
  const ket: Record<SubPesanan, string> = {
    baru: `${kelompok.baru.length} pesanan baru, yang terlama di atas`,
    diproses: `${kelompok.diproses.length} pesanan diproses`,
    selesai: `${kelompok.selesai.length} pesanan selesai`,
    batal: `${kelompok.batal.length} pesanan dibatalkan atau ditolak`
  };
  return (
    <>
      <RingkasanPenjualan1 ringkasan={ringkasan} produk={produk.data?.items} />
      <div className="flex gap-2 overflow-x-auto" role="group" aria-label="Status pesanan">
        <Chip1 aktif={sub === 'baru'} onClick={() => setSub('baru')}>
          Baru {kelompok.baru.length}
        </Chip1>
        <Chip1 aktif={sub === 'diproses'} onClick={() => setSub('diproses')}>
          Diproses {kelompok.diproses.length}
        </Chip1>
        <Chip1 aktif={sub === 'selesai'} onClick={() => setSub('selesai')}>
          Selesai
        </Chip1>
        <Chip1 aktif={sub === 'batal'} onClick={() => setSub('batal')}>
          Dibatalkan
        </Chip1>
      </div>
      {galat ? <Banner1 varian="galat">{galat}</Banner1> : null}
      {isLoading ? (
        <MemuatBaris1 jumlah={3} tinggi={150} label="Memuat pesanan" />
      ) : isError && !data ? (
        <KeadaanGagal1 judul="Pesanan belum bisa dimuat" keterangan="Periksa koneksi internet, lalu coba lagi." onCobaLagi={() => void refetch()} />
      ) : daftar.length === 0 ? (
        <KeadaanKosong1 judul="Tidak ada pesanan" keterangan={sub === 'baru' ? 'Belum ada pesanan yang menunggu konfirmasi.' : 'Belum ada pesanan pada kelompok ini.'} />
      ) : (
        <>
          <p className="text-sm text-tinta-500">{ket[sub]}</p>
          {/* Audit K10: kapan stok berkurang. */}
          <p className="text-sm text-tinta-500">Stok dikurangi saat Pengurus menerima pesanan.</p>
          {daftar.map((o) => (
            <KartuPesanan1 key={o.id} o={o} onAksi={(a) => (setGalat(null), setAksi(a))} />
          ))}
        </>
      )}
      <AksiPesanan1 aksi={aksi} onTutup={() => setAksi(null)} onGalat={setGalat} />
      <DirectOrderDialog komunitasId={komunitasId} open={langsungBuka} onOpenChange={setLangsungBuka} />
      <AksiBawah1>
        <Tombol1 varian="garis" onClick={() => setLangsungBuka(true)}>
          <Plus className="h-5 w-5" aria-hidden="true" />
          Catat pesanan langsung
        </Tombol1>
      </AksiBawah1>
    </>
  );
}

function ProdukTab1({ komunitasId, ditangguhkan }: { komunitasId: string; ditangguhkan: boolean }) {
  const [status, setStatus] = useState<MarketProductStatus | undefined>(undefined);
  const [cari, setCari] = useState('');
  const [nonaktifkan, setNonaktifkan] = useState<MarketProductManage | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [urutStok, setUrutStok] = useState(false);
  const { data, isLoading, isError, refetch } = useManageProducts(komunitasId, status);
  const simpan = useSaveProduct(komunitasId);
  const kata = cari.trim().toLowerCase();
  const items = (data?.items ?? []).filter((p) => !kata || p.name.toLowerCase().includes(kata));
  // Pintasan stok terendah (frame 132920, tab Semua; keputusan pemilik: tanpa angka ambang): beberapa produk tayang dengan stok terkecil.
  // Mengetuknya mengurutkan daftar dari stok terkecil (urutan sama dengan keterangannya).
  const stokTerendah = status === undefined ? [...(data?.items ?? [])].filter((p) => p.status === 'ACTIVE').sort((a, b) => a.stock - b.stock).slice(0, 3) : [];
  const tampil = urutStok ? [...items].sort((a, b) => a.stock - b.stock) : items;
  // Saklar Tayang (frame 132829): PATCH status saja (UpdateProductDto menerima field parsial). Nonaktifkan meminta konfirmasi (frame 132892).
  const ubahStatus = async (p: MarketProductManage, ke: MarketProductStatus) => {
    setGalat(null);
    try {
      await simpan.mutateAsync({ id: p.id, status: ke } as Parameters<typeof simpan.mutateAsync>[0]);
      toast.success(ke === 'ACTIVE' ? 'Produk tayang' : 'Produk dinonaktifkan');
    } catch (e) {
      setGalat(pesanGalat(e, 'Status produk belum bisa diubah. Coba lagi.'));
    } finally {
      setNonaktifkan(null);
    }
  };
  return (
    <>
      <label className="flex h-[52px] items-center gap-2.5 rounded-[18px] border-[1.5px] border-pasir-200 bg-kartu px-4 focus-within:ring-2 focus-within:ring-hutan-700">
        <Search className="h-6 w-6 shrink-0 text-tinta-500" aria-hidden="true" />
        <span className="sr-only">Cari nama produk</span>
        <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari nama produk" className="h-full min-w-0 flex-1 bg-transparent text-base text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none" />
      </label>
      <div className="flex gap-2 overflow-x-auto" role="group" aria-label="Status produk">
        {FILTER_PRODUK.map((f) => (
          <Chip1 key={f.label} aktif={status === f.value} onClick={() => setStatus(f.value)}>
            {f.label}
          </Chip1>
        ))}
      </div>
      {stokTerendah.length > 0 ? (
        <button
          type="button"
          aria-pressed={urutStok}
          aria-label="Urutkan produk dari stok terkecil"
          onClick={() => setUrutStok((v) => !v)}
          className="flex min-h-11 items-center gap-3 rounded-r1-20 bg-limau-100 py-3 pl-4 pr-3 text-left text-hutan-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 aria-pressed:ring-2 aria-pressed:ring-hutan-700"
        >
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-base font-bold">Stok terendah</span>
            <span className="text-sm">
              {stokTerendah.map((p) => `${p.name} ${p.stock <= 0 ? 'habis' : `sisa ${p.stock} ${p.unit}`}`).join(', ')}. Urut dari stok terkecil.
            </span>
          </span>
          <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-kartu">
            <ChevronRight className="h-6 w-6" />
          </span>
        </button>
      ) : null}
      {galat ? <Banner1 varian="galat">{galat}</Banner1> : null}
      {isLoading ? (
        <MemuatBaris1 jumlah={3} tinggi={170} label="Memuat produk" />
      ) : isError && !data ? (
        <KeadaanGagal1 judul="Produk belum bisa dimuat" keterangan="Periksa koneksi internet, lalu coba lagi." onCobaLagi={() => void refetch()} />
      ) : items.length === 0 ? (
        <KeadaanKosong1 judul={kata ? 'Produk tidak ditemukan' : 'Belum ada produk'} keterangan={kata ? 'Coba kata kunci lain.' : 'Tambahkan produk komunitas atau produk milik anggota. Produk baru tersembunyi sampai Anda menyetujuinya.'} />
      ) : (
        tampil.map((p) => (
          <div key={p.id} className="flex flex-col gap-2.5 rounded-r1-16 border border-pasir-200 bg-kartu p-3.5">
            <Link href={`/app/pasar/kelola/produk/${p.id}`} className="flex min-h-11 items-start justify-between gap-2 rounded-r1-12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
              {/* Audit N9: miniatur foto produk di daftar Kelola Pasar. */}
              <ProductPhoto url={p.photoUrl} name={p.name} className="h-14 w-14" />
              <span className="min-w-0 flex-1">
                <span className="block break-words text-base font-bold text-tinta-900">{p.name}</span>
                <span className="block text-sm font-bold text-hutan-700">
                  {rupiah1(p.price)} / {p.unit}
                </span>
                <span className="block text-sm text-tinta-500">
                  {CATEGORY_LABEL[p.category]}
                  {p.ownerType === 'ANGGOTA' ? ` · ${p.ownerName ?? 'Anggota'}` : ' · Komunitas'}
                </span>
              </span>
              <ChevronRight className="mt-1 h-6 w-6 shrink-0 text-tinta-500" aria-hidden="true" />
            </Link>
            <p className="flex items-center justify-between gap-2 text-sm text-tinta-700">
              <span className="font-bold">Stok {p.stock}</span>
              {(p.pendingOrderQty ?? 0) > 0 ? <span className="font-bold text-kuning-900">{p.pendingOrderQty} {p.unit} menunggu pesanan</span> : null}
            </p>
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <Lencana1 varian={p.status === 'ACTIVE' ? 'terverifikasi' : p.status === 'DRAFT' ? 'menunggu' : 'netral'}>{p.status === 'DRAFT' ? 'Draf' : PRODUCT_STATUS_LABEL[p.status]}</Lencana1>
                {p.fromProcessing ? <Lencana1 className="bg-limau-100 text-limau-900">Dari olahan</Lencana1> : null}
              </div>
              <span className="flex items-center gap-1 text-sm font-bold text-tinta-900">
                Tayang
                <Saklar1 nyala={p.status === 'ACTIVE'} nonaktif={ditangguhkan || simpan.isPending} aria-label={`Tayangkan ${p.name}`} onUbah={(v) => (v ? void ubahStatus(p, 'ACTIVE') : setNonaktifkan(p))} />
              </span>
            </div>
          </div>
        ))
      )}
      <DialogKonfirmasi1
        buka={!!nonaktifkan}
        onTutup={() => setNonaktifkan(null)}
        judul="Nonaktifkan produk?"
        isi={nonaktifkan && (nonaktifkan.pendingOrderQty ?? 0) > 0 ? `${nonaktifkan.name} masih punya pesanan menunggu. Pesanan menunggu tetap harus diproses.` : 'Produk tidak tampil dan tidak bisa dipesan sampai ditayangkan lagi.'}
        labelYa="Ya, nonaktifkan"
        labelBatal="Batal"
        sejajar
        sibuk={simpan.isPending}
        onYa={() => nonaktifkan && void ubahStatus(nonaktifkan, 'INACTIVE')}
      />
      <AksiBawah1>
        {ditangguhkan ? (
          <Tombol1 disabled>Tambah produk</Tombol1>
        ) : (
          <Link
            href="/app/pasar/kelola/produk/baru"
            className="inline-flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-daun-600 text-[15px] font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2"
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
            Tambah produk
          </Link>
        )}
      </AksiBawah1>
    </>
  );
}

/** Kelola Pasar staf 1.0: Produk dan Pesanan. */
export function PasarKelolaStaf1() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { membership } = useActiveMembership();
  const [tab, setTab] = useState<Tab>(searchParams.get('tab') === 'produk' ? 'produk' : 'pesanan');
  const { data: komunitas } = useKomunitasDetail(membership?.role === 'PENGURUS' ? membership.komunitasId : undefined);
  const ditangguhkan = !!komunitas?.suspendedAt;
  if (!membership) return null;
  if (membership.role !== 'PENGURUS') return <TanpaHak1 judul="Kelola Pasar" />;
  return (
    <div>
      <AppBarDetailStaf1 judul="Kelola Pasar" onKembali={() => router.push('/app/akun')} />
      <div className="flex flex-col gap-3 px-4 pb-4">
        {ditangguhkan ? <Banner1 varian="peringatan" judul="Pasar sementara dihentikan">Komunitas ini sedang ditangguhkan sehingga aktivitas Pasar sementara dihentikan.</Banner1> : null}
        <TabSub1 label="Bagian Kelola Pasar" nilai={tab} pilihan={[{ id: 'pesanan', label: 'Pesanan' }, { id: 'produk', label: 'Produk' }]} onUbah={setTab} />
        {tab === 'pesanan' ? <PesananTab1 komunitasId={membership.komunitasId} /> : <ProdukTab1 komunitasId={membership.komunitasId} ditangguhkan={ditangguhkan} />}
      </div>
    </div>
  );
}

/** Detail pesanan untuk PETUGAS/PENGURUS (Pengurus 1.0 128012, 128323; pembeli untuk pesanan milik sendiri). Server menjaga aturan transisi. */
export function PesananDetailStaf1() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { membership } = useActiveMembership();
  const preferredRole = membership ? (membership.role === 'PENGURUS' ? 'PENGURUS' : 'BUYER') : undefined;
  const { data: order, isLoading, isError, error, refetch } = useMarketOrder(params.id, preferredRole);
  const [aksi, setAksi] = useState<Aksi | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const pengurus = order?.viewerRole === 'PENGURUS';
  const kembali = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) router.back();
    else router.replace(pengurus ? '/app/pasar/kelola' : '/app/riwayat?tab=pesanan');
  };
  const nomor = order?.orderNumber ?? '';
  const adaAksi = !!order && ((pengurus && (order.status === 'PENDING' || order.status === 'CONFIRMED')) || (order.viewerRole === 'BUYER' && order.status === 'PENDING'));
  return (
    <div className={adaAksi ? 'pb-24' : 'pb-8'}>
      <AppBarDetailStaf1 judul="Detail pesanan" onKembali={kembali} />
      <div className="flex flex-col gap-3 px-4">
        {isLoading ? <MemuatBaris1 jumlah={3} tinggi={110} label="Memuat pesanan" /> : null}
        {isError && !order ? (
          error instanceof ApiError && error.status === 404 ? (
            <KeadaanKosong1 judul="Pesanan tidak ditemukan" keterangan="Pesanan ini mungkin sudah dihapus." />
          ) : (
            <KeadaanGagal1 judul="Pesanan belum bisa dimuat" keterangan="Periksa koneksi internet, lalu coba lagi." onCobaLagi={() => void refetch()} />
          )
        ) : null}
        {galat ? <Banner1 varian="galat">{galat}</Banner1> : null}
        {order ? (
          <>
            {order.isOwnOrder ? (
              <Banner1 varian="peringatan">
                {pengurus ? 'Pesanan ini atas nama Anda sendiri. Sebaiknya minta Pengurus lain memprosesnya untuk menghindari konflik kepentingan.' : 'Ini pesanan Anda sendiri. Anda melihatnya sebagai pembeli.'}
              </Banner1>
            ) : null}
            <div className="flex flex-col gap-1 rounded-r1-16 border border-pasir-200 bg-kartu p-3.5">
              <div className="flex items-start justify-between gap-2">
                <p className="text-base font-bold text-tinta-900">{order.orderNumber}</p>
                <Lencana1 varian={VARIAN_STATUS[order.status]}>{ORDER_STATUS_LABEL[order.status]}</Lencana1>
              </div>
              {order.buyer ? <p className="break-words text-sm text-tinta-700">{order.buyer.name}</p> : null}
              <p className="text-sm text-tinta-500">
                Dibuat {formatDateTime(order.createdAt)}
                {pengurus && order.status === 'PENDING' ? ` · ${waitingSinceLabel(order.createdAt)}` : ''}
              </p>
              {order.statusReason ? <p className="break-words text-sm text-tinta-700">Alasan: {order.statusReason}</p> : null}
              {order.cancelledBy ? <p className="text-sm text-tinta-500">Dibatalkan oleh {order.cancelledBy === 'BUYER' ? 'pembeli' : 'Pengurus'}.</p> : null}
            </div>
            <div className="flex flex-col gap-2 rounded-r1-16 border border-pasir-200 bg-kartu p-3.5">
              <h2 className="text-[17px] font-bold text-tinta-900">Produk dipesan</h2>
              <ul className="flex flex-col divide-y divide-krem-200">
                {order.lines.map((l) => (
                  <li key={l.productId} className="flex flex-col gap-1 py-2.5 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-3 text-sm font-bold text-tinta-900">
                      <span className="min-w-0 break-words">
                        {l.productName} × {l.qty} {l.unit}
                      </span>
                      <span className="shrink-0">Rp {formatRupiah(l.subtotal)}</span>
                    </div>
                    {pengurus && order.status === 'PENDING' && typeof l.currentStock === 'number' ? (
                      <span className={l.currentStock < l.qty ? 'text-sm font-bold text-bahaya-600' : 'text-sm text-tinta-500'}>
                        Stok tersedia {l.currentStock} {l.unit}
                        {l.currentStock < l.qty ? ' (stok kurang)' : ''}
                      </span>
                    ) : null}
                    {pengurus && order.status === 'PENDING' && l.currentStatus && l.currentStatus !== 'ACTIVE' ? (
                      <span className="text-sm font-bold text-bahaya-600">Produk sedang tidak aktif. Aktifkan dulu produknya sebelum menerima pesanan.</span>
                    ) : null}
                    {pengurus && l.priceChanged ? <span className="text-sm text-kuning-900">Harga produk sekarang {l.currentPrice === null ? 'tidak tersedia' : `Rp ${formatRupiah(l.currentPrice ?? 0)}`}; pesanan memakai harga yang disepakati saat kirim.</span> : null}
                    {pengurus && l.ownProduct ? <span className="text-sm font-bold text-kuning-900">Produk milik pembeli sendiri: periksa pesanan ini.</span> : null}
                  </li>
                ))}
              </ul>
              <div className="flex items-center justify-between border-t border-krem-200 pt-2.5 text-base font-bold text-tinta-900">
                <span>Total</span>
                <span>Rp {formatRupiah(order.totalAmount)}</span>
              </div>
            </div>
            {order.note ? <Banner1>Catatan pembeli: {order.note}</Banner1> : null}
            {pengurus && order.buyer ? <WaButton waUrl={order.buyer.waUrl} label="Hubungi pembeli (WhatsApp)" text={`Halo, ini Pengurus ${order.komunitas.name} tentang pesanan ${order.orderNumber} di Pasar (total Rp ${formatRupiah(order.totalAmount)}).`} /> : null}
            {!pengurus && order.contact ? <WaButton waUrl={order.contact.waUrl} label="Hubungi narahubung (WhatsApp)" text={`Halo, saya ingin menanyakan pesanan ${order.orderNumber} di Pasar ${order.komunitas.name}: ${order.lines.length} produk, total Rp ${formatRupiah(order.totalAmount)}.`} /> : null}
            {order.viewerRole === 'BUYER' && order.status === 'CONFIRMED' ? <p className="text-center text-sm text-tinta-500">Untuk membatalkan pesanan yang sudah dikonfirmasi, hubungi Pengurus lewat WhatsApp.</p> : null}
          </>
        ) : null}
      </div>
      {order && adaAksi ? (
        <AksiBawah1>
          {pengurus && order.status === 'PENDING' ? (
            <>
              <Tombol1 varian="bahaya" className="flex-1 px-4" onClick={() => (setGalat(null), setAksi({ tipe: 'tolak', id: order.id, nomor }))}>
                Tolak
              </Tombol1>
              <Tombol1 className="flex-1 px-4" onClick={() => (setGalat(null), setAksi({ tipe: 'terima', id: order.id, nomor }))}>
                Terima
              </Tombol1>
            </>
          ) : pengurus ? (
            <>
              <Tombol1 varian="bahaya" className="flex-1 px-4" onClick={() => (setGalat(null), setAksi({ tipe: 'batal', id: order.id, nomor }))}>
                Batalkan
              </Tombol1>
              <Tombol1 className="flex-1 px-4" onClick={() => (setGalat(null), setAksi({ tipe: 'selesai', id: order.id, nomor }))}>
                Selesaikan
              </Tombol1>
            </>
          ) : (
            <Tombol1 varian="bahaya" onClick={() => (setGalat(null), setAksi({ tipe: 'batal-pembeli', id: order.id, nomor }))}>
              Batalkan pesanan
            </Tombol1>
          )}
        </AksiBawah1>
      ) : null}
      <AksiPesanan1 aksi={aksi} onTutup={() => setAksi(null)} onGalat={(m) => (setGalat(m), void refetch())} />
    </div>
  );
}
