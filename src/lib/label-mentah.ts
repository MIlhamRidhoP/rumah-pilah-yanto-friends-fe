/**
 * R-3: pemetaan kunci data dan nilai enum mentah dari BE ke label Bahasa Indonesia untuk layar yang meratakan data apa adanya
 * (panel butir antrean Admin, perubahan di Jejak audit, ringkasan filter). Layar yang punya peta sendiri tetap memakai petanya;
 * ini hanya jaring pengaman supaya "PENDING", "PILAHAN", "contactName" tidak pernah tampil mentah.
 */
import { CATALOG_CATEGORY_LABEL, KOMUNITAS_ROLE_LABEL, REWARD_CATEGORY_LABEL, REWARD_DISPLAY_LABEL, REWARD_FULFILLMENT_METHOD_LABEL, TRANSACTION_STATUS_LABEL, USER_STATUS_LABEL, WASTE_FACILITY_LABEL } from '@/lib/labels';

/** Kategori produk Pasar (MarketProductCategory). */
export const LABEL_KATEGORI_PRODUK: Record<string, string> = {
  OLAHAN: 'Olahan',
  PILAHAN: 'Pilahan'
};

/** Jenis target moderasi (ModerationTargetType). */
export const LABEL_TARGET_MODERASI: Record<string, string> = {
  POST: 'Postingan',
  COMMENT: 'Komentar',
  RATING: 'Ulasan'
};

/** Nilai enum umum yang tidak bergantung pada nama kolomnya. */
const LABEL_ENUM_UMUM: Record<string, string> = {
  PENDING: 'Menunggu',
  REVIEW: 'Sedang ditinjau',
  APPROVED: 'Disetujui',
  REJECTED: 'Ditolak',
  REMOVED: 'Dihapus',
  ACTIVE: 'Aktif',
  INACTIVE: 'Tidak aktif',
  SUSPENDED: 'Ditangguhkan',
  DELETED: 'Dihapus',
  ARCHIVED: 'Nonaktif',
  DRAFT: 'Draf',
  SUBMITTED: 'Menunggu verifikasi',
  VERIFIED: 'Terverifikasi',
  FULFILLED: 'Selesai',
  CANCELLED: 'Dibatalkan',
  CONNECTED: 'Terhubung',
  PUBLISHED: 'Tayang',
  EARN: 'Poin masuk',
  REDEEM: 'Poin ditukar',
  ADJUST: 'Penyesuaian',
  INPUT: 'Bahan masuk',
  OUTPUT: 'Hasil',
  KG: 'kg',
  PCS: 'pcs',
  POINTS: 'Poin saja',
  RUPIAH: 'Rupiah saja',
  BOTH: 'Poin & rupiah',
  TRUE: 'Ya',
  FALSE: 'Tidak',
  SUPER_ADMIN: 'Super Admin',
  REGIONAL_ADMIN: 'Admin Wilayah',
  TRANSACTION: 'Setoran',
  VERIFICATION: 'Verifikasi',
  MODERATION: 'Moderasi',
  EVENT: 'Event',
  SYSTEM: 'Sistem',
  DLH_SYNC: 'Sinkron DLH',
  DATA_BENAR: 'Data benar',
  SUDAH_DITANGANI: 'Sudah ditangani',
  SALAH_DETEKSI: 'Salah deteksi',
  LAINNYA: 'Lainnya',
  DITINJAU: 'Ditinjau',
  DIABAIKAN: 'Diabaikan',
  BERAT_TIDAK_LAZIM: 'Berat tidak lazim',
  SETORAN_GANDA: 'Setoran ganda',
  MENUNGGU_LAMA: 'Menunggu terlalu lama',
  KOREKSI_BERULANG: 'Koreksi berulang',
  SELISIH_KERTAS: 'Selisih kertas',
  PENARIKAN_DITOLAK: 'Penarikan ditolak',
  SELISIH_PENYELESAIAN: 'Selisih penyelesaian',
  KODE_TIDAK_DI_KATALOG: 'Kode tidak ada di katalog',
  BANK_SAMPAH_INDUK: 'Bank sampah induk',
  PENGEPUL: 'Pengepul',
  PENARIKAN: 'Penarikan',
  PENGAJUAN: 'Pengajuan',
  ARSIP: 'Arsip',
  ARTIKEL: 'Artikel',
  TAYANG: 'Tayang'
};

/** Label kunci data (camelCase dari BE) yang sering tampil di layar rincian. */
const LABEL_KUNCI_DATA: Record<string, string> = {
  contactName: 'Nama narahubung',
  contactPhone: 'Nomor narahubung',
  contactMember: 'Narahubung',
  memberName: 'Anggota',
  recorderName: 'Dicatat oleh',
  pencatat: 'Pencatat',
  weightKg: 'Berat (kg)',
  totalWeightKg: 'Berat total (kg)',
  value: 'Nilai (Rp)',
  totalValue: 'Nilai total (Rp)',
  amount: 'Jumlah (Rp)',
  balance: 'Saldo (Rp)',
  difference: 'Selisih',
  rewardName: 'Hadiah',
  pointsSpent: 'Poin',
  points: 'Poin',
  method: 'Cara penyerahan',
  fulfillmentMethod: 'Cara penyerahan',
  kecamatan: 'Kecamatan',
  kelurahan: 'Kelurahan',
  status: 'Status',
  verificationStatus: 'Status verifikasi',
  targetType: 'Jenis objek',
  reportReason: 'Alasan laporan',
  reason: 'Alasan',
  weighedAt: 'Tanggal timbang',
  createdAt: 'Dibuat',
  updatedAt: 'Diubah',
  deletedAt: 'Dihapus',
  deactivatedAt: 'Dinonaktifkan',
  occurredAt: 'Waktu kejadian',
  name: 'Nama',
  title: 'Judul',
  description: 'Deskripsi',
  note: 'Catatan',
  notes: 'Catatan',
  email: 'Email',
  phone: 'Nomor telepon',
  address: 'Alamat',
  city: 'Kota',
  province: 'Provinsi',
  role: 'Peran',
  globalRole: 'Peran admin',
  category: 'Kategori',
  kind: 'Jenis',
  type: 'Jenis',
  channel: 'Saluran',
  source: 'Sumber',
  unit: 'Satuan',
  price: 'Harga (Rp)',
  stock: 'Stok',
  pricePerKg: 'Harga per kg (Rp)',
  wasteType: 'Jenis sampah',
  wasteTypeId: 'Jenis sampah',
  facility: 'Fasilitas',
  rewardDisplay: 'Mode imbalan',
  komunitasId: 'Komunitas',
  komunitasName: 'Komunitas',
  membershipId: 'Keanggotaan',
  userId: 'Pengguna',
  transactionId: 'Setoran',
  settlementId: 'Penyetoran ke bank',
  memberCode: 'Kode anggota',
  mustChangePassword: 'Wajib ganti sandi',
  isActive: 'Aktif',
  threshold: 'Batas',
  thresholdKg: 'Batas (kg)',
  thresholdDays: 'Batas (hari)',
  thresholdPercent: 'Batas (%)',
  rataRataAnggotaKg: 'Rata-rata anggota (kg)',
  jumlahSetoranAcuan: 'Jumlah setoran acuan',
  kelipatan: 'Kelipatan dari rata-rata',
  sku: 'SKU',
  copies: 'Jumlah setoran serupa',
  duplicateOfId: 'Setoran pertama',
  systemTotal: 'Total sistem',
  tolerance: 'Toleransi',
  updatedByName: 'Diubah oleh',
  date: 'Tanggal',
  destinationName: 'Tujuan',
  flaggedCount: 'Jumlah ditandai',
  itemCount: 'Jumlah setoran',
  windowDays: 'Rentang (hari)',
  corrections: 'Jumlah koreksi',
  waitingDays: 'Lama menunggu (hari)',
  scope: 'Lingkup',
  paperTotal: 'Total kertas',
  totalReceived: 'Total diterima',
  withdrawExempt: 'Anggota lama (bebas syarat)',
  logoUrl: 'Logo',
  photoUrl: 'Foto',
  avatarUrl: 'Foto profil',
  coverUrl: 'Sampul',
  proofUrl: 'Bukti',
  visibility: 'Visibilitas',
  startsAt: 'Mulai',
  endsAt: 'Selesai',
  tags: 'Tag',
  code: 'Kode',
  accountCreated: 'Akun dibuat',
  action: 'Tindakan',
  activated: 'Diaktifkan',
  actorId: 'ID pelaku',
  actorRole: 'Peran pelaku',
  after: 'Sesudah',
  authorId: 'ID penulis',
  bagian: 'Bagian',
  before: 'Sebelum',
  buyerName: 'Pembeli',
  byAdmin: 'Oleh Admin',
  byOwner: 'Oleh penjual',
  capacity: 'Kapasitas',
  cashAmount: 'Nilai tunai (Rp)',
  changes: 'Perubahan',
  convertedCount: 'Jumlah dikonversi',
  costPoints: 'Harga poin',
  count: 'Jumlah',
  createdById: 'ID pembuat',
  dateFrom: 'Dari tanggal',
  dateTo: 'Sampai tanggal',
  deactivated: 'Dinonaktifkan',
  deviceLabel: 'Perangkat',
  dibuat: 'Dibuat',
  diff: 'Perubahan',
  dilewati: 'Dilewati',
  effectiveDate: 'Berlaku mulai',
  effectiveFrom: 'Berlaku mulai',
  entityId: 'ID objek',
  entityType: 'Jenis objek',
  eventId: 'ID event',
  eventPoints: 'Poin event',
  expiresAt: 'Berlaku sampai',
  format: 'Format',
  from: 'Dari',
  fulfillmentInfo: 'Keterangan penyerahan',
  hasDeliveryNote: 'Ada catatan penyerahan',
  hasSearch: 'Memakai pencarian',
  isFeatured: 'Unggulan',
  itemId: 'ID jenis sampah',
  items: 'Daftar item',
  keaktifanPoints: 'Bonus keaktifan (poin)',
  keputusan: 'Keputusan',
  lat: 'Garis lintang',
  lines: 'Rincian jenis',
  linkedKomunitasId: 'ID komunitas tertaut',
  lng: 'Garis bujur',
  material: 'Bahan',
  maxPengurus: 'Batas jumlah Pengurus',
  maxPetugas: 'Batas jumlah Petugas',
  membershipIds: 'ID keanggotaan',
  membershipsRestored: 'Keanggotaan dipulihkan',
  month: 'Bulan',
  orderNumber: 'Nomor pesanan',
  participantCount: 'Jumlah peserta',
  path: 'Halaman',
  pengurusCanDeleteDeposits: 'Pengurus boleh menghapus setoran',
  pengurusCorrectionNeedsApproval: 'Koreksi Pengurus perlu persetujuan',
  petugasCanRecordCashSettlement: 'Petugas boleh mencatat Setoran Bank',
  pointRatePercent: 'Kurs poin (%)',
  pointsPerKg: 'Poin per kg',
  pointsPerParticipant: 'Poin per peserta',
  pointsRefunded: 'Poin dikembalikan',
  pointsReward: 'Poin hadiah',
  postId: 'ID postingan',
  previousReason: 'Alasan sebelumnya',
  previousRejectionReason: 'Alasan penolakan sebelumnya',
  qty: 'Jumlah',
  qualified: 'Berhak dapat poin',
  quantityKg: 'Jumlah (kg)',
  rateMonth: 'Bulan kurs',
  reasonText: 'Penjelasan alasan',
  recipients: 'Penerima',
  recordedById: 'ID pencatat',
  recordedOn: 'Tanggal catat',
  refId: 'ID rujukan',
  regionScope: 'Wilayah tugas',
  replacedByPostId: 'ID postingan pengganti',
  replacedScheduleIds: 'ID jadwal yang diganti',
  requestedById: 'ID pengaju',
  revokedCount: 'Jumlah sesi diakhiri',
  rewardId: 'ID hadiah',
  rincian: 'Rincian',
  roleFilter: 'Filter peran',
  roles: 'Peran',
  rtRw: 'RT/RW',
  rupiahPerPoint: 'Rupiah per poin',
  search: 'Pencarian',
  sebelum: 'Sebelum',
  selfReported: 'Lapor mandiri',
  sessionDate: 'Tanggal sesi',
  sesudah: 'Sesudah',
  soldAt: 'Tanggal jual',
  specialization: 'Kekhususan',
  suspended: 'Ditangguhkan',
  to: 'Menjadi',
  totalFinal: 'Total akhir (Rp)',
  totalPoints: 'Total poin',
  totalRupiah: 'Total rupiah (Rp)',
  truncated: 'Data dipotong',
  typeId: 'ID jenis',
  typeName: 'Nama jenis',
  unusualWeightKg: 'Batas berat tidak lazim (kg)',
  uom: 'Satuan',
  via: 'Lewat',
  wasPinned: 'Sebelumnya disematkan',
  wasteTransactionId: 'ID setoran',
  withdrawMaxAmount: 'Batas pencairan tertinggi (Rp)',
  withdrawMinAmount: 'Batas pencairan terendah (Rp)',
  withdrawMinDeposits: 'Syarat jumlah setoran'
};

const KAPITAL = /^[A-Z][A-Z0-9_]*$/;

/** "pointsSpentTotal" atau "points_spent_total" menjadi "Points spent total" (jaring pengaman bila kunci belum ada di peta). */
function rapikanKunci(kunci: string): string {
  // Kunci yang memuat angka atau tanda hubung (id, kode) bukan nama bidang; dibiarkan.
  if (/[0-9-]/.test(kunci)) return kunci;
  const kata = kunci
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_.\-]+/g, ' ')
    .trim()
    .toLowerCase();
  return kata ? kata.charAt(0).toUpperCase() + kata.slice(1) : kunci;
}

/** Label manusiawi untuk kunci data BE. Kunci bersarang berbentuk "a.b" diambil dari bagian terakhir. */
export function labelKunciData(kunci: string): string {
  const akhir = kunci.includes('.') ? (kunci.split('.').pop() as string) : kunci;
  return LABEL_KUNCI_DATA[akhir] ?? rapikanKunci(akhir);
}

/** Label untuk nilai enum bila dikenali; `null` bila bukan enum yang dipetakan. */
export function labelEnum(kunci: string | undefined, nilai: string): string | null {
  const akhir = kunci && kunci.includes('.') ? (kunci.split('.').pop() as string) : kunci;
  if (akhir === 'category') {
    return LABEL_KATEGORI_PRODUK[nilai] ?? CATALOG_CATEGORY_LABEL[nilai] ?? REWARD_CATEGORY_LABEL[nilai] ?? null;
  }
  if (akhir === 'targetType') return LABEL_TARGET_MODERASI[nilai] ?? null;
  if (akhir === 'method' || akhir === 'fulfillmentMethod') return REWARD_FULFILLMENT_METHOD_LABEL[nilai] ?? null;
  if (akhir === 'rewardDisplay') return REWARD_DISPLAY_LABEL[nilai] ?? null;
  if (akhir === 'role') return KOMUNITAS_ROLE_LABEL[nilai] ?? LABEL_ENUM_UMUM[nilai] ?? null;
  if (akhir === 'wasteType' || akhir === 'facility') return WASTE_FACILITY_LABEL[nilai] ?? null;
  if (akhir === 'status') return TRANSACTION_STATUS_LABEL[nilai] ?? USER_STATUS_LABEL[nilai] ?? LABEL_ENUM_UMUM[nilai] ?? null;
  return (
    LABEL_ENUM_UMUM[nilai] ??
    LABEL_KATEGORI_PRODUK[nilai] ??
    KOMUNITAS_ROLE_LABEL[nilai] ??
    WASTE_FACILITY_LABEL[nilai] ??
    CATALOG_CATEGORY_LABEL[nilai] ??
    REWARD_CATEGORY_LABEL[nilai] ??
    REWARD_FULFILLMENT_METHOD_LABEL[nilai] ??
    null
  );
}

/** Nilai teks siap tampil: enum dipetakan, kode KAPITAL_BERGARIS_BAWAH yang belum dipetakan dirapikan; teks bebas tidak disentuh. */
export function labelNilaiData(kunci: string | undefined, nilai: string): string {
  const dipetakan = labelEnum(kunci, nilai);
  if (dipetakan) return dipetakan;
  if (KAPITAL.test(nilai) && nilai.includes('_')) return rapikanKunci(nilai);
  return nilai;
}
