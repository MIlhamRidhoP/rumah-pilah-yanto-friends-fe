import type { QueryClient } from '@tanstack/react-query';
import { ApiError } from '@/lib/api-client';
import { invalidateNavCount } from '@/lib/query-keys';
import { KUNCI_ANTREAN } from '@/components/admin-shell-1/antrean';

export type StatusModerasi = 'PENDING' | 'APPROVED' | 'REMOVED';
export type JenisTarget = 'POST' | 'COMMENT' | 'RATING';

/** Peran global pemutus laporan (BE A4). null = bukan Admin (Pengurus komunitas) atau belum diputus. */
export type PeranPemutus = 'SUPER_ADMIN' | 'REGIONAL_ADMIN' | null;

/** Item GET /moderation/queue (BE A4: komunitas, cuplikan postingan induk, nama dan peran pemutus). */
export interface ItemAntrean {
  id: string;
  targetType: JenisTarget;
  targetId: string;
  reportReason: string | null;
  status: StatusModerasi;
  reviewedAt: string | null;
  createdAt: string;
  preview: { snippet: string | null; authorName: string | null };
  reporterName: string | null;
  komunitasId: string | null;
  komunitasName: string | null;
  /** Cuplikan postingan induk; hanya terisi untuk komentar. */
  parentPostSnippet: string | null;
  reviewedByName: string | null;
  reviewedByRole: PeranPemutus;
}

/** Hasil PATCH /moderation/queue/bulk (maks. 100 laporan). */
export interface HasilMassalModerasi {
  total: number;
  berhasil: number;
  dilewati: number;
  hasil: { id: string; status: 'BERHASIL' | 'DILEWATI'; alasan: string | null }[];
}

export interface HalamanAntrean {
  items: ItemAntrean[];
  total: number;
  page: number;
  pageSize: number;
}

export interface BarisPostingan {
  id: string;
  komunitasId: string | null;
  komunitasName: string | null;
  author: { id: string; name: string; avatarUrl: string | null };
  content: string;
  mediaUrls: string[];
  likeCount: number;
  commentCount: number;
  status: StatusModerasi;
  createdAt: string;
}

export interface KomentarPostingan {
  id: string;
  content: string;
  isDeleted: boolean;
  status?: StatusModerasi;
  createdAt: string;
  author: { id: string; name: string; avatarUrl: string | null };
}

/** GET /moderation/posts/:id. */
export interface DetailPostingan extends Omit<BarisPostingan, 'commentCount'> {
  comments: KomentarPostingan[];
  moderatedBy: { id: string; name: string } | null;
  /** Cadangan BE: true bila postingan dihapus penulisnya sendiri (tidak bisa ditampilkan kembali). Bila tak ada, dideduksi: REMOVED tanpa moderator. */
  removedByAuthor?: boolean;
  moderatedAt: string | null;
  moderationReason: string | null;
}

export const pesanGalat = (err: unknown, cadangan: string) => (err instanceof ApiError && err.message ? err.message : cadangan);

export const LABEL_JENIS: Record<JenisTarget, string> = { POST: 'Postingan', COMMENT: 'Komentar', RATING: 'Penilaian' };

/** Status postingan untuk lencana dan filter. */
export const LABEL_STATUS_POSTINGAN: Record<StatusModerasi, string> = {
  APPROVED: 'Tayang',
  PENDING: 'Menunggu tinjauan',
  REMOVED: 'Disembunyikan'
};

export function umurHari(iso: string): number {
  const selisih = Date.now() - new Date(iso).getTime();
  return Math.max(0, Math.floor(selisih / 86_400_000));
}

export function labelUmur(iso: string): string {
  const h = umurHari(iso);
  return h === 0 ? 'Hari ini' : `${h} hari`;
}

/** Alasan laporan yang cocok persis (tanpa beda huruf) dengan satu alasan baku dijadikan saran awal. */
export function saranAlasan(alasanLaporan: string | null, baku: string[]): string {
  const q = alasanLaporan?.trim().toLowerCase() ?? '';
  return baku.find((a) => a.toLowerCase() === q) ?? '';
}

export function muatUlangModerasi(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: ['moderasi-queue'] });
  void queryClient.invalidateQueries({ queryKey: ['moderasi-queue-count'] });
  void queryClient.invalidateQueries({ queryKey: ['moderasi-posts'] });
  void queryClient.invalidateQueries({ queryKey: ['moderasi-post-detail'] });
  void invalidateNavCount(queryClient, 'moderasi');
  void queryClient.invalidateQueries({ queryKey: KUNCI_ANTREAN });
}

/** Postingan yang dihapus penulisnya sendiri tidak bisa ditampilkan kembali (BE 409). */
export const dihapusPenulis = (d: Pick<DetailPostingan, 'status' | 'moderatedBy' | 'removedByAuthor'>): boolean =>
  d.status === 'REMOVED' && (d.removedByAuthor ?? !d.moderatedBy);
