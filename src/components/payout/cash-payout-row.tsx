import { formatRupiah } from '@/lib/format';
import { DEFAULT_KEAKTIFAN_POINTS, DEFAULT_POINTS_PER_KG, depositPointsEstimate } from '@/lib/points';
import type { RewardDisplay, WasteTransactionSummary } from '@green-community/types';

type RewardFields = Pick<
  WasteTransactionSummary,
  'status' | 'rewardDisplay' | 'pointsAwarded' | 'createdAt' | 'rupiahValue' | 'rupiahPerPoint' | 'cashPaidAt' | 'cashPaidAmount' | 'hasUnpricedLines'
>;

/** Whether a komunitas shows points to its members. */
export const showsPoints = (display: RewardDisplay | undefined): boolean => display !== 'RUPIAH';
/** Whether a komunitas shows the rupiah value to its members. */
export const showsRupiah = (display: RewardDisplay | undefined): boolean => display === 'RUPIAH' || display === 'BOTH';

/**
 * What to promise the member while recording a deposit: points are known now (a flat rate per kg),
 * the rupiah value from the items' Daftar Harga prices (`totalValue`, exact without Rp 100 rounding — No. 7).
 */
export function rewardPreview(
  display: RewardDisplay | undefined,
  totalWeightKg: number,
  totalValue: number,
  pointsPerKg: number = DEFAULT_POINTS_PER_KG,
  keaktifanPoints: number = DEFAULT_KEAKTIFAN_POINTS
): { label: string; value: string } {
  const pointsNum = depositPointsEstimate(totalWeightKg, pointsPerKg, keaktifanPoints);
  const points = `${pointsNum.toLocaleString('id-ID')} poin`;
  const rupiah = `Rp ${formatRupiah(totalValue)}`;
  if (display === 'RUPIAH') return { label: 'Estimasi Rupiah', value: rupiah };
  if (display === 'BOTH') return { label: 'Estimasi Poin & Rupiah', value: `${points} + ${rupiah}` };
  return { label: 'Estimasi Poin', value: points };
}

/** Whether a deposit carries rupiah worth tracking in this komunitas (verified, points earned, rupiah shown). */
export function hasRupiah(tx: Pick<WasteTransactionSummary, 'status' | 'rewardDisplay' | 'pointsAwarded'>): boolean {
  return showsRupiah(tx.rewardDisplay) && tx.status === 'VERIFIED' && tx.pointsAwarded > 0;
}

/**
 * A rupiah value is only an estimate until the petugas settles it with the bank sampah (or marks it paid):
 * both freeze `cashPaidAmount`, so a set amount means the figure is final.
 */
export const isRupiahFinal = (tx: Pick<WasteTransactionSummary, 'cashPaidAmount'>): boolean => tx.cashPaidAmount !== null;

/** Short status line for list rows, e.g. "Estimasi Rp 13.200" or "Rp 13.200 · menunggu dibayar". Null when rupiah isn't shown or applicable. */
export function rupiahStatusLabel(tx: RewardFields): string | null {
  if (!hasRupiah(tx)) return null;
  if (tx.hasUnpricedLines && (tx.rupiahValue === null || tx.rupiahValue === 0) && tx.cashPaidAmount === null) {
    return 'Belum bisa dinilai';
  }
  if (tx.rupiahValue === null) return null;
  if (!isRupiahFinal(tx)) return `Estimasi Rp ${formatRupiah(tx.rupiahValue)}`;
  return `Rp ${formatRupiah(tx.rupiahValue)} · ${tx.cashPaidAt ? 'sudah dibayar' : 'menunggu dibayar'}`;
}
