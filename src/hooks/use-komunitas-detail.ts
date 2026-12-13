'use client';

import { useQuery } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import type { KomunitasDetail } from '@green-community/types';
import { useApi } from '@/hooks/use-api';

/**
 * Shared read of GET /komunitas/:id (profile + active `facilities` list). Every screen that
 * reflects a komunitas's facility set — petugas home, /app/pendataan, the petugas & anggota
 * deposit forms, Atur Harga — goes through this so they share one cache entry and can't
 * disagree.
 *
 * Kept deliberately live: a pengurus can toggle a facility from another device/session, so
 * this polls every 30s and refetches whenever the tab regains focus (overriding the app-wide
 * `refetchOnWindowFocus: false`). A petugas therefore sees the change within ~30s — or
 * instantly on returning to the app — without a manual reload. Saving Profil Komunitas still
 * invalidates the same `['komunitas-detail', id]` key for an immediate update in that tab.
 *
 * Not for the Profil Komunitas editor itself: it binds a form to this data and must not have
 * it swapped out by a background refetch mid-edit.
 */
export function useKomunitasDetail(komunitasId: string | null | undefined, options?: { enabled?: boolean }) {
  const api = useApi();
  const { status } = useSession();

  return useQuery({
    queryKey: ['komunitas-detail', komunitasId],
    queryFn: () => api<KomunitasDetail>(`/komunitas/${komunitasId}`),
    enabled: (options?.enabled ?? true) && !!komunitasId && status === 'authenticated',
    staleTime: 0,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true
  });
}
