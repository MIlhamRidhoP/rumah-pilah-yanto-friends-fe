'use client';

import { useSession } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { DEFAULT_EVENT_POINTS, DEFAULT_KEAKTIFAN_POINTS, DEFAULT_POINTS_PER_KG } from '@/lib/points';
import type { PointRules } from '@green-community/types';

/**
 * The platform's current point-earning rules (admin-configured), falling back to the defaults while loading/unset.
 * `isLoaded`/`isError` membedakan nilai server dari nilai bawaan (C08): form yang MENULIS aturan harus menunggu `isLoaded`.
 */
export function usePointRules(): PointRules & { isLoading: boolean; isLoaded: boolean; isError: boolean; refetch: () => void } {
  const api = useApi();
  const { status } = useSession();
  const query = useQuery({
    queryKey: ['point-rules'],
    queryFn: () => api<PointRules>('/point-rules'),
    // The endpoint needs a token: firing before the session loads gets a 401, which signs the user out.
    enabled: status === 'authenticated'
  });
  return {
    pointsPerKg: query.data?.pointsPerKg ?? DEFAULT_POINTS_PER_KG,
    keaktifanPoints: query.data?.keaktifanPoints ?? DEFAULT_KEAKTIFAN_POINTS,
    eventPoints: query.data?.eventPoints ?? DEFAULT_EVENT_POINTS,
    updatedAt: query.data?.updatedAt ?? '',
    isLoading: query.isLoading,
    isLoaded: !!query.data,
    isError: query.isError,
    refetch: () => void query.refetch()
  };
}
