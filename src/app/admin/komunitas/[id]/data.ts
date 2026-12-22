'use client';

import { useQuery } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { useApi } from '@/hooks/use-api';
import type { KomunitasDetail, PaginatedData } from '@green-community/types';
import type { AnggotaBaris } from '../data';

/** GET /komunitas/:id untuk Admin (Admin A2 butir 11): detail lengkap + ringkasan bulan ini + ambang anomali efektif + hitungan staf. */
export type DetailAdmin = KomunitasDetail & {
  ringkasan?: {
    period: { dateFrom: string; dateTo: string };
    weightKg: number;
    depositCount: number;
    pendingCount: number;
    pendingOlderThan48h: number;
    noActiveStaff: boolean;
    memberCount: number;
    attention: boolean;
  };
  anomalyEffective?: {
    unusualWeightKg: number;
    pendingDays: number;
    correctionsPerDeposit: number;
    correctionsPerRecorder: number;
    paperDiffTolerance: number;
    overridden?: Record<string, boolean> | string[] | boolean;
  };
  /** BE (Admin Wilayah): true bila komunitas di luar wilayah tugas admin. Cadangan: bandingkan kecamatan dengan `regionScope` sesi. */
  diLuarWilayah?: boolean;
  pengurusCount?: number;
  petugasCount?: number;
  suspendedByName?: string | null;
  suspensionReason?: string | null;
} & Record<string, unknown>;

/**
 * Komunitas di luar wilayah tugas Admin Wilayah? Super Admin tidak pernah dibatasi. Utamakan `diLuarWilayah` dari BE;
 * cadangan: kecamatan komunitas dibanding `regionScope` sesi (tanpa membedakan huruf besar/kecil, sama dengan pagar BE).
 */
export function komunitasDiLuarWilayah(d: Pick<DetailAdmin, 'diLuarWilayah' | 'kecamatan'> | undefined, regionScope: string | null | undefined, superAdmin: boolean): boolean {
  if (!d || superAdmin) return false;
  if (typeof d.diLuarWilayah === 'boolean') return d.diLuarWilayah;
  const wilayah = regionScope?.trim().toLowerCase();
  const kecamatan = typeof d.kecamatan === 'string' ? d.kecamatan.trim().toLowerCase() : '';
  return !!wilayah && !!kecamatan && wilayah !== kecamatan;
}

export const kunciDetailAdmin = (id: string) => ['admin-komunitas-profile', id] as const;

export function useDetailAdmin(id: string) {
  const api = useApi();
  const { status } = useSession();
  return useQuery({ queryKey: kunciDetailAdmin(id), queryFn: () => api<DetailAdmin>(`/komunitas/${id}`), enabled: status === 'authenticated' && !!id });
}

export function useAnggotaKomunitas(id: string, halaman: number, role?: string) {
  const api = useApi();
  const { status } = useSession();
  return useQuery({
    queryKey: ['admin-komunitas-members', id, halaman, role ?? 'ALL'],
    queryFn: () => api<PaginatedData<AnggotaBaris & { joinedAt?: string }>>(`/komunitas/${id}/members`, { query: { page: halaman, pageSize: 10, role } }),
    enabled: status === 'authenticated' && !!id
  });
}
