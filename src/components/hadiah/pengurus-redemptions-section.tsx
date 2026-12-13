'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Check, Gift, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
 * `gaya1`: tampilan Pengurus 1.0 (judul 17/700 tinta-900, kartu bg-kartu rounded-r1-20 border pasir-200, teks kosong 13 tinta-500). Hanya data tampilan berubah;
 * dipakai Beranda Pengurus 1.0. Tempat lain (app/page.tsx, tabungan) tetap gaya lama.
 */
export function PengurusRewardRedemptions({ komunitasId, className, gaya1 = false }: { komunitasId: string; className?: string; gaya1?: boolean }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const [cancelTarget, setCancelTarget] = useState<ManagedRewardRedemption | null>(null);
  const [cancelReason, setCancelReason] = useState('');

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
      setCancelReason('');
      toast.success('Penukaran hadiah dibatalkan dan poin warga dikembalikan');
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal membatalkan penukaran hadiah')
  });

  const items = pendingQuery.data?.items ?? [];
  const infoCls = gaya1 ? 'text-xs leading-[15px] text-tinta-500' : 'text-[11px] text-muted';
  const kosongCls = gaya1 ? 'rounded-r1-20 border border-pasir-200 bg-kartu p-4 text-center text-[13px] leading-[17px] text-tinta-500' : 'rounded-xl border border-border bg-card p-4 text-center text-xs text-muted';

  return (
    <div className={className}>
      <div className="mb-3 flex items-center justify-between">
        <h3 className={gaya1 ? 'flex items-center gap-1.5 text-[17px] font-bold leading-[21px] text-tinta-900' : 'flex items-center gap-1.5 font-display text-base font-bold text-ink'}>
          <Gift className={gaya1 ? 'h-5 w-5 text-hutan-700' : 'h-4 w-4 text-primary'} /> Penukaran Hadiah
        </h3>
        {items.length > 0 ? <Badge variant="gold">{items.length} menunggu</Badge> : null}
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
            <div key={item.id} className={gaya1 ? 'rounded-r1-20 border border-pasir-200 bg-kartu p-4' : 'rounded-xl border border-border bg-card p-3.5 shadow-sm'}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className={gaya1 ? 'text-base font-bold leading-5 text-tinta-900' : 'text-sm font-bold text-ink'}>{item.reward?.name ?? 'Hadiah'}</div>
                  <div className={gaya1 ? 'text-sm font-semibold text-tinta-700' : 'text-xs font-semibold text-ink-2'}>{item.anggotaName}</div>
                  {item.provider ? <div className={infoCls}>Dari: {item.provider}</div> : null}
                  {item.fulfillmentInfo ? <div className={`mt-0.5 ${infoCls}`}>{item.fulfillmentInfo}</div> : null}
                  <div className={`mt-0.5 ${infoCls}`}>
                    {formatRupiah(item.pointsSpent)} poin · {formatDateTime(item.redeemedAt)}
                  </div>
                </div>
                <Badge variant="gold">Menunggu</Badge>
              </div>
              <div className="mt-3 flex gap-2">
                <Button
                  size="sm"
                  className="flex-1"
                  disabled={fulfillMutation.isPending || cancelMutation.isPending}
                  onClick={() => fulfillMutation.mutate(item.id)}
                >
                  <Check className="mr-1 h-3.5 w-3.5" /> Sudah diserahkan
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1 text-danger"
                  disabled={fulfillMutation.isPending || cancelMutation.isPending}
                  onClick={() => {
                    setCancelTarget(item);
                    setCancelReason('');
                  }}
                >
                  <X className="mr-1 h-3.5 w-3.5" /> Batalkan
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={!!cancelTarget} onOpenChange={(open) => !open && setCancelTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Batalkan penukaran hadiah?</DialogTitle>
            <DialogDescription>
              {cancelTarget
                ? `${cancelTarget.anggotaName} · ${cancelTarget.reward?.name ?? 'Hadiah'} (${formatRupiah(cancelTarget.pointsSpent)} poin akan dikembalikan).`
                : ''}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div>
              <Label htmlFor="pengurus-cancel-reason">Alasan pembatalan (wajib)</Label>
              <Input
                id="pengurus-cancel-reason"
                maxLength={300}
                placeholder="Mis. Barang hadiah sedang kosong di posko"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setCancelTarget(null)}>
                Tutup
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={cancelMutation.isPending || !cancelTarget || cancelReason.trim().length === 0}
                onClick={() =>
                  cancelTarget && cancelMutation.mutate({ id: cancelTarget.id, reason: cancelReason.trim() })
                }
              >
                {cancelMutation.isPending ? 'Membatalkan...' : 'Batalkan Penukaran'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
