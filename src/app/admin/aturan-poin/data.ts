import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { useApi } from '@/hooks/use-api';
import type { LeaderboardAnggotaEntry, LeaderboardKomunitasEntry, LeaderboardPeriod, LeaderboardResult } from '@green-community/types';

export { pesanGalat } from '../dashboard/data';

function useAktif() {
  const { status } = useSession();
  return status === 'authenticated';
}

export type UrutPeringkat = 'berat' | 'poin';

export const OPSI_PERIODE: { value: LeaderboardPeriod; label: string }[] = [
  { value: 'bulan', label: 'Bulan ini' },
  { value: 'tahun', label: 'Tahun ini' },
  { value: 'all_time', label: 'Sepanjang waktu' }
];
export const labelPeriodePeringkat = (p: LeaderboardPeriod) => OPSI_PERIODE.find((o) => o.value === p)?.label ?? p;

/** Bentuk jawaban BE A3: LeaderboardResult ditambah `urut` dan `dikecualikan` (komunitas dan anggota mode Rupiah saja yang tidak masuk urutan poin). */
export type HasilPeringkat<T> = LeaderboardResult<T> & { urut?: UrutPeringkat; dikecualikan?: { komunitas: number; anggota: number } };

/**
 * GET /leaderboard/komunitas (urut: `berat` bawaan atau `poin`; periode sepanjang waktu; `limit` maks 100).
 * BE tidak membatasi papan ini menurut wilayah Admin Wilayah (terbuka bagi semua pengguna): BUTUH BE bila harus dipagari.
 */
export function usePeringkatKomunitas(page: number, limit: number, urut: UrutPeringkat = 'berat') {
  const api = useApi();
  const enabled = useAktif();
  return useQuery({
    queryKey: ['admin-leaderboard', 'komunitas', page, limit, urut],
    queryFn: () => api<HasilPeringkat<LeaderboardKomunitasEntry>>('/leaderboard/komunitas', { query: { page, limit, urut: urut === 'poin' ? 'poin' : undefined } }),
    enabled,
    placeholderData: keepPreviousData
  });
}

export interface OpsiPeringkatAnggota {
  komunitasId?: string;
  period?: LeaderboardPeriod;
  urut?: UrutPeringkat;
  search?: string;
}

/** GET /leaderboard/anggota?period=bulan|tahun|all_time&search=&urut=poin; `komunitasId` kosong = semua komunitas (scope=global). */
export function usePeringkatAnggota(page: number, limit: number, { komunitasId, period = 'all_time', urut = 'berat', search }: OpsiPeringkatAnggota = {}) {
  const api = useApi();
  const enabled = useAktif();
  return useQuery({
    queryKey: ['admin-leaderboard', 'anggota', page, limit, komunitasId ?? 'semua', period, urut, search ?? ''],
    queryFn: () =>
      api<HasilPeringkat<LeaderboardAnggotaEntry>>('/leaderboard/anggota', {
        query: {
          ...(komunitasId ? { scope: 'komunitas', komunitasId } : { scope: 'global' }),
          page,
          limit,
          period,
          urut: urut === 'poin' ? 'poin' : undefined,
          search: search?.trim() || undefined
        }
      }),
    enabled,
    placeholderData: keepPreviousData
  });
}

/** Teks pengecualian mode Rupiah saja: komunitas dan anggota itu tidak masuk urutan poin. Kosong bila tidak ada yang dikecualikan. */
export function teksPengecualian(d: { komunitas: number; anggota: number } | undefined): string | null {
  if (!d || (d.komunitas === 0 && d.anggota === 0)) return null;
  return `${new Intl.NumberFormat('id-ID').format(d.komunitas)} komunitas (${new Intl.NumberFormat('id-ID').format(d.anggota)} anggota) bermode Rupiah saja tidak ikut urutan poin karena tidak memberi poin.`;
}
