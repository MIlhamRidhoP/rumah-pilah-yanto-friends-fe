import { formatRupiah } from '@/lib/format';
import { showsPoints, showsRupiah } from '@/components/payout/cash-payout-row';
import type { BarisPerubahan } from '@/components/pwa-1';
import type { RewardDisplay } from '@green-community/types';

/*
 * Bentuk respons BE (src/waste-transactions/waste-transactions.service.ts):
 * POST /waste-transactions/:id/correct/preview dan GET /waste-transactions/:id/delete/preview.
 */

export interface PenolakanPratinjau {
  reason: 'SALDO_MINUS' | 'POIN_MINUS';
  message: string;
}

interface SaldoRupiah {
  enabled: boolean;
  balanceBefore: number | null;
  balanceAfter: number | null;
}

interface SaldoPoin {
  before: number | null;
  after: number | null;
}

export interface PratinjauKoreksi {
  before: { totalWeightKg: number; totalValue: number; points: number };
  after: { totalWeightKg: number; totalValue: number; points: number };
  delta: { totalValue: number; points: number };
  savings: SaldoRupiah;
  pointsBalance: SaldoPoin;
  wouldBeRejected: PenolakanPratinjau | null;
  rewardDisplay: RewardDisplay | null;
  /** True bila koreksi sama persis dengan isi setoran (baris, jenis, berat, tanggal timbang; catatan bila dikirim). */
  tanpaPerubahan: boolean;
}

export interface PratinjauHapus {
  status: string;
  totalValue: number;
  points: number;
  savings: SaldoRupiah;
  pointsBalance: SaldoPoin;
  wouldBeRejected: PenolakanPratinjau | null;
  blockers: { code: 'SUDAH_DIBAYAR' | 'SUDAH_DISELESAIKAN'; message: string }[];
  rewardDisplay: RewardDisplay | null;
}

const LABEL_MODE: Record<RewardDisplay, string> = { POINTS: 'poin saja', RUPIAH: 'rupiah saja', BOTH: 'poin dan rupiah' };

/**
 * BE menghitung dampak koreksi/hapus dengan mode imbalan SAAT SETORAN DICATAT (`transaction.rewardDisplay`), bukan mode komunitas kini.
 * Keterangan kecil bila keduanya berbeda; null bila sama atau salah satunya belum diketahui.
 */
export function keteranganModeSetoran(modeSetoran: RewardDisplay | null | undefined, modeKini: RewardDisplay | null | undefined): string | null {
  if (!modeSetoran || !modeKini || modeSetoran === modeKini) return null;
  return `Setoran ini dicatat saat mode ${LABEL_MODE[modeSetoran]}. Komunitas sekarang memakai ${LABEL_MODE[modeKini]}.`;
}

// Desain Pengurus 1.0 memakai tanda minus "−" (U+2212), mis. "−Rp 2.500" dan "−250 pts".
export const rp = (n: number) => `${n < 0 ? '\u2212' : ''}Rp ${formatRupiah(Math.abs(n))}`;
export const poin = (n: number) => `${n < 0 ? '\u2212' : ''}${formatRupiah(Math.abs(n))} pts`;
/** Berat 2 desimal seperti desain ("5,50"). */
export const kg2 = (n: number | string) =>
  new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(n));

/** Galat BE yang berarti setoran terkunci (sudah dibayar / sudah masuk penyelesaian bank sampah): koreksi-pesan.ts di BE. */
export function pesanTerkunci(pesan: string | undefined): boolean {
  return !!pesan && (pesan.includes('sudah dibayarkan') || pesan.includes('sudah masuk penyelesaian'));
}

/** Baris "Yang akan berubah" untuk setoran terverifikasi, mengikuti mode imbalan (rupiah saja, poin saja, atau keduanya). */
export function barisDampakKoreksi(p: PratinjauKoreksi, mode: RewardDisplay | undefined, nama: string): BarisPerubahan[] {
  const baris: BarisPerubahan[] = [];
  const rupiah = showsRupiah(mode);
  const poinMode = showsPoints(mode);
  const adaPoin = p.before.points !== 0 || p.after.points !== 0;
  if (rupiah) {
    baris.push({ label: 'Nilai setoran', sebelum: rp(p.before.totalValue), sesudah: rp(p.after.totalValue) });
    baris.push({ label: 'Selisih nilai', nilai: rp(p.delta.totalValue) });
  }
  if (poinMode && adaPoin) {
    baris.push({ label: 'Poin anggota', sebelum: poin(p.before.points), sesudah: poin(p.after.points) });
    baris.push({ label: 'Selisih poin', nilai: poin(p.delta.points) });
  }
  const saldoRupiahAda = rupiah && p.savings.enabled && p.savings.balanceBefore !== null && p.savings.balanceAfter !== null;
  if (saldoRupiahAda) {
    baris.push({
      label: `Saldo ${nama}`,
      sebelum: rp(p.savings.balanceBefore as number),
      sesudah: rp(p.savings.balanceAfter as number),
      bahaya: (p.savings.balanceAfter as number) < 0,
      pemisah: true
    });
  } else if (poinMode && p.pointsBalance.before !== null && p.pointsBalance.after !== null) {
    baris.push({
      label: `Saldo poin ${nama}`,
      sebelum: poin(p.pointsBalance.before),
      sesudah: poin(p.pointsBalance.after),
      bahaya: p.pointsBalance.after < 0,
      pemisah: true
    });
  }
  return baris;
}

/** Baris "Yang akan berubah bila dihapus" (nilai dan poin ditarik, saldo sebelum ke sesudah). */
export function barisDampakHapus(p: PratinjauHapus, nama: string, modeSetoran?: RewardDisplay | null): BarisPerubahan[] {
  const baris: BarisPerubahan[] = [];
  // Mode SETORAN saat dicatat (sama dengan yang dipakai BE menghitung dampak), bukan mode komunitas kini.
  const mode = modeSetoran ?? p.rewardDisplay ?? undefined;
  if (showsRupiah(mode) && p.totalValue > 0) baris.push({ label: 'Nilai ditarik', nilai: rp(-p.totalValue) });
  if (showsPoints(mode) && p.points > 0) baris.push({ label: 'Poin ditarik', nilai: poin(-p.points) });
  const rupiahSaldo =
    showsRupiah(mode) && p.savings.enabled && p.savings.balanceBefore !== null && p.savings.balanceAfter !== null;
  if (rupiahSaldo) {
    baris.push({
      label: `Saldo ${nama}`,
      sebelum: rp(p.savings.balanceBefore as number),
      sesudah: rp(p.savings.balanceAfter as number),
      bahaya: (p.savings.balanceAfter as number) < 0,
      pemisah: true
    });
  } else if (showsPoints(mode) && p.pointsBalance.before !== null && p.pointsBalance.after !== null) {
    baris.push({
      label: `Saldo poin ${nama}`,
      sebelum: poin(p.pointsBalance.before),
      sesudah: poin(p.pointsBalance.after),
      bahaya: p.pointsBalance.after < 0,
      pemisah: true
    });
  }
  return baris;
}

/** Hari lengkap seperti desain ("Selasa, 17 Nov 2026"). */
export const tanggalHari = (d: Date | string) =>
  new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(d));

/**
 * Galat BE baru untuk koreksi/hapus oleh Pengurus (belum ada di BE saat ini; ditangani lebih dulu dari pesan BE):
 * 400 lewat batas waktu koreksi Pengurus, 403 perlu persetujuan Pengurus lain, 403 hapus tidak diizinkan.
 * Pencocokan lewat status dan kata kunci pada pesan BE; pesan BE selalu yang ditampilkan.
 */
export function galatLewatBatas(status: number | undefined, pesan: string | undefined): boolean {
  return status === 400 && !!pesan && /batas/i.test(pesan) && /(koreksi|waktu|hari)/i.test(pesan);
}
export function galatPerluPersetujuan(status: number | undefined, pesan: string | undefined): boolean {
  return status === 403 && !!pesan && /persetujuan/i.test(pesan);
}
