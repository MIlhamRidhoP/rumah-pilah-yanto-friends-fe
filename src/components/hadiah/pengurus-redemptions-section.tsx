'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Check, Gift, X } from 'lucide-react';
import { Lencana1, Tombol1 } from '@/components/pwa-1/elemen';
import { DialogAlasan1 } from '@/components/pwa-1/sheet';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import { formatDateTime, formatRupiah } from '@/lib/format';
import { invalidateDomains, WAITING_POLL_MS } from '@/lib/query-keys';
import type { ManagedRewardRedemption, PaginatedData } from '@green-community/types';

/**
 * Keputusan tim No. 12: bagian "Penukaran Hadiah" untuk Pengurus komunitas.
 * Menampilkan penukaran Menunggu dengan cara penyerahan AMBIL_DI_KOMUNITAS milik komunitasnya,
 * beserta tombol "Sudah diserahkan" dan "Batalkan" (alasan wajib).
 */
/**
 * Tampilan Pengurus 1.0 (judul 17/700 tinta-900, kartu bg-kartu rounded-r1-20 border pasir-200, teks kosong 13 tinta-500). Dipakai Beranda Pengurus 1.0;
 * satu-satunya tampilan (gaya lama sudah dihapus karena tidak ada pemakai lain).
 */
export function PengurusRewardRedemptions({ komunitasId, className }: { komunitasId: string; className?: string }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const [cancelTarget, setCancelTarget] = useState<ManagedRewardRedemption | null>(null);

  const pendingQuery = useQuery({
    queryKey: ['reward-redemptions-manage', komunitasId, 'PENDING', 'AMBIL_DI_KOMUNITAS'],
    queryFn: () =>
      api<PaginatedData<ManagedRewardRedemption>>('/rewards/redemptions/manage', {
        query: {
          komunitasId,
          status: 'PENDING',
          method: 'AMBIL_DI_KOMUNITAS',
          pageSize: 30
        }
      }),
    enabled: !!komunitasId,
    refetchInterval: WAITING_POLL_MS
  });

  const fulfillMutation = useMutation({
    mutationFn: (id: string) => api(`/rewards/redemptions/${id}/fulfill`, { method: 'POST', body: {} }),
    onSuccess: () => {
      void invalidateDomains(queryClient, 'poin');
      toast.success('Hadiah ditandai sudah diserahkan');
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal menandai hadiah diserahkan')
  });

  const cancelMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      api(`/rewards/redemptions/${id}/cancel`, { method: 'POST', body: { reason } }),
    onSuccess: () => {
      void invalidateDomains(queryClient, 'poin');
      setCancelTarget(null);
      toast.success('Penukaran hadiah dibatalkan dan poin warga dikembalikan');
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal membatalkan penukaran hadiah')
  });

  const items = pendingQuery.data?.items ?? [];
  const infoCls = 'text-xs leading-[15px] text-tinta-500';
  const kosongCls = 'rounded-r1-20 border border-pasir-200 bg-kartu p-4 text-center text-[13px] leading-[17px] text-tinta-500';

  const sibuk = fulfillMutation.isPending || cancelMutation.isPending;

  return (
    <div className={className}>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="flex items-center gap-1.5 text-[17px] font-bold leading-[21px] text-tinta-900">
          <Gift className="h-5 w-5 text-hutan-700" aria-hidden="true" /> Penukaran Hadiah
        </h3>
        {items.length > 0 ? <Lencana1 varian="menunggu">{items.length} menunggu</Lencana1> : null}
      </div>

      {pendingQuery.isLoading ? (
        <p className={kosongCls}>Memuat penukaran hadiah...</p>
      ) : pendingQuery.isError ? (
        <p className={kosongCls}>Gagal memuat daftar penukaran hadiah.</p>
      ) : items.length === 0 ? (
        <p className={kosongCls}>
          Belum ada penukaran hadiah yang menunggu diserahkan di komunitas ini.
        </p>
      ) : (
        <div className="flex flex-col gap-2.5">
          {items.map((item) => (
            <div key={item.id} className="rounded-r1-20 border border-pasir-200 bg-kartu p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-base font-bold leading-5 text-tinta-900">{item.reward?.name ?? 'Hadiah'}</div>
                  <div className="text-sm font-semibold text-tinta-700">{item.anggotaName}</div>
                  {item.provider ? <div className={infoCls}>Dari: {item.provider}</div> : null}
                  {item.fulfillmentInfo ? <div className={`mt-0.5 ${infoCls}`}>{item.fulfillmentInfo}</div> : null}
                  <div className={`mt-0.5 ${infoCls}`}>
                    {formatRupiah(item.pointsSpent)} poin · {formatDateTime(item.redeemedAt)}
                  </div>
                </div>
                <Lencana1 varian="menunggu">Menunggu</Lencana1>
              </div>
              {/* Di HP sempit (360px) dua tombol tidak muat sebaris: Batalkan turun ke baris bawah, tidak keluar kartu. */}
              <div className="mt-3 flex flex-wrap gap-3">
                <Tombol1 className="h-12 flex-1 px-4 text-sm" disabled={sibuk} onClick={() => fulfillMutation.mutate(item.id)}>
                  <Check className="h-4 w-4" aria-hidden="true" /> Sudah diserahkan
                </Tombol1>
                <Tombol1 varian="bahaya" className="flex-1 px-4 text-sm" disabled={sibuk} onClick={() => setCancelTarget(item)}>
                  <X className="h-4 w-4" aria-hidden="true" /> Batalkan
                </Tombol1>
              </div>
            </div>
          ))}
        </div>
      )}

      <DialogAlasan1
        buka={!!cancelTarget}
        onTutup={() => setCancelTarget(null)}
        judul="Batalkan penukaran hadiah?"
        isi={
          cancelTarget
            ? `${cancelTarget.anggotaName} · ${cancelTarget.reward?.name ?? 'Hadiah'} (${formatRupiah(cancelTarget.pointsSpent)} poin akan dikembalikan).`
            : ''
        }
        labelField="Alasan pembatalan"
        keteranganLabel="(wajib, maks 300)"
        placeholder="Mis. Barang hadiah sedang kosong di posko"
        maksimum={300}
        labelAksi={cancelMutation.isPending ? 'Membatalkan...' : 'Batalkan penukaran'}
        aksiPadat
        sibuk={cancelMutation.isPending}
        onKirim={(alasan) => cancelTarget && cancelMutation.mutate({ id: cancelTarget.id, reason: alasan })}
      />
    </div>
  );
}
