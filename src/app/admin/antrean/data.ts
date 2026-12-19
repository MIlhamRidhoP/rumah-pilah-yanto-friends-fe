import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import type { AdminQueueItem, AdminQueueItems, AdminQueueJenis, AnomalyKind, AnomalyTingkat } from '@green-community/types';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';

export const pesanGalat = (err: unknown, cadangan: string) => (err instanceof ApiError && err.message ? err.message : cadangan);

export const UKURAN_HALAMAN = 20;
export const KUNCI_DAFTAR_ANTREAN = ['admin-action-queue-items'] as const;

/** Keparahan desain: TINGGI = Mendesak, SEDANG = Perhatian, RENDAH = Biasa (frame 150502, 231983). */
export const LABEL_KEPARAHAN: Record<AnomalyTingkat, string> = { TINGGI: 'Mendesak', SEDANG: 'Perhatian', RENDAH: 'Biasa' };
export const URUT_KEPARAHAN: AnomalyTingkat[] = ['TINGGI', 'SEDANG', 'RENDAH'];

export const LABEL_KIND: Record<AnomalyKind, string> = {
  BERAT_TIDAK_LAZIM: 'Berat tidak lazim',
  SETORAN_GANDA: 'Setoran ganda',
  MENUNGGU_LAMA: 'Menunggu terlalu lama',
  KOREKSI_BERULANG: 'Koreksi berulang',
  SELISIH_KERTAS: 'Selisih kertas',
  PENARIKAN_DITOLAK: 'Penarikan ditolak',
  SELISIH_PENYELESAIAN: 'Selisih penyelesaian',
  KODE_TIDAK_DI_KATALOG: 'Kode tidak ada di katalog'
};

export const LABEL_JENIS: Record<AdminQueueJenis, string> = {
  ANOMALI: 'Anomali',
  SETORAN_MENUNGGU: 'Setoran',
  PENDAFTARAN_KOMUNITAS: 'Pendaftaran',
  PENUKARAN_HADIAH: 'Penukaran',
  MODERASI_FEED: 'Moderasi Feed'
};

/** Halaman tempat butir non-anomali ditindaklanjuti (aksi memakai endpoint asal tiap jenis). */
export const HREF_JENIS: Record<Exclude<AdminQueueJenis, 'ANOMALI'>, string> = {
  SETORAN_MENUNGGU: '/admin/transaksi',
  PENDAFTARAN_KOMUNITAS: '/admin/komunitas',
  PENUKARAN_HADIAH: '/admin/hadiah',
  MODERASI_FEED: '/admin/moderasi'
};

export interface ParamDaftar {
  jenis?: string;
  keparahan?: string;
  komunitasId?: string;
  q?: string;
  sort: string;
  page: number;
}

export function useDaftarAntrean(p: ParamDaftar) {
  const api = useApi();
  const { status } = useSession();
  return useQuery({
    queryKey: [...KUNCI_DAFTAR_ANTREAN, p],
    queryFn: () => api<AdminQueueItems>('/admin/action-queue/items', { query: { ...p, pageSize: UKURAN_HALAMAN } }),
    enabled: status === 'authenticated',
    placeholderData: keepPreviousData,
    retry: (n, err) => !(err instanceof ApiError && err.status === 403) && n < 2
  });
}

export const kunciButir = (b: AdminQueueItem) => b.id;

/** Nama pengaju dari data butir: anggota, narahubung/pendaftar komunitas (L11: BE mengisi memberName dan contactName), atau pencatat (anomali); moderasi tidak punya. */
export function pengaju(b: AdminQueueItem): string {
  const d = (b.data ?? {}) as Record<string, unknown>;
  const t = (d.title ?? d) as Record<string, unknown>;
  for (const k of ['memberName', 'contactName', 'recorderName']) {
    const v = d[k] ?? t[k];
    if (typeof v === 'string' && v) return v;
  }
  return '—';
}

export function umurLabel(jam: number): string {
  if (jam < 1) return 'Baru saja';
  return jam < 48 ? `${jam} jam` : `${Math.floor(jam / 24)} hari`;
}

/** Id butir anomali untuk review-bulk. */
export const butirKeReview = (b: AdminQueueItem) => ({ komunitasId: b.komunitasId as string, kind: b.kind as AnomalyKind, refId: b.refId });
