import type { WasteTransactionSummary } from '@green-community/types';

export const WASTE_FACILITY_LABEL: Record<string, string> = {
  CAMPUR: 'Sampah Campur',
  INSENERATOR: 'Insenerator',
  PLASTIK: 'Plastik',
  ORGANIK: 'Organik',
  BESI: 'Besi',
  LOGAM: 'Logam',
  KERTAS: 'Kertas',
  KACA: 'Kaca',
  ELEKTRONIK: 'Elektronik',
  LAIN_LAIN: 'Lain-lain',
  BIJIH_PLASTIK: 'Bijih Plastik'
};

export const CATALOG_CATEGORY_LABEL: Record<string, string> = {
  PLASTIK: 'Plastik',
  KERTAS: 'Kertas',
  BESI: 'Besi',
  LOGAM: 'Logam',
  SENG_KAWAT: 'Seng/Kawat',
  KACA: 'Kaca',
  ELEKTRONIK: 'Elektronik',
  ORGANIK: 'Organik',
  LAIN: 'Lain-lain'
};

export const VERIFICATION_STATUS_LABEL: Record<string, string> = {
  PENDING: 'Menunggu',
  REVIEW: 'Sedang Ditinjau',
  APPROVED: 'Disetujui',
  REJECTED: 'Ditolak'
};

/** Label tampilan nama peran komunitas (keputusan Sofwan, PDF Ilham). */
export const KOMUNITAS_ROLE_LABEL: Record<string, string> = {
  PETUGAS: 'Petugas',
  PENGURUS: 'Pengurus',
  ANGGOTA: 'Anggota'
};

/** Alias ke KOMUNITAS_ROLE_LABEL agar seluruh tampilan peran dari enum memakai satu peta tunggal. */
export const KOMUNITAS_ROLE_SHORT_LABEL: Record<string, string> = KOMUNITAS_ROLE_LABEL;

/** C15: peran global admin (sama dengan sidebar admin). */
export const GLOBAL_ROLE_LABEL: Record<string, string> = {
  SUPER_ADMIN: 'Super Admin',
  REGIONAL_ADMIN: 'Admin Wilayah'
};

export const USER_STATUS_LABEL: Record<string, string> = {
  ACTIVE: 'Aktif',
  INACTIVE: 'Tidak Aktif',
  SUSPENDED: 'Ditangguhkan'
};

export const MODERATION_STATUS_LABEL: Record<string, string> = {
  PENDING: 'Menunggu',
  APPROVED: 'Disetujui',
  REMOVED: 'Dihapus'
};

export const TRANSACTION_STATUS_LABEL: Record<string, string> = {
  DRAFT: 'Draf',
  SUBMITTED: 'Menunggu verifikasi',
  VERIFIED: 'Terverifikasi',
  REJECTED: 'Ditolak'
};

/** E07: varian lencana status setoran (dulu disalin di empat layar). */
export const TRANSACTION_STATUS_VARIANT: Record<string, 'default' | 'gold' | 'danger' | 'muted'> = {
  SUBMITTED: 'gold',
  VERIFIED: 'default',
  REJECTED: 'danger',
  DRAFT: 'muted'
};

type WasteTypeSource = Pick<WasteTransactionSummary, 'wasteType' | 'wasteTypeBreakdown'>;

/** E07: semua jenis sampah yang dimuat setoran (wasteType hanya jenis baris bernilai tertinggi). */
export function wasteTypesOf(tx: WasteTypeSource): WasteTransactionSummary['wasteType'][] {
  return tx.wasteTypeBreakdown?.length ? tx.wasteTypeBreakdown.map((b) => b.wasteType) : [tx.wasteType];
}

/** E07: label jenis setoran, mis. "Plastik + Organik" (dulu ditulis ulang di tiga layar). */
export function wasteTypeLabel(tx: WasteTypeSource): string {
  const types = wasteTypesOf(tx);
  if (types.length <= 1) return WASTE_FACILITY_LABEL[tx.wasteType] ?? tx.wasteType;
  return types.map((t) => WASTE_FACILITY_LABEL[t] ?? t).join(' + ');
}

/** UQ09: mode imbalan komunitas (sama dengan pilihan di Pengaturan Imbalan Pengurus). */
export const REWARD_DISPLAY_LABEL: Record<string, string> = {
  POINTS: 'Poin saja',
  RUPIAH: 'Rupiah saja',
  BOTH: 'Poin & rupiah'
};

/** Keputusan tim No. 12: label kategori hadiah dan cara penyerahan. */
export const REWARD_CATEGORY_LABEL: Record<string, string> = {
  VOUCHER: 'Voucher',
  SEMBAKO: 'Sembako',
  DONASI: 'Donasi',
  EVENT: 'Event',
  PULSA: 'Pulsa',
  LAINNYA: 'Lainnya'
};

export const REWARD_FULFILLMENT_METHOD_LABEL: Record<string, string> = {
  AMBIL_DI_KOMUNITAS: 'Diambil di komunitas',
  DIGITAL: 'Dikirim digital',
  PARTNER: 'Diurus partner'
};
