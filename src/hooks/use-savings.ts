'use client';

import { useSession } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import type { PaginatedData, SavingsBalance, SavingsConfig, SavingsLedgerEntrySummary } from '@green-community/types';

/** Status sakelar Tabungan Rupiah di server (keputusan tim No. 4). */
export function useSavingsConfig() {
  const api = useApi();
  const { data: session } = useSession();
  return useQuery({
    queryKey: ['savings-config'],
    queryFn: () => api<SavingsConfig>('/savings/config'),
    enabled: !!session,
    staleTime: 60_000,
    retry: 1
  });
}

/** Saldo tabungan rupiah satu keanggotaan. Tidak memanggil API sebelum sesi siap dan id ada. */
export function useSavingsBalance(membershipId?: string) {
  const api = useApi();
  const { data: session } = useSession();
  return useQuery({
    queryKey: ['savings-balance', membershipId],
    queryFn: () => api<SavingsBalance>(`/savings/${membershipId}/balance`),
    enabled: !!session && !!membershipId,
    retry: 1
  });
}

/** Riwayat buku tabungan: terbaru dulu menurut seq (urutan pencatatan). `pageSize` bertambah untuk "Muat lebih banyak". */
export function useSavingsLedger(membershipId?: string, pageSize = 20) {
  const api = useApi();
  const { data: session } = useSession();
  return useQuery({
    queryKey: ['savings-ledger', membershipId, pageSize],
    queryFn: () => api<PaginatedData<SavingsLedgerEntrySummary>>(`/savings/${membershipId}/ledger`, { query: { page: 1, pageSize } }),
    enabled: !!session && !!membershipId,
    retry: 1
  });
}
