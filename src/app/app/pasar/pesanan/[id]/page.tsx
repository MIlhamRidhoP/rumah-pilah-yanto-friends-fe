'use client';

import { useParams, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { AlertTriangle, Hourglass } from 'lucide-react';
import { AppBar } from '@/components/app-shell/app-bar';
import { ORDER_STATUS_LABEL, ORDER_STATUS_VARIANT } from '@/components/pasar/labels';
import { ErrorState, LoadingList } from '@/components/pasar/states';
import { WaButton } from '@/components/pasar/wa-button';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useChangeOrderStatus, useMarketOrder } from '@/hooks/use-market';
import { ApiError } from '@/lib/api-client';
import { formatDateTime, formatRupiah, waitingSinceLabel } from '@/lib/format';
import type { MarketOrderStatus } from '@green-community/types';
import { PesananDetailAnggota1 } from '@/components/anggota-1/pesanan';
import { PesananDetailStaf1 } from '@/components/staf-1/pasar-kelola';

type Target = Exclude<MarketOrderStatus, 'PENDING'>;

const STATUS_NOTE: Partial<Record<MarketOrderStatus, string>> = {
  CONFIRMED: 'Pesanan sudah dikonfirmasi. Pembayaran, ongkos kirim, dan pengambilan disepakati lewat WhatsApp.',
  COMPLETED: 'Pesanan ini sudah selesai.',
  REJECTED: 'Pesanan ini ditolak oleh Pengurus.',
  CANCELLED: 'Pesanan ini dibatalkan.'
};

/** Detail pesanan untuk pembeli dan Pengurus; tombol aksi mengikuti `viewerRole` dan status (server tetap menjaga aturan transisi). */
function PesananDetailLama() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const confirm = useConfirm();
  const { membership } = useActiveMembership();
  // Keputusan tim No. 82: pesanan milik Pengurus sendiri ditampilkan mengikuti peran aktif yang sedang dipakai.
  const preferredRole = membership ? (membership.role === 'PENGURUS' ? 'PENGURUS' : 'BUYER') : undefined;
  const { data: order, isLoading, isError, error, refetch } = useMarketOrder(params.id, preferredRole);
  const change = useChangeOrderStatus();

  async function act(status: Target, copy: { title: string; description: string; confirmLabel: string; destructive?: boolean; reason?: boolean }) {
    if (!order) return;
    const { confirmed, reason } = await confirm({
      title: copy.title,
      description: copy.description,
      confirmLabel: copy.confirmLabel,
      destructive: copy.destructive,
      reason: copy.reason ? { label: 'Alasan (opsional)', placeholder: 'Tulis singkat, tanpa nomor telepon' } : undefined
    });
    if (!confirmed) return;
    try {
      await change.mutateAsync({ id: order.id, status, reason: reason.trim() || undefined });
      toast.success('Status pesanan diperbarui');
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Status belum bisa diubah. Coba lagi.');
      void refetch(); // status mungkin sudah diubah pihak lain (409): tampilkan keadaan terbaru
    }
  }

  const isPengurus = order?.viewerRole === 'PENGURUS';

  // B22: dibuka langsung (tab baru/tautan luar) tidak punya riwayat di dalam aplikasi; kembali ke daftar pesanan, bukan keluar.
  function goBack() {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
      return;
    }
    router.replace(isPengurus ? '/app/pasar/kelola' : '/app/riwayat?tab=pesanan');
  }

  return (
    <div>
      <AppBar title="Detail Pesanan" onBack={goBack} />
      {isLoading ? (
        <div className="p-4">
          <LoadingList rows={3} label="Memuat pesanan" />
        </div>
      ) : null}
      {isError && !order ? (
        <ErrorState message={error instanceof ApiError && error.status === 404 ? 'Pesanan tidak ditemukan.' : 'Pesanan belum bisa dimuat.'} onRetry={error instanceof ApiError && error.status === 404 ? undefined : () => refetch()} />
      ) : null}

      {order ? (
        <div className="flex flex-col gap-3 p-4">
          {order.isOwnOrder ? (
            <div className="flex items-start gap-2 rounded-lg border border-gold/40 bg-gold-soft p-3 text-xs text-gold-deep">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {isPengurus
                  ? 'Perhatian: pesanan ini atas nama Anda sendiri. Sebaiknya minta Pengurus lain memprosesnya untuk menghindari konflik kepentingan.'
                  : 'Ini adalah pesanan Anda sendiri. Anda sedang melihatnya dalam mode Pembeli.'}
              </span>
            </div>
          ) : null}
          <div className="rounded-lg border border-border bg-card p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-display text-base font-extrabold text-ink">{order.orderNumber}</div>
                <div className="text-xs text-muted">Dipesan {formatDateTime(order.createdAt)}</div>
                <div className="text-xs text-muted">{order.komunitas.name}</div>
              </div>
              <Badge variant={ORDER_STATUS_VARIANT[order.status]}>{ORDER_STATUS_LABEL[order.status]}</Badge>
            </div>
            {STATUS_NOTE[order.status] ? <p className="mt-3 text-xs text-ink-2">{STATUS_NOTE[order.status]}</p> : null}
            {order.statusReason ? <p className="mt-2 break-words rounded-sm bg-surface p-2 text-xs text-ink-2">Alasan: {order.statusReason}</p> : null}
            {order.cancelledBy ? <p className="mt-1 text-[11px] text-muted">Dibatalkan oleh {order.cancelledBy === 'BUYER' ? 'pembeli' : 'Pengurus'}.</p> : null}
            {isPengurus && order.status === 'PENDING' ? (
              <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-gold-deep">
                <Hourglass className="h-3.5 w-3.5" aria-hidden="true" />
                {waitingSinceLabel(order.createdAt)}
              </p>
            ) : null}
          </div>

          <div className="rounded-lg border border-border bg-card p-4">
            <h3 className="mb-2 text-sm font-bold text-ink">Produk</h3>
            <ul className="flex flex-col divide-y divide-border">
              {order.lines.map((l) => (
                <li key={l.productId} className="flex flex-col gap-1 py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <span className="min-w-0 break-words text-sm font-semibold text-ink">{l.productName}</span>
                    <span className="shrink-0 text-sm font-bold text-ink">Rp {formatRupiah(l.subtotal)}</span>
                  </div>
                  <span className="text-xs text-muted">
                    {l.qty} {l.unit} x Rp {formatRupiah(l.unitPrice)}
                  </span>
                  {isPengurus && order.status === 'PENDING' && typeof l.currentStock === 'number' ? (
                    <span
                      className={`text-[11px] font-semibold ${l.currentStock < l.qty ? 'text-danger' : 'text-ink-2'}`}
                    >
                      Stok tersedia {l.currentStock} {l.unit} · dipesan {l.qty} {l.unit}
                      {l.currentStock < l.qty ? ' (stok kurang)' : ''}
                    </span>
                  ) : null}
                  {isPengurus && order.status === 'PENDING' && l.currentStatus && l.currentStatus !== 'ACTIVE' ? (
                    <span className="flex items-start gap-1.5 rounded-sm bg-danger-soft p-1.5 text-[11px] font-semibold text-danger">
                      <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
                      Produk sedang tidak aktif. Aktifkan dulu produknya sebelum mengonfirmasi pesanan.
                    </span>
                  ) : null}
                  {isPengurus && l.priceChanged ? (
                    <span className="flex items-start gap-1.5 rounded-sm bg-gold-soft p-1.5 text-[11px] text-gold-deep">
                      <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
                      Harga produk sekarang {l.currentPrice === null ? 'tidak tersedia' : `Rp ${formatRupiah(l.currentPrice ?? 0)}`}; pesanan memakai harga yang disepakati saat kirim.
                    </span>
                  ) : null}
                  {isPengurus && l.ownProduct ? <span className="text-[11px] font-semibold text-gold-deep">Produk milik pembeli sendiri: periksa pesanan ini.</span> : null}
                </li>
              ))}
            </ul>
            <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
              <span className="text-sm font-semibold text-ink-2">Total</span>
              <span className="font-display text-base font-extrabold text-primary">Rp {formatRupiah(order.totalAmount)}</span>
            </div>
            {order.note ? <p className="mt-3 break-words rounded-sm bg-surface p-2 text-xs text-ink-2">Catatan: {order.note}</p> : null}
          </div>

          {isPengurus && order.buyer ? (
            <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-4">
              <h3 className="text-sm font-bold text-ink">Pembeli</h3>
              <p className="break-words text-sm text-ink-2">{order.buyer.name}</p>
              <WaButton
                waUrl={order.buyer.waUrl}
                label="Hubungi Pembeli (WhatsApp)"
                text={`Halo, ini Pengurus ${order.komunitas.name} tentang pesanan ${order.orderNumber} di Pasar (total Rp ${formatRupiah(order.totalAmount)}).`}
              />
            </div>
          ) : null}
          {!isPengurus && order.contact ? (
            <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-4">
              <h3 className="text-sm font-bold text-ink">Narahubung komunitas</h3>
              {order.contact.name ? <p className="break-words text-sm text-ink-2">{order.contact.name}</p> : <p className="text-xs text-muted">Narahubung belum diatur.</p>}
              <WaButton
                waUrl={order.contact.waUrl}
                label="Hubungi Narahubung (WhatsApp)"
                text={`Halo, saya ingin menanyakan pesanan ${order.orderNumber} di Pasar ${order.komunitas.name}: ${order.lines.length} produk, total Rp ${formatRupiah(order.totalAmount)}.`}
              />
            </div>
          ) : null}

          <div className="flex flex-col gap-2">
            {order.viewerRole === 'BUYER' && order.status === 'PENDING' ? (
              <Button
                variant="outline"
                className="h-11 w-full"
                disabled={change.isPending}
                onClick={() => act('CANCELLED', { title: 'Batalkan pesanan?', description: 'Pesanan yang dibatalkan tidak bisa dikembalikan.', confirmLabel: 'Batalkan Pesanan', destructive: true, reason: true })}
              >
                Batalkan Pesanan
              </Button>
            ) : null}
            {order.viewerRole === 'BUYER' && order.status === 'CONFIRMED' ? <p className="text-center text-xs text-muted">Untuk membatalkan pesanan yang sudah dikonfirmasi, hubungi Pengurus lewat WhatsApp.</p> : null}

            {isPengurus && order.status === 'PENDING' ? (
              <>
                <Button className="h-11 w-full" disabled={change.isPending} onClick={() => act('CONFIRMED', { title: 'Konfirmasi pesanan?', description: 'Stok seluruh produk dalam pesanan akan dikurangi. Bila ada produk yang stoknya kurang, pesanan tidak jadi dikonfirmasi.', confirmLabel: 'Konfirmasi' })}>
                  {change.isPending ? 'Memproses...' : 'Konfirmasi Pesanan'}
                </Button>
                <Button variant="outline" className="h-11 w-full" disabled={change.isPending} onClick={() => act('REJECTED', { title: 'Tolak pesanan?', description: 'Pembeli akan diberi tahu. Stok tidak berubah.', confirmLabel: 'Tolak Pesanan', destructive: true, reason: true })}>
                  Tolak Pesanan
                </Button>
              </>
            ) : null}
            {isPengurus && order.status === 'CONFIRMED' ? (
              <>
                <Button className="h-11 w-full" disabled={change.isPending} onClick={() => act('COMPLETED', { title: 'Tandai selesai?', description: 'Pesanan yang selesai tidak bisa diubah lagi.', confirmLabel: 'Tandai Selesai' })}>
                  {change.isPending ? 'Memproses...' : 'Tandai Selesai'}
                </Button>
                <Button variant="outline" className="h-11 w-full" disabled={change.isPending} onClick={() => act('CANCELLED', { title: 'Batalkan pesanan?', description: 'Gunakan setelah disepakati dengan pembeli lewat WhatsApp. Stok produk akan dikembalikan.', confirmLabel: 'Batalkan Pesanan', destructive: true, reason: true })}>
                  Batalkan Pesanan
                </Button>
              </>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** ANGGOTA memakai tampilan Anggota 1.0 (frame 20396, 20782); PETUGAS/PENGURUS memakai detail pesanan staf 1.0 (Pengurus 1.0 128012); lainnya tetap tampilan lama. */
export default function PesananDetailPage() {
  const { membership } = useActiveMembership();
  if (membership?.role === 'ANGGOTA') return <PesananDetailAnggota1 />;
  if (membership?.role === 'PETUGAS' || membership?.role === 'PENGURUS') return <PesananDetailStaf1 />;
  return <PesananDetailLama />;
}
