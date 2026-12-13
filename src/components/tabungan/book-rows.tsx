'use client';

import { Badge } from '@/components/ui/badge';
import { formatDate, formatDateTime, formatRupiah } from '@/lib/format';
import { depositDate } from '@/lib/contribution';
import type { SavingsLedgerEntrySummary, WasteTransactionSummary } from '@green-community/types';

const TYPE_LABEL: Record<SavingsLedgerEntrySummary['type'], string> = {
  SETORAN: 'Setoran',
  SALDO_AWAL: 'Saldo awal',
  PENARIKAN: 'Penarikan',
  KOREKSI: 'Koreksi'
};

/** Rupiah bertanda: "+Rp 5.000" / "-Rp 5.000". */
function signed(amount: number): string {
  return `${amount < 0 ? '-' : '+'}Rp ${formatRupiah(Math.abs(amount))}`;
}

/**
 * Satu baris Buku Tabungan: jenis, waktu pembukuan, nilai bertanda, dan saldo sesudahnya. Urutan baris = urutan pencatatan (seq).
 * UL04: waktu utama = waktu masuk buku (createdAt) agar urut dan cocok dengan Riwayat; tanggal timbang setoran (occurredAt) jadi keterangan.
 */
export function SavingsBookRow({ entry }: { entry: SavingsLedgerEntrySummary }) {
  const negative = entry.amount < 0;
  return (
    <div className="flex items-start justify-between gap-3 rounded-xl border border-border bg-card p-3">
      <div className="min-w-0">
        <div className="text-sm font-semibold text-ink">{TYPE_LABEL[entry.type]}</div>
        <div className="text-[11px] text-muted">Dibukukan {formatDateTime(entry.createdAt)}</div>
        {entry.type === 'SETORAN' ? <div className="text-[11px] text-muted">Ditimbang {formatDate(entry.occurredAt)}</div> : null}
        {entry.note && entry.type !== 'SETORAN' ? <div className="mt-0.5 truncate text-[11px] text-muted">{entry.note}</div> : null}
      </div>
      <div className="shrink-0 text-right">
        <div className={`font-display text-sm font-bold ${negative ? 'text-danger' : 'text-primary'}`}>{signed(entry.amount)}</div>
        <div className="text-[11px] text-muted">Saldo sesudahnya Rp {formatRupiah(entry.balanceAfter)}</div>
      </div>
    </div>
  );
}

/** Setoran yang masih menunggu verifikasi: ditampilkan terpisah, belum masuk saldo. */
export function PendingDepositRow({ tx }: { tx: WasteTransactionSummary }) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-xl border border-dashed border-border bg-card p-3">
      <div className="min-w-0">
        <div className="text-sm font-semibold text-ink">Setoran menunggu verifikasi</div>
        {/* UL04: tanggal timbang tanpa jam (jam 12.00 untuk tanggal lampau hanya penanda, bukan jam timbang). */}
        <div className="text-[11px] text-muted">Ditimbang {formatDate(depositDate(tx))}</div>
      </div>
      <div className="shrink-0 text-right">
        <div className="font-display text-sm font-bold text-muted">± Rp {formatRupiah(Number(tx.totalValue))}</div>
        <Badge variant="gold" className="py-0">
          Belum masuk saldo
        </Badge>
      </div>
    </div>
  );
}
