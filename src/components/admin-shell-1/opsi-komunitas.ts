import { useQuery } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import type { KomunitasSummary, PaginatedData } from '@green-community/types';
import { useApi } from '@/hooks/use-api';
import type { OpsiPilihan } from '@/components/admin-1';

/** Daftar komunitas untuk filter "Komunitas" (dibatasi wilayah Admin Wilayah oleh BE). Dipakai Antrean, Laporan, Jejak audit. */
export function useOpsiKomunitas(aktif = true) {
  const api = useApi();
  const { status } = useSession();
  return useQuery({
    queryKey: ['admin-opsi-komunitas'],
    queryFn: () => api<PaginatedData<KomunitasSummary>>('/komunitas', { query: { page: 1, pageSize: 500 } }),
    enabled: aktif && status === 'authenticated',
    staleTime: 5 * 60_000,
    select: (d): OpsiPilihan[] => [{ value: 'ALL', label: 'Semua' }, ...d.items.map((k) => ({ value: k.id, label: k.name }))]
  });
}
