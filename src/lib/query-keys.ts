import type { QueryClient } from '@tanstack/react-query';

/**
 * E04 (akar B09, B21, D18, UK08, UD08, UX07): kunci query per sumber daya di satu tempat. Satu sumber data dibaca lewat beberapa
 * kunci (riwayat-setoran, waste-transactions, admin-waste-transactions*, ...), jadi setelah mutasi semua kunci domainnya
 * di-invalidate sekaligus lewat helper di bawah, bukan satu per satu di tiap halaman.
 */
const DOMAIN_PREFIXES = {
  /** Setoran dan semua angka turunannya (poin, tabungan, peringkat, ringkasan, penghitung admin). */
  setoran: [
    'antrean',
    'riwayat-setoran',
    'waste-transactions',
    'waste-transaction-detail',
    'waste-transaction-logs',
    'member-transactions',
    'admin-waste-transactions',
    'admin-waste-transactions-summary',
    'admin-waste-transaction-detail',
    'admin-waste-transaction-logs',
    'komunitas-achievements',
    'admin-komunitas-profile-achievements',
    'komunitas-monthly-summary',
    'cash-settlements',
    'points-balance',
    'points-ledger',
    'savings-balance',
    'savings-ledger',
    'anggota-profile',
    'admin-anggota-profile',
    'leaderboard',
    'admin-leaderboard',
    'dashboard-kpis',
    'dashboard-waste-trend',
    'dashboard-top-komunitas',
    'dashboard-waste-breakdown',
    'dashboard-recent-activity',
    'reports-summary',
    'reports-trend',
    'reports-by-region',
    'reports-by-waste-type'
  ],
  /** Post komunitas: daftar, detail, dan antrean moderasi. */
  feed: ['feed-posts', 'feed-post', 'moderasi-posts', 'moderasi-posts-all', 'moderasi-post-detail', 'moderasi-queue'],
  /** Poin dan hadiah (tukar poin mengubah saldo dan stok). */
  poin: ['points-balance', 'points-ledger', 'rewards', 'rewards-admin', 'reward-redemptions', 'reward-redemptions-manage', 'leaderboard', 'admin-leaderboard']
} as const;

export type QueryDomain = keyof typeof DOMAIN_PREFIXES;

/** Tandai basi semua query satu domain atau lebih; yang sedang tampil langsung diambil ulang. */
export function invalidateDomains(queryClient: QueryClient, ...domains: QueryDomain[]): Promise<void> {
  const prefixes = new Set<string>(domains.flatMap((d) => DOMAIN_PREFIXES[d]));
  return queryClient.invalidateQueries({ predicate: (q) => prefixes.has(String(q.queryKey[0])) });
}

/**
 * Seperti `invalidateDomains` tetapi melewatkan satu query (kunci persis). Dipakai setelah HAPUS: query detail setoran itu tidak boleh
 * diambil ulang karena akan 404 dan merusak layar sukses (audit L2).
 */
export function invalidateDomainsKecuali(queryClient: QueryClient, domain: QueryDomain, kecuali: readonly unknown[]): Promise<void> {
  const prefixes = new Set<string>(DOMAIN_PREFIXES[domain]);
  return queryClient.invalidateQueries({
    predicate: (q) => prefixes.has(String(q.queryKey[0])) && !(q.queryKey.length === kecuali.length && kecuali.every((k, i) => q.queryKey[i] === k))
  });
}

/** Penghitung sidebar admin (UD08): satu jenis atau semua. */
export function invalidateNavCount(queryClient: QueryClient, key?: 'komunitas' | 'transaksi' | 'katalog' | 'moderasi' | 'hadiah'): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: key ? ['nav-count', key] : ['nav-count'] });
}

/** Kunci profil publik anggota (Peringkat, Catat Setoran, dialog Anggota): satu kunci agar angkanya satu sumber (UP08). */
export const anggotaProfileKey = (membershipId: string | undefined) => ['anggota-profile', membershipId] as const;

/**
 * UI02: interval pengecekan rutin hanya untuk layar yang menunggu aksi peran lain (notifikasi, antrean verifikasi, permintaan
 * gabung, pesanan Pasar). Layar lain cukup segar saat fokus kembali (refetchOnWindowFocus) dan setelah mutasi.
 */
export const WAITING_POLL_MS = 30_000;
