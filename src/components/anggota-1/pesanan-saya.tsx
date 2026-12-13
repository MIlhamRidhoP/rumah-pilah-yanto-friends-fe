'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronRight, ShoppingBag } from 'lucide-react';
import { toast } from 'sonner';
import { ORDER_STATUS_LABEL } from '@/components/pasar/labels';
import { Banner1, KeadaanGagal1, KeadaanKosong1, Lencana1, MemuatBaris1, TabSub1, Tombol1, type VarianLencana1 } from '@/components/pwa-1/elemen';
import { DialogAlasan1, DialogKonfirmasi1, SheetBawah1 } from '@/components/pwa-1/sheet';
import { useChangeOrderStatus, useMarketOrder, useMarketSummary, useOwnerOrders } from '@/hooks/use-market';
import { ApiError } from '@/lib/api-client';
import { formatDateTime, formatNumber } from '@/lib/format';
import type { MarketOrderStatus, MarketOwnerOrderItem } from '@green-community/types';
import { AppBarDetail1, Kartu1, rupiah1 } from './umum';

/*
 * Pesanan produk saya (Anggota 1.0, pemilik produk): GET /market/me/owner-orders (BE 7719615), detail GET /market/orders/:id (pemilik tunggal),
 * aksi PATCH /market/orders/:id/status CONFIRMED / REJECTED (alasan wajib) / COMPLETED. Pesanan campuran (berisi produk lain, canManage=false)
 * hanya dilihat: dikelola Pengurus, dan BE memang menolak detailnya (404) untuk pemilik. Layar ini belum punya frame desain: memakai pola
 * Pasar/Pesanan Anggota 1.0 dengan huruf isi minimal 14 px dan tombol 56 px untuk pengguna lansia.
 */

type Tab = 'baru' | 'diproses' | 'selesai' | 'batal';

const VARIAN_STATUS: Record<MarketOrderStatus, VarianLencana1> = { PENDING: 'menunggu', CONFIRMED: 'terverifikasi', COMPLETED: 'terverifikasi', REJECTED: 'ditolak', CANCELLED: 'netral' };

const KETERANGAN_KOSONG: Record<Tab, string> = {
  baru: 'Belum ada pesanan baru untuk produk Anda.',
  diproses: 'Belum ada pesanan yang sedang diproses.',
  selesai: 'Belum ada pesanan yang selesai.',
  batal: 'Belum ada pesanan yang dibatalkan atau ditolak.'
};

function pesanGalat(e: unknown, bawaan: string): string {
  return e instanceof ApiError ? e.message : bawaan;
}

/** Tautan masuk dari Pasar Anggota: tampil hanya bila anggota punya produk (GET /market/me/summary ownsProducts) atau sudah ada pesanan atas produknya. */
export function TautanPesananSaya1() {
  const ringkasan = useMarketSummary();
  const punyaProduk = !!ringkasan.data?.ownsProducts;
  const baru = useOwnerOrders({ status: 'PENDING', pageSize: 1 }, punyaProduk);
  if (!punyaProduk) return null;
  const jumlahBaru = baru.data?.total ?? 0;
  return (
    <Link
      href="/app/pasar/pesanan-saya"
      className="flex min-h-[64px] items-center gap-3 rounded-r1-20 border border-krem-200 bg-kartu p-3.5 shadow-r1-kartu focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
    >
      <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-r1-16 bg-daun-100 text-hutan-700">
        <ShoppingBag className="h-6 w-6" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-base font-bold text-tinta-900">Pesanan produk saya{jumlahBaru > 0 ? ` (${formatNumber(jumlahBaru)} baru)` : ''}</span>
        <span className="text-sm text-tinta-500">Terima, tolak, atau selesaikan pesanan atas produk Anda.</span>
      </span>
      <ChevronRight className="h-6 w-6 shrink-0 text-tinta-500" aria-hidden="true" />
    </Link>
  );
}

function KartuPesananSaya1({ o, onBuka }: { o: MarketOwnerOrderItem; onBuka: () => void }) {
  const bagianSaya = o.myLines.reduce((n, l) => n + l.subtotal, 0);
  const isi = (
    <>
      <span className="flex items-start justify-between gap-3">
        <span className="min-w-0 break-words text-lg font-bold leading-[22px] text-tinta-900">{o.buyerName}</span>
        <Lencana1 varian={VARIAN_STATUS[o.status]} className="shrink-0">
          {ORDER_STATUS_LABEL[o.status]}
        </Lencana1>
      </span>
      <span className="text-sm text-tinta-500">
        {o.orderNumber} · {o.komunitasName}
      </span>
      <span className="flex flex-col gap-0.5">
        {o.myLines.map((l, i) => (
          <span key={`${l.productName}-${i}`} className="flex items-start justify-between gap-3 text-base text-tinta-900">
            <span className="min-w-0 break-words">
              {formatNumber(l.qty)} × {l.productName}
            </span>
            <span className="shrink-0 font-bold">{rupiah1(l.subtotal)}</span>
          </span>
        ))}
      </span>
      <span className="flex items-center justify-between gap-3 border-t border-krem-200 pt-2">
        <span className="text-base font-bold text-tinta-900">{o.canManage ? 'Total' : 'Bagian Anda'}</span>
        <span className="text-xl font-bold leading-6 text-hutan-700">{rupiah1(o.canManage ? o.totalAmount : bagianSaya)}</span>
      </span>
      <span className="text-sm text-tinta-500">
        {formatDateTime(o.createdAt)}
        {o.status === 'PENDING' && o.ageDays > 0 ? ` · menunggu ${formatNumber(o.ageDays)} hari` : ''}
      </span>
      {!o.canManage ? <span className="rounded-r1-12 bg-krem-50 p-3 text-sm text-tinta-700">Dikelola Pengurus karena berisi produk lain. Anda hanya bisa melihatnya.</span> : null}
    </>
  );
  const kelas = 'flex w-full flex-col gap-2 rounded-r1-20 border border-krem-200 bg-kartu p-4 text-left';
  if (!o.canManage) return <div className={kelas}>{isi}</div>;
  return (
    <button type="button" onClick={onBuka} aria-label={`Buka pesanan ${o.orderNumber} dari ${o.buyerName}`} className={`${kelas} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700`}>
      {isi}
    </button>
  );
}

type Aksi = 'terima' | 'tolak' | 'selesai';

/** Detail pesanan (lembar bawah): rincian, pembeli, dan aksi sesuai status. Hanya untuk pesanan yang seluruh itemnya milik anggota (canManage). */
function SheetDetailPesananSaya1({ id, onTutup }: { id: string | null; onTutup: () => void }) {
  const { data: order, isLoading, isError, error, refetch } = useMarketOrder(id ?? undefined);
  const ubah = useChangeOrderStatus();
  const [aksi, setAksi] = React.useState<Aksi | null>(null);
  React.useEffect(() => {
    setAksi(null);
  }, [id]);
  if (!id) return null;

  const kirim = (status: 'CONFIRMED' | 'REJECTED' | 'COMPLETED', alasan?: string) => {
    ubah.mutate(
      { id, status, reason: alasan },
      {
        onSuccess: () => {
          toast.success(status === 'CONFIRMED' ? 'Pesanan diterima. Pembeli diberi tahu.' : status === 'REJECTED' ? 'Pesanan ditolak. Pembeli diberi tahu.' : 'Pesanan ditandai selesai.');
          setAksi(null);
          if (status !== 'CONFIRMED') onTutup();
        },
        onError: (e) => {
          toast.error(pesanGalat(e, 'Status belum bisa diubah. Coba lagi.'));
          setAksi(null);
          void refetch();
        }
      }
    );
  };

  const tidakAda = error instanceof ApiError && error.status === 404;
  const waAman = order?.buyer?.waUrl && /^https:\/\/wa\.me\/[0-9]{9,15}$/.test(order.buyer.waUrl) ? order.buyer.waUrl : null;
  const waktu: [string, string | null | undefined][] = order
    ? [
        ['Dipesan', order.createdAt],
        ['Diterima', order.confirmedAt],
        ['Selesai', order.completedAt],
        ['Ditolak', order.rejectedAt],
        ['Dibatalkan', order.cancelledAt]
      ]
    : [];
  return (
    <>
      <SheetBawah1 buka={!aksi} onTutup={onTutup} judul="Detail pesanan">
        <div className="flex flex-col gap-3">
          {isLoading ? <MemuatBaris1 jumlah={2} tinggi={120} label="Memuat pesanan" /> : null}
          {isError && !order ? (
            tidakAda ? (
              <KeadaanKosong1 judul="Pesanan tidak ditemukan" keterangan="Pesanan ini tidak ada, atau sudah dikelola Pengurus." />
            ) : (
              <KeadaanGagal1 judul="Pesanan belum bisa dimuat" keterangan="Periksa koneksi internet, lalu coba lagi." onCobaLagi={() => void refetch()} />
            )
          ) : null}
          {order ? (
            <>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-lg font-bold leading-[22px] text-tinta-900">{order.orderNumber}</p>
                  <p className="text-sm text-tinta-500">{order.komunitas.name}</p>
                </div>
                <Lencana1 varian={VARIAN_STATUS[order.status]} className="shrink-0">
                  {ORDER_STATUS_LABEL[order.status]}
                </Lencana1>
              </div>
              <Kartu1 className="flex flex-col gap-2 border-krem-200 p-4">
                <h3 className="text-sm font-bold tracking-[0.08em] text-tinta-500">PRODUK ANDA</h3>
                {order.lines.map((l) => (
                  <div key={l.productId} className="flex items-start justify-between gap-3 text-base text-tinta-900">
                    <span className="min-w-0 break-words">
                      {formatNumber(l.qty)} {l.unit} × {l.productName}
                    </span>
                    <span className="shrink-0 font-bold">{rupiah1(l.subtotal)}</span>
                  </div>
                ))}
                <div className="flex items-center justify-between border-t border-krem-200 pt-2">
                  <span className="text-base font-bold text-tinta-900">Total</span>
                  <span className="text-xl font-bold leading-6 text-hutan-700">{rupiah1(order.totalAmount)}</span>
                </div>
                {order.note ? <p className="break-words text-sm text-tinta-700">Catatan pembeli: {order.note}</p> : null}
              </Kartu1>
              {order.buyer ? (
                <Kartu1 className="flex flex-col gap-2 border-krem-200 p-4">
                  <h3 className="text-sm font-bold tracking-[0.08em] text-tinta-500">PEMBELI</h3>
                  <p className="break-words text-lg font-bold text-tinta-900">{order.buyer.name}</p>
                  {waAman ? (
                    <a
                      href={`${waAman}?text=${encodeURIComponent(`Halo, saya pemilik produk pada pesanan ${order.orderNumber} di Pasar ${order.komunitas.name} (total ${rupiah1(order.totalAmount)}).`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-14 w-full items-center justify-center rounded-full border-[1.5px] border-daun-600 bg-kartu px-3 text-base font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
                    >
                      Hubungi Pembeli (WhatsApp)
                    </a>
                  ) : (
                    <p className="text-sm text-tinta-500">Pembeli belum punya nomor WhatsApp.</p>
                  )}
                </Kartu1>
              ) : null}
              <dl className="flex flex-col gap-1 text-sm">
                {waktu
                  .filter(([, v]) => !!v)
                  .map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-3">
                      <dt className="text-tinta-500">{k}</dt>
                      <dd className="text-right text-tinta-900">{formatDateTime(v as string)}</dd>
                    </div>
                  ))}
              </dl>
              {order.statusReason ? <p className="break-words text-sm text-tinta-700">Alasan: {order.statusReason}</p> : null}
              {order.status === 'PENDING' ? (
                <div className="flex flex-col gap-2.5">
                  <Tombol1 className="h-14 text-base" disabled={ubah.isPending} onClick={() => setAksi('terima')}>
                    Terima pesanan
                  </Tombol1>
                  <Tombol1 varian="bahaya" className="h-14 text-base" disabled={ubah.isPending} onClick={() => setAksi('tolak')}>
                    Tolak pesanan
                  </Tombol1>
                </div>
              ) : null}
              {order.status === 'CONFIRMED' ? (
                <>
                  <Tombol1 className="h-14 text-base" disabled={ubah.isPending} onClick={() => setAksi('selesai')}>
                    Selesaikan pesanan
                  </Tombol1>
                  <p className="text-center text-sm text-tinta-500">Untuk membatalkan pesanan yang sudah diterima, hubungi Pengurus.</p>
                </>
              ) : null}
              <Tombol1 varian="garis" className="h-14 text-base" onClick={onTutup}>
                Tutup
              </Tombol1>
            </>
          ) : null}
        </div>
      </SheetBawah1>
      <DialogKonfirmasi1
        buka={aksi === 'terima'}
        onTutup={() => setAksi(null)}
        judul="Terima pesanan ini?"
        isi="Stok produk dalam pesanan akan dikurangi dan pembeli diberi tahu. Pembayaran dan pengambilan disepakati lewat WhatsApp."
        labelYa={ubah.isPending ? 'Memproses...' : 'Ya, terima'}
        sibuk={ubah.isPending}
        onYa={() => kirim('CONFIRMED')}
      />
      <DialogKonfirmasi1
        buka={aksi === 'selesai'}
        onTutup={() => setAksi(null)}
        judul="Selesaikan pesanan?"
        isi="Pesanan yang selesai tidak bisa diubah lagi. Pastikan produk sudah diterima pembeli."
        labelYa={ubah.isPending ? 'Memproses...' : 'Ya, selesaikan'}
        sibuk={ubah.isPending}
        onYa={() => kirim('COMPLETED')}
      />
      <DialogAlasan1
        buka={aksi === 'tolak'}
        onTutup={() => setAksi(null)}
        judul="Tolak pesanan ini?"
        isi="Pembeli akan diberi tahu beserta alasannya. Stok tidak berubah."
        labelField="Alasan penolakan"
        placeholder="Tulis singkat, tanpa nomor telepon"
        maksimum={300}
        labelAksi={ubah.isPending ? 'Memproses...' : 'Tolak'}
        aksiPadat
        sibuk={ubah.isPending}
        onKirim={(alasan) => kirim('REJECTED', alasan)}
      />
    </>
  );
}

/** Pesanan produk saya (/app/pasar/pesanan-saya): tab Baru, Diproses, Selesai, Dibatalkan. */
export function PesananSaya1() {
  const router = useRouter();
  const [tab, setTab] = React.useState<Tab>('baru');
  const [terbuka, setTerbuka] = React.useState<string | null>(null);
  const { data, isLoading, isError, refetch } = useOwnerOrders();
  const semua = React.useMemo(() => data?.items ?? [], [data]);
  const kelompok = React.useMemo(
    () => ({
      baru: semua.filter((o) => o.status === 'PENDING').sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
      diproses: semua.filter((o) => o.status === 'CONFIRMED').sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
      selesai: semua.filter((o) => o.status === 'COMPLETED').sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      batal: semua.filter((o) => o.status === 'REJECTED' || o.status === 'CANCELLED').sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    }),
    [semua]
  );
  const daftar = kelompok[tab];
  const label = (nama: string, n: number) => (n > 0 ? `${nama} ${formatNumber(n)}` : nama);
  return (
    <div>
      <AppBarDetail1 judul="Pesanan produk saya" onKembali={() => router.push('/app/pasar')} />
      <div className="flex flex-col gap-3.5 px-5 pb-8 pt-1">
        <TabSub1
          label="Status pesanan produk saya"
          besar
          nilai={tab}
          onUbah={setTab}
          pilihan={[
            { id: 'baru', label: label('Baru', kelompok.baru.length) },
            { id: 'diproses', label: label('Diproses', kelompok.diproses.length) },
            { id: 'selesai', label: 'Selesai' },
            { id: 'batal', label: 'Dibatalkan' }
          ]}
        />
        {isLoading ? <MemuatBaris1 jumlah={3} tinggi={150} label="Memuat pesanan" /> : null}
        {isError && !data ? <KeadaanGagal1 besar judul="Pesanan belum bisa dimuat" keterangan="Periksa koneksi internet Anda, lalu coba lagi." onCobaLagi={() => void refetch()} /> : null}
        {!isLoading && !isError && daftar.length === 0 ? <KeadaanKosong1 besar judul="Tidak ada pesanan" keterangan={KETERANGAN_KOSONG[tab]} /> : null}
        {daftar.some((o) => !o.canManage) ? (
          <Banner1 varian="info" role="status">
            <p>Pesanan yang berisi produk lain dikelola Pengurus. Anda hanya bisa melihatnya.</p>
          </Banner1>
        ) : null}
        {daftar.map((o) => (
          <KartuPesananSaya1 key={o.id} o={o} onBuka={() => setTerbuka(o.id)} />
        ))}
        {(data?.total ?? 0) > semua.length ? <p className="text-center text-sm text-tinta-500">Menampilkan {formatNumber(semua.length)} dari {formatNumber(data?.total ?? 0)} pesanan terbaru.</p> : null}
      </div>
      <SheetDetailPesananSaya1 id={terbuka} onTutup={() => setTerbuka(null)} />
    </div>
  );
}
