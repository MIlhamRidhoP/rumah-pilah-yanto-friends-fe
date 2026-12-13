import type { VerifikasiOleh, WasteFacility, WasteTransactionLogEntry, WasteTransactionSummary } from '@green-community/types';
import type { VarianLencana } from '@/components/admin-1';
import { formatDate, formatKg, formatQty, formatRupiah } from '@/lib/format';

export interface BarisDetail {
  id: string;
  material: string;
  wasteType: WasteFacility;
  qty: number | string;
  uom: string;
  unitPrice: number | string;
  subtotal?: number | string;
  catalogItemId?: string | null;
  direction?: 'INPUT' | 'OUTPUT';
}

export type DetailSetoran = WasteTransactionSummary & { lines: BarisDetail[]; notes: string | null; photoUrl?: string | null };

export function rincianTimbangan(d: DetailSetoran): string {
  const baris = d.lines.filter((l) => (l.direction ?? 'OUTPUT') === 'OUTPUT');
  if (baris.length === 0) return `${formatKg(d.totalWeightKg)} kg`;
  return baris.map((l) => `${formatQty(l.qty, l.uom)} ${l.uom.toLowerCase()}`).join(' + ');
}

export function hargaTercatat(d: DetailSetoran): string {
  const baris = d.lines.filter((l) => (l.direction ?? 'OUTPUT') === 'OUTPUT');
  const berharga = baris.filter((l) => Number(l.unitPrice) > 0);
  if (berharga.length === 0) return 'Belum bisa dinilai';
  const satuan = Array.from(new Set(berharga.map((l) => `${Number(l.unitPrice)}|${l.uom}`)));
  const total = `total Rp ${formatRupiah(Number(d.totalValue))}`;
  if (satuan.length === 1) {
    const [harga, uom] = satuan[0].split('|');
    return `Rp ${formatRupiah(Number(harga))}/${uom.toLowerCase()} · ${total}`;
  }
  return `Beberapa harga · ${total}`;
}

/** Umur setoran menunggu dalam hari kalender (zona waktu perangkat, sama dengan waitingSinceLabel / RGS10). */
export function umurHari(createdAt: string | Date, now: Date = new Date()): number {
  const mulai = new Date(createdAt);
  return Math.max(
    0,
    Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(mulai.getFullYear(), mulai.getMonth(), mulai.getDate())) / 86_400_000)
  );
}

/** Batas "lebih dari 2 hari": setoran SUBMITTED dengan tanggal catat 3 hari kalender atau lebih lalu (umur > 2 hari). */
export const AMBANG_TERLAMBAT_HARI = 2;

export function terlambat(umur: number): boolean {
  return umur > AMBANG_TERLAMBAT_HARI;
}

export function labelUmur(umur: number): string {
  return umur === 0 ? 'Hari ini' : `${umur} hari`;
}

export const STATUS_LENCANA: Record<string, VarianLencana> = {
  SUBMITTED: 'peringatan',
  VERIFIED: 'sukses',
  REJECTED: 'bahaya',
  DRAFT: 'nonaktif'
};

/** Alasan penolakan: kolom `rejectionReason` dari BE, cadangan `metadata.rejection.reason`. */
export function alasanTolak(tx: Pick<WasteTransactionSummary, 'metadata' | 'rejectionReason'>): string | null {
  if (tx.rejectionReason) return tx.rejectionReason;
  const r = tx.metadata?.rejection as { reason?: string } | undefined;
  return r?.reason ? r.reason : null;
}

export function jumlahKoreksi(logs: WasteTransactionLogEntry[] | undefined): number | null {
  if (!logs) return null;
  return logs.filter((l) => l.action === 'WASTE_TRANSACTION_CORRECTED').length;
}

export function tanggalPanjang(value: string | Date): string {
  return new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value));
}

/** Jawaban GET /waste-transactions/summary (data di dalam envelope). Filter sama dengan daftar; status dan paginasi diabaikan BE. */
export interface RingkasanSetoran {
  total: number;
  byStatus: { SUBMITTED: number; VERIFIED: number; REJECTED: number; DRAFT: number };
  /** Berat setoran VERIFIED dan SUBMITTED dalam filter. */
  totalWeightKg: number;
  komunitasCount: number;
  pendingOlderThan: { days: number; count: number };
  pendingByKomunitas: { komunitasId: string; komunitasName: string; pending: number; pendingOlderThan2Days: number }[];
}

/** Keterangan sel Anggota di tabel: tanggal catat, ditambah kode anggota bila ada ("14 Nov 2026 · RP-AGS-0042"). */
export function keteranganAnggota(tx: Pick<WasteTransactionSummary, 'createdAt' | 'memberCode'>): string {
  return tx.memberCode ? `${formatDate(tx.createdAt)} · ${tx.memberCode}` : formatDate(tx.createdAt);
}

/** Baris kedua panel detail: nama anggota, ditambah kode anggota bila ada ("Agus Setiawan · RP-AGS-0042"). */
export function namaDenganKode(nama: string, memberCode: string | null | undefined): string {
  return memberCode ? `${nama} · ${memberCode}` : nama;
}

/** Lencana pemisahan tugas (A3-D1): setoran yang hanya boleh diverifikasi satu peran dilewati verifikasi massal Admin. */
export function labelVerifikasiOleh(v: VerifikasiOleh | undefined): string | null {
  return v === 'PETUGAS_SAJA' ? 'Diverifikasi Petugas' : v === 'PENGURUS_SAJA' ? 'Diverifikasi Pengurus' : null;
}

/** Peran yang berwenang memverifikasi (untuk teks panel): "Petugas" atau "Pengurus". */
export function peranVerifikator(v: VerifikasiOleh | undefined): string | null {
  return v === 'PETUGAS_SAJA' ? 'Petugas' : v === 'PENGURUS_SAJA' ? 'Pengurus' : null;
}

/** "Nilai Rp 0 (tanpa harga)": setoran yang nilainya 0 karena barang belum berharga di katalog komunitas. */
export function nilaiNol(tx: Pick<WasteTransactionSummary, 'totalValue' | 'status'>): boolean {
  return tx.status !== 'REJECTED' && Number(tx.totalValue) === 0;
}

export const AKSI_PENGINGAT = 'WASTE_REMINDER_SENT';

/** Waktu pengingat terakhir untuk setoran ini dari jejak (aksi WASTE_REMINDER_SENT), null bila belum pernah. */
export function pengingatTerakhir(logs: WasteTransactionLogEntry[] | undefined): string | null {
  if (!logs) return null;
  const terbaru = logs.filter((l) => (l.action as string) === AKSI_PENGINGAT).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  return terbaru ? terbaru.createdAt : null;
}

/** "Bisa lagi besok 14.30" / "Bisa lagi 15 Nov 14.30" dari nextAllowedAt (ISO). */
export function labelBisaLagi(nextAllowedAt: string, now: Date = new Date()): string {
  const t = new Date(nextAllowedAt);
  const jam = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' }).format(t).replace(':', '.');
  const hariIni = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
  if (hariIni(t) === hariIni(now)) return `Bisa lagi hari ini ${jam}`;
  const besok = new Date(now.getTime() + 86_400_000);
  if (hariIni(t) === hariIni(besok)) return `Bisa lagi besok ${jam}`;
  return `Bisa lagi ${new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' }).format(t)} ${jam}`;
}

/** Jawaban 409 NILAI_BERBEDA (data envelope): nilai tercatat vs katalog, rupiah dan poin. */
export interface NilaiBerbeda {
  kode: 'NILAI_BERBEDA';
  rupiah: { lama: number; katalog: number };
  poin: { lama: number; katalog: number; berubah: boolean };
}

export function bacaNilaiBerbeda(data: unknown): NilaiBerbeda | null {
  const d = data as Partial<NilaiBerbeda> | null | undefined;
  return d && d.kode === 'NILAI_BERBEDA' && d.rupiah && d.poin ? (d as NilaiBerbeda) : null;
}

/** Hasil POST /waste-transactions/bulk-status (A3): ringkasan memisahkan dilewati (pemisahan tugas) dari gagal. */
export interface HasilVerifikasiMassal {
  verified: number;
  failed: number;
  skipped: number;
  ringkasan: { berhasil: number; dilewati: { id: string; alasan: string }[]; gagal: { id: string; alasan: string }[] };
  results: ({ id: string; ok: true } | { id: string; ok: false; status?: number; message?: string; code?: string })[];
}
