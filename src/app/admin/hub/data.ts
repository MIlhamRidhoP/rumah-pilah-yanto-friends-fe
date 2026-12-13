import type { QueryClient } from '@tanstack/react-query';
import { ApiError } from '@/lib/api-client';
import type { VarianLencana } from '@/components/admin-1';
import type { KnowledgeStatus, KnowledgeVisibility } from '@green-community/types';

export const pesanGalat = (err: unknown, cadangan: string) => (err instanceof ApiError && err.message ? err.message : cadangan);

export const LABEL_STATUS: Record<KnowledgeStatus, string> = { DRAFT: 'Draf', TAYANG: 'Tayang', ARSIP: 'Arsip' };
export const VARIAN_STATUS: Record<KnowledgeStatus, VarianLencana> = { DRAFT: 'peringatan', TAYANG: 'sukses', ARSIP: 'nonaktif' };
export const LABEL_AKSES: Record<KnowledgeVisibility, string> = { PUBLIK: 'Publik', KHUSUS_ANGGOTA: 'Khusus anggota' };
export const URUTAN_STATUS: KnowledgeStatus[] = ['DRAFT', 'TAYANG', 'ARSIP'];
export const URUTAN_AKSES: KnowledgeVisibility[] = ['PUBLIK', 'KHUSUS_ANGGOTA'];
export const SEMUA = 'ALL';
export const UKURAN_HALAMAN = 10;

export const tanggalPendek = (iso: string) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' }).format(new Date(iso));
export const tanggalPenuh = (iso: string) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso));

export interface KomunitasOpsi {
  id: string;
  name: string;
  verificationStatus?: string;
}

/** Kunci kueri yang harus dimuat ulang setelah konten berubah (daftar admin, detail, daftar anggota, kode tanpa panduan). */
const KUNCI_SEGAR = ['admin-articles', 'admin-article-detail', 'pengurus-articles', 'missing-guide-codes', 'knowledge-list', 'knowledge-article', 'knowledge-guide-codes'];

export function muatUlangKonten(qc: QueryClient) {
  for (const key of KUNCI_SEGAR) void qc.invalidateQueries({ queryKey: [key] });
}
