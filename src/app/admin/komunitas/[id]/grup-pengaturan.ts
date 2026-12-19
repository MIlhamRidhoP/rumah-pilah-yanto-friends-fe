import { SELECTABLE_WASTE_FACILITY_TYPES } from '@/lib/waste-types';
import { WASTE_FACILITY_LABEL } from '@/lib/labels';
import { formatRupiah } from '@/lib/format';
import { bandingTeks } from '@/lib/banding-teks';

/*
 * 12 grup Pengaturan komunitas untuk Admin (frame 267285), sama dengan Pengaturan Pengurus 1.0. Tiap grup disimpan sendiri lewat dialog
 * lama ke baru + alasan (frame 267872). Endpoint: PATCH /komunitas/:id (semua grup selain Kurs dan Syarat tarik), PATCH /komunitas/:id/withdraw-rule,
 * PUT /komunitas/:id/exchange-rates/YYYY-MM. Admin wajib mengirim `reason` 5..300.
 */

export type JenisField =
  | { tipe: 'angka'; min: number; maks: number; satuan?: string; boleh_kosong?: boolean; desimal?: boolean; rupiah?: boolean }
  | { tipe: 'sakelar' }
  | { tipe: 'teks'; maks: number; area?: boolean; boleh_kosong?: boolean }
  | { tipe: 'pilih'; opsi: { value: string; label: string }[] }
  | { tipe: 'fasilitas' };

export type Field = { k: string; label: string; bantuan?: string; /** Nilai bawaan BE bila kolom belum disetel. */ bawaan?: unknown; /** Hanya tampil di dialog saat predikat benar. */ tampilJika?: (draft: Record<string, unknown>, lama: Record<string, unknown>) => boolean } & JenisField;

export interface GrupPengaturan {
  id: string;
  judul: string;
  keterangan: string;
  endpoint: 'komunitas' | 'withdraw-rule';
  fields: Field[];
  /** Khusus Admin (Pengurus hanya melihat). */
  khususAdmin?: boolean;
}

const IMBALAN = [
  { value: 'POINTS', label: 'Poin saja' },
  { value: 'RUPIAH', label: 'Rupiah saja' },
  { value: 'BOTH', label: 'Poin dan Rupiah' }
];

export const GRUP_PENGATURAN: GrupPengaturan[] = [
  {
    id: 'profil',
    judul: 'Profil komunitas',
    keterangan: 'Nama, narahubung, alamat, dan deskripsi yang dilihat anggota.',
    endpoint: 'komunitas',
    fields: [
      { k: 'name', label: 'Nama komunitas', tipe: 'teks', maks: 120 },
      { k: 'contactName', label: 'Nama narahubung', tipe: 'teks', maks: 100, boleh_kosong: true },
      { k: 'contactPhone', label: 'Nomor narahubung', tipe: 'teks', maks: 20, boleh_kosong: true, bantuan: 'Nomor Indonesia, mis. 081234567890.' },
      { k: 'address', label: 'Alamat', tipe: 'teks', maks: 300, boleh_kosong: true },
      { k: 'description', label: 'Deskripsi', tipe: 'teks', maks: 2000, area: true, boleh_kosong: true }
    ]
  },
  {
    id: 'imbalan',
    judul: 'Mode imbalan',
    keterangan: 'Yang ditampilkan ke anggota: poin, rupiah, atau keduanya.',
    endpoint: 'komunitas',
    fields: [
      { k: 'rewardDisplay', label: 'Mode imbalan', tipe: 'pilih', opsi: IMBALAN },
      {
        k: 'confirmConvertSavings',
        label: 'Konversi saldo tabungan warga ke poin',
        tipe: 'sakelar',
        bantuan: 'Wajib dicentang bila beralih ke mode Poin saja dan masih ada saldo tabungan warga.',
        tampilJika: (draft, lama) => draft.rewardDisplay === 'POINTS' && lama.rewardDisplay !== 'POINTS'
      }
    ]
  },
  {
    id: 'syarat-tarik',
    judul: 'Syarat tarik tabungan',
    keterangan: 'Jumlah setoran terverifikasi sebelum anggota boleh menarik tabungan.',
    endpoint: 'withdraw-rule',
    fields: [{ k: 'withdrawMinDeposits', label: 'Setoran terverifikasi minimal', tipe: 'angka', min: 0, maks: 52, satuan: 'kali setor', bawaan: 0, bantuan: '0 = tanpa syarat.' }]
  },
  {
    id: 'batas-cair',
    judul: 'Batas pencairan',
    keterangan: 'Nominal minimal dan maksimal per pengajuan pencairan.',
    endpoint: 'komunitas',
    fields: [
      { k: 'withdrawMinAmount', label: 'Minimal per pengajuan', tipe: 'angka', min: 1, maks: 1_000_000_000, rupiah: true, boleh_kosong: true, bantuan: 'Kosong = tanpa batas.' },
      { k: 'withdrawMaxAmount', label: 'Maksimal per pengajuan', tipe: 'angka', min: 1, maks: 1_000_000_000, rupiah: true, boleh_kosong: true, bantuan: 'Kosong = tanpa batas.' }
    ]
  },
  {
    id: 'batas-hari',
    judul: 'Batas tanggal dan koreksi',
    keterangan: 'Seberapa jauh tanggal timbang boleh mundur dan berapa lama koreksi dibuka.',
    endpoint: 'komunitas',
    fields: [
      { k: 'backdateLimitDays', label: 'Batas tanggal mundur', tipe: 'angka', min: 1, maks: 365, satuan: 'hari', bawaan: 14 },
      { k: 'correctionLimitDays', label: 'Batas koreksi Petugas', tipe: 'angka', min: 1, maks: 365, satuan: 'hari', bawaan: 7 },
      { k: 'pengurusCorrectionLimitDays', label: 'Batas koreksi Pengurus', tipe: 'angka', min: 1, maks: 365, satuan: 'hari', bawaan: 365 }
    ]
  },
  {
    id: 'aturan-pengurus',
    judul: 'Aturan Pengurus dan Lapor Mandiri',
    keterangan: 'Persetujuan koreksi, hak hapus setoran, atur ulang sandi, dan Lapor Mandiri warga.',
    endpoint: 'komunitas',
    fields: [
      { k: 'pengurusCorrectionNeedsApproval', label: 'Koreksi Pengurus perlu disetujui Pengurus lain', tipe: 'sakelar', bawaan: false },
      { k: 'pengurusCanDeleteDeposits', label: 'Pengurus boleh menghapus setoran', tipe: 'sakelar', bawaan: true },
      { k: 'pengurusCanResetPassword', label: 'Pengurus boleh mengatur ulang sandi anggota', tipe: 'sakelar', bawaan: true },
      { k: 'selfReportEnabled', label: 'Lapor Mandiri warga', tipe: 'sakelar', bawaan: false }
    ]
  },
  {
    id: 'setoran-bank',
    judul: 'Setoran Bank',
    keterangan: 'Hak Petugas, pembulatan pembagian uang, dan pengingat.',
    endpoint: 'komunitas',
    fields: [
      { k: 'petugasCanRecordCashSettlement', label: 'Petugas boleh mencatat Setoran Bank', tipe: 'sakelar', bawaan: true },
      { k: 'cashSettlementRounding', label: 'Pembulatan pembagian uang', tipe: 'pilih', opsi: [{ value: '0', label: 'Tanpa pembulatan' }, { value: '100', label: 'Rp 100' }, { value: '500', label: 'Rp 500' }], bawaan: 100 },
      { k: 'cashSettlementReminderDays', label: 'Pengingat Setoran Bank', tipe: 'angka', min: 1, maks: 90, satuan: 'hari', bawaan: 14 }
    ]
  },
  {
    id: 'kuota',
    judul: 'Kuota akun staf',
    keterangan: 'Jumlah akun Pengurus dan Petugas aktif yang boleh dibuat.',
    endpoint: 'komunitas',
    fields: [
      { k: 'maxPengurus', label: 'Kuota Pengurus', tipe: 'angka', min: 1, maks: 50, boleh_kosong: true, satuan: 'akun', bantuan: 'Kosong = tanpa batas.' },
      { k: 'maxPetugas', label: 'Kuota Petugas', tipe: 'angka', min: 1, maks: 50, boleh_kosong: true, satuan: 'akun', bantuan: 'Kosong = tanpa batas.' }
    ]
  },
  {
    id: 'fasilitas',
    judul: 'Fasilitas pengolahan',
    keterangan: 'Jenis sampah yang diterima komunitas.',
    endpoint: 'komunitas',
    fields: [{ k: 'facilities', label: 'Fasilitas aktif', tipe: 'fasilitas' }]
  },
  {
    id: 'pencatatan',
    judul: 'Pencatatan, harga, dan event',
    keterangan: 'Peringatan berat, pemberitahuan harga, dan batas poin event (khusus Admin).',
    endpoint: 'komunitas',
    fields: [
      { k: 'unusualWeightKg', label: 'Peringatan berat tidak lazim', tipe: 'angka', min: 1, maks: 1000, satuan: 'kg', desimal: true, bawaan: 50 },
      { k: 'priceChangeNotify', label: 'Kabari anggota saat harga berubah', tipe: 'sakelar', bawaan: false },
      { k: 'eventPointsMax', label: 'Batas poin per event (khusus Admin)', tipe: 'angka', min: 0, maks: 10_000, satuan: 'poin', bantuan: 'Pengurus hanya bisa melihat angka ini.' }
    ]
  },
  {
    id: 'anomali',
    judul: 'Ambang anomali',
    keterangan: 'Penimpaan ambang bawaan Admin untuk komunitas ini.',
    endpoint: 'komunitas',
    fields: [
      { k: 'anomalyPendingDays', label: 'Setoran menunggu terlalu lama', tipe: 'angka', min: 1, maks: 60, satuan: 'hari', bawaan: 3 },
      { k: 'anomalyCorrectionsPerDeposit', label: 'Koreksi per setoran', tipe: 'angka', min: 1, maks: 20, satuan: 'kali', bawaan: 2 },
      { k: 'anomalyCorrectionsPerRecorder', label: 'Koreksi per pencatat (30 hari)', tipe: 'angka', min: 1, maks: 100, satuan: 'kali', bawaan: 3 },
      { k: 'anomalyPaperDiffTolerance', label: 'Toleransi selisih kertas', tipe: 'angka', min: 0, maks: 10_000_000, rupiah: true, bawaan: 0 }
    ]
  }
];

/** Nilai tampil dari nilai mentah (detail atau draf). */
export function teksNilai(f: Field, v: unknown): string {
  if (v === null || v === undefined || v === '') {
    if (f.tipe === 'angka' || f.tipe === 'teks') return f.boleh_kosong ? 'Tanpa batas / kosong' : '—';
    return '—';
  }
  switch (f.tipe) {
    case 'sakelar':
      return v ? 'Aktif' : 'Mati';
    case 'angka':
      return f.rupiah ? `Rp ${formatRupiah(Number(v))}` : `${new Intl.NumberFormat('id-ID').format(Number(v))}${f.satuan ? ` ${f.satuan}` : ''}`;
    case 'pilih':
      return f.opsi.find((o) => o.value === String(v))?.label ?? String(v);
    case 'fasilitas':
      return Array.isArray(v) && v.length ? v.map((x) => WASTE_FACILITY_LABEL[String(x)] ?? String(x)).join(', ') : 'Belum dipilih';
    default:
      return String(v);
  }
}

export const DAFTAR_FASILITAS: string[] = SELECTABLE_WASTE_FACILITY_TYPES as unknown as string[];

/** Normalisasi untuk membandingkan lama dan baru (angka sebagai angka, daftar terurut). */
export function normal(f: Field, v: unknown): unknown {
  if (f.tipe === 'fasilitas') return [...((v as string[] | undefined) ?? [])].sort(bandingTeks).join(',');
  if (f.tipe === 'angka') return v === null || v === undefined || v === '' ? null : Number(v);
  if (f.tipe === 'pilih') return v === null || v === undefined ? null : String(v);
  if (f.tipe === 'sakelar') return Boolean(v);
  return v === null || v === undefined ? '' : String(v).trim();
}
