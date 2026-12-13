import { useQuery } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';

export interface ButirAntrean {
  id: string;
  ringkasan: string;
  komunitasId: string | null;
  komunitasName: string | null;
  createdAt: string;
}

export interface KelompokAntrean {
  count: number;
  oldestAt: string | null;
  countOlderThan48h: number;
  items: ButirAntrean[];
}

/** Respons GET /admin/action-queue (BE: src/admin-action-queue). */
export interface AntreanTindakan {
  setoranMenunggu: KelompokAntrean;
  pendaftaranKomunitas: KelompokAntrean;
  penukaranHadiah: KelompokAntrean;
  moderasiFeed: KelompokAntrean;
}

export const KUNCI_ANTREAN = ['admin-action-queue'] as const;

export const totalAntrean = (a: AntreanTindakan): number =>
  a.setoranMenunggu.count + a.pendaftaranKomunitas.count + a.penukaranHadiah.count + a.moderasiFeed.count;

/** Satu query dipakai sidebar (lencana total) dan halaman /admin/antrean. 403 (Admin Wilayah tanpa wilayah) tidak diulang. */
export function useAntrean(aktif = true) {
  const api = useApi();
  const { status } = useSession();
  return useQuery({
    queryKey: KUNCI_ANTREAN,
    queryFn: () => api<AntreanTindakan>('/admin/action-queue'),
    enabled: aktif && status === 'authenticated',
    refetchInterval: 60_000,
    retry: (n, err) => !(err instanceof ApiError && err.status === 403) && n < 2
  });
}

/**
 * Total "Menunggu keputusan": jumlah perKeparahan dari GET /admin/action-queue/items tanpa filter, sumber yang sama dengan halaman
 * /admin/antrean. Dipakai lencana sidebar dan kartu Dasbor "Perlu tindakan Admin" agar angkanya sama.
 */
export function useTotalAntrean(aktif = true) {
  const api = useApi();
  const { status } = useSession();
  return useQuery({
    queryKey: ['admin-action-queue-items', 'total'],
    queryFn: async () => {
      const r = await api<{ perKeparahan: Record<string, number> }>('/admin/action-queue/items', { query: { pageSize: 1 } });
      return Object.values(r.perKeparahan).reduce((n, v) => n + v, 0);
    },
    enabled: aktif && status === 'authenticated',
    refetchInterval: 60_000,
    retry: (n, err) => !(err instanceof ApiError && err.status === 403) && n < 2
  });
}
