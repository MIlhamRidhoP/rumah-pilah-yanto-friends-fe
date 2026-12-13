import { useQuery, type QueryClient } from '@tanstack/react-query';
import type { KomunitasSummary, PaginatedData } from '@green-community/types';
import { useSession } from 'next-auth/react';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import type { VarianLencana } from '@/components/admin-1';

/** Satu baris GET /events. */
export interface EventItem {
  id: string;
  title: string;
  description: string;
  location: string | null;
  startsAt: string;
  endsAt: string | null;
  pointsReward: number;
  pointsAwardedAt?: string | null;
  capacity: number | null;
  participantCount: number;
  komunitasCount: number;
  /** Lencana lingkup: GLOBAL dibuat Admin, KOMUNITAS dibuat Pengurus. */
  scope?: 'GLOBAL' | 'KOMUNITAS';
  komunitasId?: string | null;
  komunitasName?: string | null;
  /** Status turunan BE; dibatalkan lebih dulu dari selesai. */
  status?: 'AKAN_DATANG' | 'BERLANGSUNG' | 'SELESAI' | 'DIBATALKAN';
  cancelledAt?: string | null;
  cancelReason?: string | null;
  organizerRole?: 'ADMIN' | 'PENGURUS';
  /** Pembuat: ADMIN, PENGURUS, atau null (event lama tanpa pembuat tercatat). */
  dibuatOleh?: 'ADMIN' | 'PENGURUS' | null;
}

export interface PesertaEvent {
  id: string;
  registeredAt: string;
  qualifiedAt?: string | null;
  membership: { id: string; memberCode: string | null; komunitasId?: string; komunitas?: { name: string }; user: { name: string } };
}

/** GET /events/:id (admin global melihat semua peserta). */
export interface EventDetail extends EventItem {
  participants: PesertaEvent[];
}

export type StatusEvent = 'AKAN_DATANG' | 'BERLANGSUNG' | 'SELESAI' | 'DIBATALKAN';

export const LABEL_STATUS: Record<StatusEvent, string> = { AKAN_DATANG: 'Akan datang', BERLANGSUNG: 'Berlangsung', SELESAI: 'Selesai', DIBATALKAN: 'Dibatalkan' };
export const VARIAN_STATUS: Record<StatusEvent, VarianLencana> = { AKAN_DATANG: 'netral', BERLANGSUNG: 'sukses', SELESAI: 'nonaktif', DIBATALKAN: 'bahaya' };

/** Hasil GET /events/:id/award-preview (BE A4). */
export interface PratinjauPoin {
  penerima: number;
  totalPoin: number;
  pointsPerParticipant: number;
  pesertaTerdaftar: number;
  sudahDibagikan: boolean;
  pointsAwardedAt: string | null;
  dibatalkan: boolean;
}

export const ALASAN_MIN = 5;
export const ALASAN_MAKS = 300;

/**
 * Admin wajib beralasan (5..300) bila mengubah/menghapus/membatalkan/membagikan poin event KOMUNITAS yang bukan buatan Admin
 * (buatan Pengurus atau tanpa pembuat). Event Global dan event komunitas buatan Admin: alasan opsional (aturan BE adminGate).
 */
export const alasanWajib = (e: Pick<EventItem, 'scope' | 'komunitasId' | 'dibuatOleh'>) => (e.scope ? e.scope === 'KOMUNITAS' : !!e.komunitasId) && e.dibuatOleh !== 'ADMIN';

/** Admin Wilayah (bukan Super Admin) hanya membaca event Global. */
export const bisaDiubah = (e: Pick<EventItem, 'scope' | 'komunitasId'>, superAdmin: boolean) => superAdmin || (e.scope ? e.scope === 'KOMUNITAS' : !!e.komunitasId);

export const labelDibuatOleh = (e: Pick<EventItem, 'dibuatOleh' | 'scope'>) => (e.dibuatOleh === 'ADMIN' ? 'Admin' : e.dibuatOleh === 'PENGURUS' ? 'Pengurus' : e.scope === 'GLOBAL' ? 'Admin' : 'Tidak tercatat');
export const labelSasaran = (e: Pick<EventItem, 'scope' | 'komunitasName'>) => (e.scope === 'KOMUNITAS' ? (e.komunitasName ?? 'Komunitas') : 'Semua komunitas');

export const pesanGalat = (err: unknown, cadangan: string) => (err instanceof ApiError && err.message ? err.message : cadangan);

export function statusEvent(e: Pick<EventItem, 'startsAt' | 'endsAt' | 'status' | 'cancelledAt'>, sekarang = Date.now()): StatusEvent {
  if (e.cancelledAt) return 'DIBATALKAN';
  if (e.status) return e.status;
  const mulai = new Date(e.startsAt).getTime();
  const selesai = e.endsAt ? new Date(e.endsAt).getTime() : mulai;
  if (sekarang < mulai) return 'AKAN_DATANG';
  if (sekarang > selesai) return 'SELESAI';
  return 'BERLANGSUNG';
}

/** Nilai untuk <input type="datetime-local"> dari ISO (waktu lokal peramban). */
export function keInputLokal(iso: string): string {
  const d = new Date(iso);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

export function sekarangLokal(): string {
  return keInputLokal(new Date().toISOString());
}

export const tanggalPanjang = (iso: string) =>
  new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso));

export const waktuLengkap = (iso: string) =>
  new Intl.DateTimeFormat('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));

export const tanggalSingkat = (iso: string) =>
  new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso));

export function muatUlangEvent(qc: QueryClient, id?: string) {
  void qc.invalidateQueries({ queryKey: ['admin-events'] });
  if (id) {
    void qc.invalidateQueries({ queryKey: ['admin-event-participants', id] });
    void qc.invalidateQueries({ queryKey: ['admin-event-award-preview', id] });
  }
}

/** GET /events/:id/award-preview: penerima, total poin, sudah dibagikan. `aktif` false = tidak diambil (mis. event Global bagi Admin Wilayah). */
export function usePratinjauPoin(id: string | undefined, aktif = true) {
  const api = useApi();
  const { status } = useSession();
  return useQuery({
    queryKey: ['admin-event-award-preview', id],
    queryFn: () => api<PratinjauPoin>(`/events/${id}/award-preview`),
    enabled: status === 'authenticated' && !!id && aktif
  });
}

/** GET /events/:id. Kunci sama untuk dialog Peserta, kartu poin, dan dialog bagikan. */
export function useDetailEvent(id: string | undefined) {
  const api = useApi();
  const { status } = useSession();
  return useQuery({
    queryKey: ['admin-event-participants', id],
    queryFn: () => api<EventDetail>(`/events/${id}`),
    enabled: status === 'authenticated' && !!id
  });
}

export const namaPeserta = (p: PesertaEvent) => p.membership.user.name;
export const keteranganPeserta = (p: PesertaEvent) =>
  [p.membership.komunitas?.name, p.membership.memberCode ?? 'Tanpa kode anggota'].filter(Boolean).join(' · ');

/** GET /komunitas (BE sudah membatasi Admin Wilayah ke wilayahnya). Kunci sama dengan halaman Hadiah, Katalog, dan Setoran. */
export function useDaftarKomunitas() {
  const api = useApi();
  const { status } = useSession();
  return useQuery({
    queryKey: ['komunitas-scope-options'],
    queryFn: () => api<PaginatedData<KomunitasSummary>>('/komunitas', { query: { page: 1, pageSize: 500 } }),
    enabled: status === 'authenticated'
  });
}
