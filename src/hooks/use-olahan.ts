'use client';

import { useCallback, useRef } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { buatKunciIdempoten } from '@/lib/catat-setoran';

/*
 * Hasil olahan Petugas/Pengurus (BE modul processing, prefix /komunitas/:komunitasId). Tipe respons dideklarasikan lokal (belum ada di packages/types).
 * Catat: kunci idempoten (clientRequestId) dibuat SEKALI per draf dan dipakai ulang saat kirim ulang payload yang sama.
 */

export interface JenisOlahan {
  id: string;
  name: string;
  unit: string;
  active: boolean;
}

export interface CatatanOlahan {
  id: string;
  typeId: string;
  typeName: string;
  unit: string;
  quantityKg: number;
  recordedOn: string;
  note: string | null;
  createdAt: string;
  /** Waktu koreksi terakhir (null = belum pernah dikoreksi). */
  correctedAt?: string | null;
  /** Produk Pasar yang memakai catatan ini (null = belum dijadikan produk). */
  productId?: string | null;
  /** Total kg yang dipakai produk Pasar (BE 7719615). */
  usedKg?: number;
  /** Sisa kg yang belum dipakai: quantityKg - usedKg. */
  sisaKg?: number;
  createdBy: { membershipId: string; name: string; memberCode: string | null };
}

export interface RingkasanOlahan {
  month: string;
  activeTypeCount: number;
  totalKg: number;
  perType: { typeId: string; name: string; totalKg: number; count: number }[];
  /** Hanya ada bila `granularity` dikirim (BE tahap 6-7). */
  granularity?: GranularitasOlahan;
  series?: TitikSeriOlahan[];
}

export type GranularitasOlahan = 'hari' | 'minggu' | 'bulan';

export interface TitikSeriOlahan {
  start: string;
  end: string;
  totalKg: number;
  perType: { typeId: string; totalKg: number }[];
}

export interface MasukanOlahan {
  typeId: string;
  quantityKg: number;
  recordedOn: string;
  note?: string;
}

/** Tanggal kalender WIB (YYYY-MM-DD): BE membatasi tanggal produksi dan bulan ringkasan menurut WIB. */
export function tanggalWib(d: Date = new Date()): string {
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
}

/** Paling lama 1 tahun ke belakang (sama dengan BE), dihitung dengan aritmetika UTC pada tanggal WIB. */
export function tanggalOlahanTerlama(hariIni: string): string {
  const d = new Date(`${hariIni}T00:00:00.000Z`);
  d.setUTCFullYear(d.getUTCFullYear() - 1);
  return d.toISOString().slice(0, 10);
}

export function bulanWib(d: Date = new Date()): string {
  return tanggalWib(d).slice(0, 7);
}

/** Jenis olahan aktif komunitas aktif (GET processing-types?active=true). */
export function useJenisOlahan(aktif = true) {
  const api = useApi();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  return useQuery({
    queryKey: ['olahan-jenis', komunitasId, 'aktif'],
    queryFn: () => api<JenisOlahan[]>(`/komunitas/${komunitasId}/processing-types`, { query: { active: true } }),
    enabled: !!komunitasId && aktif
  });
}

/** Ringkasan bulanan (GET processing-records/summary?month=YYYY-MM): total per jenis. */
export function useRingkasanOlahan(bulan: string, aktif = true) {
  const api = useApi();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  return useQuery({
    queryKey: ['olahan-ringkasan', komunitasId, bulan],
    queryFn: () => api<RingkasanOlahan>(`/komunitas/${komunitasId}/processing-records/summary`, { query: { month: bulan } }),
    enabled: !!komunitasId && aktif
  });
}

/** Catatan terbaru milik pemanggil (GET processing-records, satu baris; BE mengurutkan tanggal produksi menurun). */
export function useCatatanOlahanTerakhir(aktif = true) {
  const api = useApi();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  return useQuery({
    queryKey: ['olahan-terakhir', komunitasId],
    queryFn: () => api<{ items: CatatanOlahan[]; total: number }>(`/komunitas/${komunitasId}/processing-records`, { query: { page: 1, pageSize: 1 } }),
    enabled: !!komunitasId && aktif
  });
}

/** POST processing-records. `draftBaru()` dipanggil saat draf baru dimulai; kunci baru juga dibuat bila isian berubah sejak percobaan sebelumnya. */
export function useCatatOlahan() {
  const api = useApi();
  const queryClient = useQueryClient();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  const kunciRef = useRef<string>('');
  const tandaRef = useRef<string>('');

  const draftBaru = useCallback(() => {
    kunciRef.current = buatKunciIdempoten();
    tandaRef.current = '';
  }, []);

  const mutation = useMutation({
    mutationFn: (m: MasukanOlahan) => {
      const tanda = JSON.stringify(m);
      if (!kunciRef.current || (tandaRef.current && tandaRef.current !== tanda)) kunciRef.current = buatKunciIdempoten();
      tandaRef.current = tanda;
      return api<CatatanOlahan>(`/komunitas/${komunitasId}/processing-records`, {
        method: 'POST',
        body: { typeId: m.typeId, quantityKg: m.quantityKg, recordedOn: m.recordedOn, ...(m.note?.trim() ? { note: m.note.trim() } : {}), clientRequestId: kunciRef.current }
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['olahan-ringkasan'] });
      void queryClient.invalidateQueries({ queryKey: ['olahan-terakhir'] });
    }
  });

  return { mutation, draftBaru };
}

export interface StatistikPetugas {
  from: string;
  to: string;
  perDay: { date: string; count: number; kg: number }[];
  total: { count: number; kg: number };
  langsung: { count: number; kg: number };
  kertas: { count: number; kg: number };
  menunggu: { count: number; kg: number };
  sesi: { total: number; dicek: number };
}

/** GET petugas-stats?from&to (wajib, maks 92 hari): hanya setoran yang dicatat pemanggil sendiri. */
export function useStatistikPetugas(from: string, to: string) {
  const api = useApi();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  return useQuery({
    queryKey: ['petugas-stats', komunitasId, from, to],
    queryFn: () => api<StatistikPetugas>(`/komunitas/${komunitasId}/petugas-stats`, { query: { from, to } }),
    enabled: !!komunitasId
  });
}

function segarkanOlahan(qc: QueryClient) {
  for (const k of ['olahan-ringkasan', 'olahan-terakhir', 'olahan-riwayat', 'olahan-seri', 'olahan-jenis', 'olahan-tersedia']) void qc.invalidateQueries({ queryKey: [k] });
  void qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith('market') });
}

/** Semua jenis (aktif dan nonaktif) untuk Pengurus: GET processing-types tanpa filter. */
export function useSemuaJenisOlahan(aktif = true) {
  const api = useApi();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  return useQuery({
    queryKey: ['olahan-jenis', komunitasId, 'semua'],
    queryFn: () => api<JenisOlahan[]>(`/komunitas/${komunitasId}/processing-types`),
    enabled: !!komunitasId && aktif
  });
}

/** Tambah (POST) atau ubah nama/status (PATCH) jenis olahan; hanya Pengurus. 409 = nama kembar. */
export function useSimpanJenisOlahan() {
  const api = useApi();
  const qc = useQueryClient();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  return useMutation({
    mutationFn: ({ id, name, active }: { id?: string; name?: string; active?: boolean }) =>
      id
        ? api<JenisOlahan>(`/komunitas/${komunitasId}/processing-types/${id}`, { method: 'PATCH', body: { ...(name !== undefined ? { name } : {}), ...(active !== undefined ? { active } : {}) } })
        : api<JenisOlahan>(`/komunitas/${komunitasId}/processing-types`, { method: 'POST', body: { name } }),
    onSuccess: () => segarkanOlahan(qc)
  });
}

export interface FilterRiwayatOlahan {
  from?: string;
  to?: string;
  typeId?: string;
}

/** Riwayat catatan (GET processing-records), halaman demi halaman. Petugas otomatis hanya melihat catatan miliknya (BE). */
export function useRiwayatOlahan(filter: FilterRiwayatOlahan, aktif = true) {
  const api = useApi();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  return useInfiniteQuery({
    queryKey: ['olahan-riwayat', komunitasId, filter.from ?? '', filter.to ?? '', filter.typeId ?? ''],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      api<{ items: CatatanOlahan[]; total: number; page: number; pageSize: number }>(`/komunitas/${komunitasId}/processing-records`, {
        query: { page: pageParam, pageSize: 50, ...(filter.from ? { from: filter.from } : {}), ...(filter.to ? { to: filter.to } : {}), ...(filter.typeId ? { typeId: filter.typeId } : {}) }
      }),
    getNextPageParam: (last) => (last.page * last.pageSize < last.total ? last.page + 1 : undefined),
    enabled: !!komunitasId && aktif
  });
}

/** Deret grafik per rincian (GET summary?month&granularity). */
export function useSeriOlahan(bulan: string, granularity: GranularitasOlahan, aktif = true) {
  const api = useApi();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  return useQuery({
    queryKey: ['olahan-seri', komunitasId, bulan, granularity],
    queryFn: () => api<RingkasanOlahan>(`/komunitas/${komunitasId}/processing-records/summary`, { query: { month: bulan, granularity } }),
    enabled: !!komunitasId && aktif
  });
}

export interface RiwayatKoreksiOlahan {
  id: string;
  before: { typeId: string; typeName: string | null; quantityKg: number; recordedOn: string; note: string | null };
  after: { typeId: string; typeName: string | null; quantityKg: number; recordedOn: string; note: string | null };
  reason: string;
  correctedBy: { id: string; name: string | null };
  createdAt: string;
}

export function useRiwayatKoreksiOlahan(recordId: string | null) {
  const api = useApi();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  return useQuery({
    queryKey: ['olahan-riwayat', komunitasId, 'koreksi', recordId],
    queryFn: () => api<{ items: RiwayatKoreksiOlahan[] }>(`/komunitas/${komunitasId}/processing-records/${recordId}/corrections`),
    enabled: !!komunitasId && !!recordId
  });
}

/** PATCH koreksi (alasan 5..300 wajib; isi hanya yang berubah). */
export function useKoreksiOlahan() {
  const api = useApi();
  const qc = useQueryClient();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; reason: string; typeId?: string; quantityKg?: number; recordedOn?: string; note?: string | null }) =>
      api<CatatanOlahan>(`/komunitas/${komunitasId}/processing-records/${id}`, { method: 'PATCH', body }),
    onSuccess: () => segarkanOlahan(qc)
  });
}

/** DELETE catatan (hanya Pengurus; alasan wajib; 409 bila sudah jadi produk). */
export function useHapusOlahan() {
  const api = useApi();
  const qc = useQueryClient();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => api<{ id: string; deleted: boolean }>(`/komunitas/${komunitasId}/processing-records/${id}`, { method: 'DELETE', body: { reason } }),
    onSuccess: () => segarkanOlahan(qc)
  });
}

export interface MasukanProdukOlahan {
  /** Bentuk lama: pakai seluruh sisa tiap catatan. Salah satu dari `recordIds` atau `items`. */
  recordIds?: string[];
  /** Bentuk baru: tiap catatan dengan kg yang dipakai (maks. 2 desimal, lebih dari 0). */
  items?: { recordId: string; usedKg: number }[];
  price: number;
  name?: string;
  description?: string;
  unit?: string;
  stock?: number;
  status?: 'DRAFT' | 'ACTIVE';
}

export interface HasilProdukOlahan {
  id: string;
  name: string;
  olahan: { recordIds: string[]; recordCount: number; typeId: string; typeName: string; totalKg: number };
}

/** POST market/komunitas/:id/manage/products/from-processing (beberapa catatan berjenis sama jadi satu produk). */
export function useJadikanProduk() {
  const api = useApi();
  const qc = useQueryClient();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  return useMutation({
    mutationFn: (m: MasukanProdukOlahan) => api<HasilProdukOlahan>(`/market/komunitas/${komunitasId}/manage/products/from-processing`, { method: 'POST', body: m }),
    onSuccess: () => segarkanOlahan(qc)
  });
}
