'use client';

import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { formatDateTime, formatRupiah } from '@/lib/format';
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

/**
 * Rupiah value of a deposit inside a detail panel. The value comes from the Daftar Harga prices of the items deposited.
 * A verifier (`canMarkPaid`) can mark it handed over; undoing the mark is what unlocks correcting/deleting a paid deposit (the API refuses both).
 */
export function CashPayoutRow({
  tx,
  canMarkPaid,
  isPending,
  onToggle
}: {
  tx: RewardFields;
  canMarkPaid: boolean;
  isPending: boolean;
  onToggle: (paid: boolean) => void;
}) {
  const confirm = useConfirm();
  // UQ06: kunci sinkron supaya klik ganda tidak menandai lalu langsung membatalkan (tombol pengganti muncul di posisi yang sama).
  const busy = useRef(false);
  if (!hasRupiah(tx)) return null;
  if (tx.hasUnpricedLines && (tx.rupiahValue === null || tx.rupiahValue === 0) && tx.cashPaidAmount === null) {
    return (
      <div className="mt-1 rounded-sm border border-border bg-surface p-2.5 text-xs">
        <div className="flex justify-between">
          <span>Nilai rupiah</span>
          <span className="font-semibold text-muted">Belum bisa dinilai</span>
        </div>
        <p className="mt-1 text-[11px] text-muted">Barang pada setoran ini belum memiliki harga di Daftar Harga komunitas.</p>
      </div>
    );
  }
  if (tx.rupiahValue === null) return null;
  const estimate = !isRupiahFinal(tx);
  const amount = `Rp ${formatRupiah(tx.rupiahValue)}`;

  const toggle = async () => {
    if (busy.current || isPending) return;
    busy.current = true;
    try {
      const paid = !tx.cashPaidAt;
      const { confirmed } = await confirm(
        paid
          ? {
              title: `Tandai ${amount} sudah dibayar?`,
              description: 'Anggota akan menerima notifikasi bahwa uang setoran ini sudah dibayarkan. Pastikan uangnya sudah diserahkan.',
              confirmLabel: 'Ya, sudah dibayar'
            }
          : {
              title: `Batalkan penanda bayar ${amount}?`,
              description: 'Setoran ini kembali tercatat belum dibayar dan anggota menerima notifikasi bahwa pembayarannya dibatalkan.',
              confirmLabel: 'Ya, batalkan penanda',
              destructive: true
            }
      );
      if (confirmed) onToggle(paid);
    } finally {
      busy.current = false;
    }
  };

  return (
    <div className="mt-1 rounded-sm border border-border bg-surface p-2.5">
      <div className="flex justify-between">
        {/* UK12: asal angka disebut (harga katalog sebelum penyelesaian, nilai akhir dari bank sampah sesudahnya). */}
        <span>{estimate ? 'Estimasi rupiah (harga katalog)' : 'Nilai akhir (bank sampah)'}</span>
        <span className="font-semibold text-gold-deep">Rp {formatRupiah(tx.rupiahValue)}</span>
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-2">
        <span className={tx.cashPaidAt ? 'text-xs font-semibold text-primary' : 'text-xs font-semibold text-danger'}>
          {tx.cashPaidAt ? `Sudah dibayar · ${formatDateTime(tx.cashPaidAt)}` : estimate ? 'Belum dibayar' : 'Menunggu dibayar'}
        </span>
        {canMarkPaid ? (
          <Button size="sm" variant={tx.cashPaidAt ? 'outline' : 'primary'} disabled={isPending} onClick={() => void toggle()}>
            {tx.cashPaidAt ? 'Batalkan Penanda Bayar' : 'Tandai Dibayar'}
          </Button>
        ) : null}
      </div>
      {estimate && !tx.cashPaidAt ? (
        <p className="mt-1 text-[11px] text-muted">Nilai akhir dipastikan setelah uang dari bank sampah diterima petugas.</p>
      ) : null}
    </div>
  );
}
