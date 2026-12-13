import { useQuery } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import type { PaginatedData } from '@green-community/types';
import { useApi } from '@/hooks/use-api';

/**
 * Hitungan lencana menu Admin 1.0 (salinan dari shell lama supaya rute 1.0 tidak bergantung pada `components/admin-shell`; perilaku sama).
 * Keputusan tim No. 88: lencana menunjukkan jumlah item yang PERLU TINDAKAN (menunggu verifikasi / moderasi), bukan total semua baris.
 * Total komunitas tetap diambil untuk subjudul.
 */
export function useNavCounts() {
  const api = useApi();
  const { status } = useSession();
  const enabled = status === 'authenticated';

  const komunitas = useQuery({
    queryKey: ['nav-count', 'komunitas'],
    queryFn: async () => {
      const [all, pending, review] = await Promise.all([
        api<PaginatedData<unknown>>('/komunitas', { query: { page: 1, pageSize: 1 } }),
        api<PaginatedData<unknown>>('/komunitas', { query: { verificationStatus: 'PENDING', page: 1, pageSize: 1 } }),
        api<PaginatedData<unknown>>('/komunitas', { query: { verificationStatus: 'REVIEW', page: 1, pageSize: 1 } })
      ]);
      return { total: all.total, actionNeeded: pending.total + review.total };
    },
    enabled
  });
  const transaksi = useQuery({
    queryKey: ['nav-count', 'transaksi'],
    queryFn: () => api<PaginatedData<unknown>>('/waste-transactions', { query: { status: 'SUBMITTED', page: 1, pageSize: 1 } }),
    enabled
  });
  const moderasi = useQuery({
    queryKey: ['nav-count', 'moderasi'],
    // RGD10: lencana = laporan yang menunggu ditindak (sama dengan kartu "Laporan Menunggu"), bukan total post.
    queryFn: () => api<PaginatedData<unknown>>('/moderation/queue', { query: { status: 'PENDING', page: 1, pageSize: 1 } }),
    enabled
  });

  return {
    komunitasTotal: komunitas.data?.total,
    komunitas: komunitas.data?.actionNeeded,
    transaksi: transaksi.data?.total,
    moderasi: moderasi.data?.total
  };
}
