/**
 * E05/B02/D01/D16 (K6): satu definisi tanggal dan "bulan ini" untuk setoran di semua layar.
 * - Tanggal setoran = tanggal timbang (`weighedAt`), cadangan `createdAt` untuk data lama.
 * - Kontribusi = setoran menunggu (SUBMITTED) dan terverifikasi (VERIFIED); ditolak dan draf tidak dihitung.
 * - Kg "bulan ini" milik Anggota di Beranda/Riwayat hanya VERIFIED (`verifiedThisMonth`, audit L3); `weighedThisMonth` tetap untuk hitungan staf.
 * Angka poin/rupiah yang "diterima" tetap hanya dari setoran terverifikasi (grafik 7 hari juga, K6).
 */
interface DepositDates {
  createdAt: string;
  /** Opsional: tipe bersama di FE kadang belum memuatnya. */
  weighedAt?: string | null;
}

interface DepositStatus {
  status: string;
}

/** Tanggal timbang setoran (cadangan tanggal catat). */
export function depositDate(tx: DepositDates): Date {
  return new Date(tx.weighedAt ?? tx.createdAt);
}

export function isSameDay(a: Date, b: Date = new Date()): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function isSameMonth(a: Date, b: Date = new Date()): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
}

/** Setoran yang dihitung sebagai kontribusi (K6): menunggu atau terverifikasi. */
export function isContribution(tx: DepositStatus): boolean {
  return tx.status === 'SUBMITTED' || tx.status === 'VERIFIED';
}

/** Kontribusi yang ditimbang pada bulan kalender `now`. */
export function weighedThisMonth(tx: DepositDates & DepositStatus, now: Date = new Date()): boolean {
  return isContribution(tx) && isSameMonth(depositDate(tx), now);
}

/**
 * Terverifikasi yang ditimbang pada bulan kalender `now`. Keputusan pemilik 17 Des (audit L3): "Kontribusi bulan ini" Anggota hanya menghitung
 * setoran VERIFIED; yang masih menunggu verifikasi ditampilkan terpisah (jumlah setoran menunggu), bukan dicampur ke kilogram.
 */
export function verifiedThisMonth(tx: DepositDates & DepositStatus, now: Date = new Date()): boolean {
  return tx.status === 'VERIFIED' && isSameMonth(depositDate(tx), now);
}

/** Kontribusi yang ditimbang pada hari `now`. */
export function weighedToday(tx: DepositDates & DepositStatus, now: Date = new Date()): boolean {
  return isContribution(tx) && isSameDay(depositDate(tx), now);
}

export function sumKg(txs: { totalWeightKg: number | string }[]): number {
  return txs.reduce((s, t) => s + Number(t.totalWeightKg), 0);
}
