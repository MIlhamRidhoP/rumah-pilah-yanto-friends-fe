'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { CircleAlert, ShoppingBag } from 'lucide-react';
import { toast } from 'sonner';
import { ORDER_STATUS_LABEL } from '@/components/pasar/labels';
import { Chip1, KeadaanGagal1, KeadaanKosong1, Lencana1, MemuatBaris1, Tombol1, type VarianLencana1 } from '@/components/pwa-1/elemen';
import { useChangeOrderStatus, useMarketOrder, useMyOrders } from '@/hooks/use-market';
import { ApiError } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import type { MarketOrderStatus } from '@green-community/types';
import { AppBarDetail1, Kartu1, kelasDialog, rupiah1, tanggalPendek1 } from './umum';
import { IsiDialog } from '@/components/ui/isi-dialog';

const VARIAN_PESANAN: Record<MarketOrderStatus, VarianLencana1> = { PENDING: 'menunggu', CONFIRMED: 'terverifikasi', COMPLETED: 'terverifikasi', REJECTED: 'ditolak', CANCELLED: 'netral' };

/** Daftar pesanan (tab Pesanan di Riwayat): baris kartu sama dengan baris setoran (node 19274). Data: GET /market/orders/mine. */
export function DaftarPesanan1() {
  const [berjalan, setBerjalan] = useState(true);
  const { data, isLoading, isError, refetch } = useMyOrders({ active: berjalan });
  const items = data?.items ?? [];
  return (
    <div className="flex flex-col gap-3.5">
      <div role="group" aria-label="Filter pesanan" className="flex gap-2">
        <Chip1 aktif={berjalan} onClick={() => setBerjalan(true)} className={berjalan ? 'bg-hutan-900' : 'border border-krem-200'}>
          Berjalan
        </Chip1>
        <Chip1 aktif={!berjalan} onClick={() => setBerjalan(false)} className={!berjalan ? 'bg-hutan-900' : 'border border-krem-200'}>
          Semua
        </Chip1>
      </div>
      {isLoading ? <MemuatBaris1 jumlah={3} tinggi={94} label="Memuat pesanan" /> : null}
      {isError && !data ? <KeadaanGagal1 judul="Pesanan belum bisa dimuat" keterangan="Pesanan Anda tidak hilang, ini masalah koneksi. Coba lagi." onCobaLagi={() => void refetch()} /> : null}
      {!isLoading && !isError && items.length === 0 ? (
        <KeadaanKosong1
          judul={berjalan ? 'Belum ada pesanan berjalan' : 'Belum ada pesanan'}
          keterangan="Pesanan Anda dari Pasar akan muncul di sini."
          aksi={
            <Link href="/app/pasar" className="inline-flex h-12 w-full items-center justify-center rounded-full border border-pasir-200 bg-kartu px-7 text-[15px] font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
              Lihat Pasar
            </Link>
          }
        />
      ) : null}
      {items.map((o) => (
        <Link
          key={o.id}
          href={`/app/pasar/pesanan/${o.id}`}
          className="flex min-h-[94px] items-center gap-3 rounded-r1-20 border border-krem-200 bg-kartu p-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
        >
          <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-r1-16 bg-pasir-200 text-tinta-900">
            <ShoppingBag className="h-6 w-6" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
            <span className="text-[15px] font-bold text-tinta-900">{o.orderNumber}</span>
            <span className="line-clamp-1 w-full break-words text-xs text-tinta-500">{o.summary}</span>
            <span className="text-xs text-tinta-500">{tanggalPendek1(o.createdAt)}</span>
            <Lencana1 varian={VARIAN_PESANAN[o.status]} className="min-h-[23px] px-2.5 text-xs">
              {ORDER_STATUS_LABEL[o.status]}
            </Lencana1>
          </span>
          <span className="shrink-0 text-base font-bold text-tinta-900">{rupiah1(o.totalAmount)}</span>
        </Link>
      ))}
    </div>
  );
}

const TAHAP: { id: MarketOrderStatus; label: string }[] = [
  { id: 'PENDING', label: 'Menunggu' },
  { id: 'CONFIRMED', label: 'Dikonfirmasi' },
  { id: 'COMPLETED', label: 'Selesai' }
];
const KETERANGAN_STATUS: Record<MarketOrderStatus, string> = {
  PENDING: 'Pengurus akan mengonfirmasi',
  CONFIRMED: 'Pembayaran dan pengambilan disepakati lewat WhatsApp',
  COMPLETED: 'Pesanan ini sudah selesai',
  REJECTED: 'Pesanan ini ditolak oleh Pengurus',
  CANCELLED: 'Pesanan ini dibatalkan'
};
const NAMA_STATUS: Record<MarketOrderStatus, string> = { PENDING: 'Menunggu', CONFIRMED: 'Dikonfirmasi', COMPLETED: 'Selesai', REJECTED: 'Ditolak', CANCELLED: 'Dibatalkan' };

/** Kartu status pesanan (node 20753): hutan/900, status 22/700, indikator tiga langkah. Pesanan ditolak/dibatalkan tanpa indikator. */
function KartuStatusPesanan1({ kode, status, alasan }: { kode: string; status: MarketOrderStatus; alasan?: string | null }) {
  const indeks = TAHAP.findIndex((t) => t.id === status);
  return (
    <div className="relative flex flex-col gap-2.5 overflow-hidden rounded-r1-28 bg-hutan-900 p-[18px]">
      <svg aria-hidden="true" viewBox="0 0 350 170" className="pointer-events-none absolute inset-0 h-full w-full" fill="none" strokeWidth="1.2">
        <ellipse cx="299.45" cy="73.01" rx="105" ry="100" stroke="white" strokeOpacity="0.1" />
        <ellipse cx="297.47" cy="68.19" rx="82.5" ry="79" stroke="white" strokeOpacity="0.12" />
        <ellipse className="stroke-limau-400" cx="299.45" cy="66.01" rx="60" ry="57" strokeOpacity="0.18" />
        <ellipse className="stroke-limau-400" cx="297.97" cy="62.19" rx="39" ry="37" strokeOpacity="0.24" />
      </svg>
      <p className="relative text-sm font-bold tracking-[0.08em] text-limau-400">{kode}</p>
      <p className="relative text-[22px] font-bold leading-[27px] text-white">{NAMA_STATUS[status]}</p>
      <p className="relative text-base text-hutan-100">{KETERANGAN_STATUS[status]}</p>
      {alasan ? <p className="relative break-words text-sm text-hutan-100">Alasan: {alasan}</p> : null}
      {indeks >= 0 ? (
        <>
          <div aria-hidden="true" className="relative flex items-center gap-1.5">
            {TAHAP.map((t, i) => (
              <span key={t.id} className="flex flex-1 items-center gap-1.5 last:flex-none">
                <span className={cn('h-3.5 w-3.5 shrink-0 rounded-full', i < indeks ? 'bg-kuning-500 ring-2 ring-white' : i === indeks ? (i === 0 ? 'bg-kuning-500 ring-2 ring-white' : 'bg-white') : 'bg-white/40')} />
                {i < TAHAP.length - 1 ? <span className={cn('h-[3px] flex-1 rounded-sm', i < indeks ? 'bg-white' : 'bg-white/40')} /> : null}
              </span>
            ))}
          </div>
          <div className="relative flex justify-between text-sm">
            {TAHAP.map((t, i) => (
              <span key={t.id} className={cn(i === indeks ? 'font-bold text-limau-400' : 'text-hutan-100')}>
                {t.label}
              </span>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}

/** Dialog Batalkan (node 20859): ikon bahaya, alasan opsional, tombol sejajar Kembali (kiri) dan Ya, batalkan (kanan). */
function DialogBatalkanPesanan1({ buka, onTutup, onYa, sibuk }: { buka: boolean; onTutup: () => void; onYa: (alasan: string) => void; sibuk: boolean }) {
  const [alasan, setAlasan] = useState('');
  const isiRef = useRef<HTMLDivElement>(null);
  return (
    <DialogPrimitive.Root open={buka} onOpenChange={(o) => (!o ? onTutup() : undefined)}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-lapisan" />
        <IsiDialog
          ref={isiRef}
          // Frame 20782: dialog 350x333 berawal di y=200 (bukan terpusat). Fokus awal ke dialog (bukan kolom alasan) agar tidak ada ring saat dibuka.
          className={cn(kelasDialog, 'top-[min(200px,max(1rem,calc(100dvh-349px)))] max-w-[350px] -translate-y-0 items-center gap-3 p-[22px]')}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            isiRef.current?.focus();
          }}
        >
          <span aria-hidden="true" className="flex h-14 w-14 items-center justify-center rounded-full bg-bahaya-100 text-bahaya-600">
            <CircleAlert className="h-6 w-6" />
          </span>
          <DialogPrimitive.Title className="text-xl font-bold leading-6">Batalkan pesanan?</DialogPrimitive.Title>
          <DialogPrimitive.Description className="max-w-[270px] text-center text-base leading-[19px] text-tinta-500">Pesanan yang dibatalkan tidak bisa dikembalikan.</DialogPrimitive.Description>
          <div className="flex w-full flex-col gap-1.5">
            <label htmlFor="alasan-batal-pesanan" className="text-sm font-bold text-tinta-900">
              Alasan (opsional)
            </label>
            <input id="alasan-batal-pesanan" value={alasan} maxLength={300} onChange={(e) => setAlasan(e.target.value)} placeholder="Tulis alasan singkat" className="h-11 w-full rounded-r1-16 border-[1.5px] border-krem-200 bg-krem-50 px-3.5 text-base text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700" />
          </div>
          <div className="flex w-full gap-3">
            <Tombol1 varian="garis" onClick={onTutup} className="h-14 flex-1 border-[1.5px] border-krem-200 px-4 text-base text-tinta-900">
              Kembali
            </Tombol1>
            <Tombol1 disabled={sibuk} onClick={() => onYa(alasan.trim())} className="h-14 flex-1 bg-bahaya-600 px-4 text-base hover:bg-bahaya-600">
              {sibuk ? 'Memproses...' : 'Ya, batalkan'}
            </Tombol1>
          </div>
        </IsiDialog>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** Pesanan detail Anggota 1.0 (frame 20396, 20782): GET /market/orders/:id, PATCH /market/orders/:id/status. */
export function PesananDetailAnggota1() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { data: order, isLoading, isError, error, refetch } = useMarketOrder(params.id, 'BUYER');
  const ubah = useChangeOrderStatus();
  const [dialog, setDialog] = useState(false);

  function kembali() {
    if (typeof window !== 'undefined' && window.history.length > 1) router.back();
    else router.replace('/app/riwayat?tab=pesanan');
  }

  async function batalkan(alasan: string) {
    if (!order) return;
    try {
      await ubah.mutateAsync({ id: order.id, status: 'CANCELLED', reason: alasan || undefined });
      toast.success('Pesanan dibatalkan');
      setDialog(false);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Pesanan belum bisa dibatalkan. Coba lagi.');
      setDialog(false);
      void refetch();
    }
  }

  const tidakAda = error instanceof ApiError && error.status === 404;
  return (
    <div>
      <AppBarDetail1 judul="Detail Pesanan" onKembali={kembali} />
      <div className="flex flex-col gap-3.5 px-5 pb-8">
        {isLoading ? <MemuatBaris1 jumlah={3} tinggi={120} label="Memuat pesanan" /> : null}
        {isError && !order ? (
          tidakAda ? (
            <KeadaanKosong1 judul="Pesanan tidak ditemukan" keterangan="Pesanan ini tidak ada atau bukan milik Anda." />
          ) : (
            <KeadaanGagal1 judul="Pesanan belum bisa dimuat" keterangan="Periksa koneksi internet, lalu coba lagi." onCobaLagi={() => void refetch()} />
          )
        ) : null}
        {order ? (
          <>
            <KartuStatusPesanan1 kode={order.orderNumber} status={order.status} alasan={order.statusReason} />
            <Kartu1 className="flex flex-col gap-2.5 border-krem-200 p-4">
              <h2 className="text-sm font-bold tracking-[0.08em] text-tinta-500">PRODUK</h2>
              {order.lines.map((l) => (
                <div key={l.productId} className="flex items-start justify-between gap-3">
                  <span className="min-w-0 break-words text-[15px] text-tinta-900">
                    {l.qty} × {l.productName}
                  </span>
                  <span className="shrink-0 text-base font-bold leading-[19px] text-tinta-900">{rupiah1(l.subtotal)}</span>
                </div>
              ))}
              <div className="h-px bg-krem-200" />
              <div className="flex items-center justify-between">
                <span className="text-lg font-bold text-tinta-900">Total</span>
                <span className="text-xl font-bold leading-6 text-hutan-700">{rupiah1(order.totalAmount)}</span>
              </div>
              {order.note ? <p className="break-words text-sm text-tinta-500">Catatan: {order.note}</p> : null}
            </Kartu1>
            {order.contact ? (
              <Kartu1 className="flex flex-col gap-2.5 border-krem-200 p-4">
                <h2 className="text-sm font-bold tracking-[0.08em] text-tinta-500">NARAHUBUNG KOMUNITAS</h2>
                <p className="text-lg font-bold text-tinta-900">{order.contact.name ?? 'Narahubung belum diatur'}</p>
                {order.contact.waUrl && /^https:\/\/wa\.me\/[0-9]{9,15}$/.test(order.contact.waUrl) ? (
                  <a
                    href={`${order.contact.waUrl}?text=${encodeURIComponent(`Halo, saya ingin menanyakan pesanan ${order.orderNumber} di Pasar ${order.komunitas.name}: ${order.lines.length} produk, total ${rupiah1(order.totalAmount)}.`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-[52px] w-full items-center justify-center rounded-full border-[1.5px] border-daun-600 bg-kartu px-3 text-base font-bold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
                  >
                    Hubungi Narahubung (WhatsApp)
                  </a>
                ) : null}
              </Kartu1>
            ) : null}
            {order.status === 'PENDING' ? (
              <Tombol1 varian="bahaya" disabled={ubah.isPending} onClick={() => setDialog(true)} className="h-[52px] border-[1.5px] text-base">
                Batalkan Pesanan
              </Tombol1>
            ) : null}
            {order.status === 'CONFIRMED' ? <p className="text-center text-sm text-tinta-500">Untuk membatalkan pesanan yang sudah dikonfirmasi, hubungi Pengurus lewat WhatsApp.</p> : null}
          </>
        ) : null}
      </div>
      <DialogBatalkanPesanan1 buka={dialog} onTutup={() => setDialog(false)} onYa={(a) => void batalkan(a)} sibuk={ubah.isPending} />
    </div>
  );
}
