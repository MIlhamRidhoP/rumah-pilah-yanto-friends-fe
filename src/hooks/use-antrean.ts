import { useQuery } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import type { AntreanKind, AntreanResponse } from '@green-community/types';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { useSavingsConfig } from '@/hooks/use-savings';
import { WAITING_POLL_MS } from '@/lib/query-keys';

/**
 * Antrean gabungan Pengurus (GET /komunitas/:id/antrean, BE 069d417). Kunci diawali 'antrean' agar ikut di-invalidate setelah aksi
 * verifikasi, pencairan, bergabung, atau koreksi. Hanya PENGURUS yang melihat semua jenis; Petugas tidak memakai hook ini.
 * `limit` bawaan 200 (maks BE) supaya pratinjau per grup tidak terdesak jenis lain (item urut tertua dulu, campur jenis).
 */
export function useAntrean(opsi: { kind?: AntreanKind; limit?: number; aktif?: boolean } = {}) {
  const { kind, limit = 200, aktif = true } = opsi;
  const api = useApi();
  const { status } = useSession();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  return useQuery({
    queryKey: ['antrean', komunitasId, kind ?? 'semua', limit],
    queryFn: () => api<AntreanResponse>(`/komunitas/${komunitasId}/antrean`, { query: { kind, limit } }),
    enabled: status === 'authenticated' && !!komunitasId && membership?.role === 'PENGURUS' && aktif,
    refetchInterval: WAITING_POLL_MS
  });
}

/** Pencairan belum aktif di server (buku tabungan rupiah mati); beda dari komunitas Poin saja (`pencairanAktif` false dari BE). */
export function usePencairanBelumAktif(): boolean {
  const { data: konfig } = useSavingsConfig();
  return konfig?.ledgerWriteEnabled === false;
}

/** Jumlah yang menunggu Pengurus: counts.total; pengajuan pencairan tidak dihitung bila pencairan belum aktif (tidak bisa diproses). */
export function jumlahAntrean(data: AntreanResponse | undefined, pencairanBelumAktif: boolean): number {
  if (!data) return 0;
  return pencairanBelumAktif ? data.counts.total - data.counts.pencairan : data.counts.total;
}

/** Hitungan ringan untuk lencana menu bawah Pengurus (limit 1: hanya counts dipakai). */
export function useJumlahAntrean(aktif: boolean): number {
  const belumAktif = usePencairanBelumAktif();
  const q = useAntrean({ limit: 1, aktif });
  return jumlahAntrean(q.data, belumAktif);
}
