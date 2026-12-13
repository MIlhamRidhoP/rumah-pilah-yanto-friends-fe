'use client';

import { useQuery } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import type { CorrectionRequestListResponse } from '@green-community/types';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { WAITING_POLL_MS } from '@/lib/query-keys';

/**
 * Jumlah pengajuan koreksi berstatus PENDING untuk lencana menu (koreksi bertingkat).
 * PENGURUS: semua milik komunitas; PETUGAS: hanya miliknya (BE yang menyaring). Peran lain tidak memanggil BE.
 * Kunci diawali 'correction-requests' agar ikut di-invalidate bersama daftar pengajuan.
 */
export function useJumlahPengajuanKoreksi(): number {
  const api = useApi();
  const { status } = useSession();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  const staf = membership?.role === 'PENGURUS' || membership?.role === 'PETUGAS';
  const q = useQuery({
    queryKey: ['correction-requests', 'jumlah', komunitasId],
    queryFn: () =>
      api<CorrectionRequestListResponse>(`/komunitas/${komunitasId}/correction-requests`, { query: { status: 'PENDING', page: 1, pageSize: 1 } }),
    enabled: status === 'authenticated' && !!komunitasId && staf,
    refetchInterval: WAITING_POLL_MS
  });
  return q.data?.total ?? 0;
}
