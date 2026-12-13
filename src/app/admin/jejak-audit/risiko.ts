import type { VarianLencana } from '@/components/admin-1';

export type TingkatRisiko = 'TINGGI' | 'SEDANG' | 'BIASA';

/**
 * Peta statis tingkat risiko per kode aksi (keputusan D8: tanpa kolom DB; frame 152897 dan 263071).
 * Tinggi = merusak, tidak bisa dibatalkan, menyentuh akses, atau mengeluarkan data. Sedang = mengubah uang, poin, aturan, atau data penting.
 * Kode yang tidak terdaftar dianggap Biasa, kecuali mengandung kata kunci berbahaya (cadangan agar kode baru tidak lolos tanpa tanda).
 */
const TINGGI = new Set([
  'ADMIN_ACCOUNT_CREATED',
  'ADMIN_GLOBAL_ROLE_ASSIGNED',
  'ADMIN_GLOBAL_ROLE_REVOKED',
  'ADMIN_USER_DELETE',
  'ADMIN_USER_PASSWORD_RESET',
  'AUDIT_LOGS_EXPORTED',
  'USERS_EXPORTED',
  'WASTE_TRANSACTIONS_EXPORTED',
  'KOMUNITAS_SUSPEND',
  'KOMUNITAS_SOFT_DELETE',
  'KOMUNITAS_MEMBER_PASSWORD_RESET',
  'KOMUNITAS_MEMBER_REMOVED',
  'KOMUNITAS_SAVINGS_CONVERTED_TO_POINTS',
  'EVENT_DELETED',
  'REWARD_DELETED',
  'WASTE_TRANSACTION_DELETED',
  'PROCESSING_RECORD_DELETED',
  'MODERATION_POST_DELETE',
  'CASH_SETTLEMENT_CANCELLED',
  'REWARD_REDEMPTION_CANCELLED',
  'USER_SELF_DELETE',
  'ADMIN_USER_MEMBERSHIP_SET'
]);

const SEDANG = new Set([
  'ADMIN_USER_UPDATE',
  'ADMIN_USER_STATUS_UPDATE',
  'ADMIN_USER_RESTORED',
  'ANOMALY_DISMISSED',
  'CASH_SETTLEMENT_CONFIRMED',
  'CATALOG_ITEM_ARCHIVED',
  'CATALOG_ITEM_DELETED',
  'CATALOG_PRICE_CHANGED',
  'CATALOG_PRICE_SCHEDULED',
  'CORRECTION_REQUEST_APPROVED',
  'EVENT_CANCELLED',
  'EVENT_POINTS_AWARDED',
  'EXCHANGE_RATE_SET',
  'KNOWLEDGE_ARTICLE_DELETED',
  'KOMUNITAS_MEMBER_ROLE_CHANGED',
  'KOMUNITAS_MEMBER_STATUS_CHANGED',
  'KOMUNITAS_MEMBER_WITHDRAW_EXEMPT_CHANGED',
  'KOMUNITAS_REWARD_MODE_CHANGED',
  'KOMUNITAS_UNSUSPEND',
  'KOMUNITAS_VERIFICATION_CHANGED',
  'KOMUNITAS_WITHDRAW_RULE_CHANGED',
  'KOMUNITAS_STAFF_LIMITS_CHANGED',
  'KOMUNITAS_REJECTED',
  'MODERATION_POST_UPDATE',
  'MODERATION_QUEUE_REMOVE',
  'POINT_RULES_UPDATED',
  'WASTE_TRANSACTION_CORRECTED',
  'WASTE_TRANSACTION_CASH_UNPAID',
  'WASTE_TRANSACTION_VALUE_ALIGNED',
  'REWARD_REDEMPTION_REOPENED_LEGACY',
  'SAVINGS_LEDGER_SKIPPED',
  'WITHDRAWAL_INSUFFICIENT_BALANCE'
]);

const KATA_BAHAYA = /(DELETE|DELETED|REVOKED|SUSPEND|PASSWORD|EXPORT)/;

export function risikoAksi(kode: string): TingkatRisiko {
  if (TINGGI.has(kode)) return 'TINGGI';
  if (SEDANG.has(kode)) return 'SEDANG';
  return KATA_BAHAYA.test(kode) ? 'SEDANG' : 'BIASA';
}

export const LABEL_RISIKO: Record<TingkatRisiko, string> = { TINGGI: 'Tinggi', SEDANG: 'Sedang', BIASA: 'Biasa' };
export const VARIAN_RISIKO: Record<TingkatRisiko, VarianLencana> = { TINGGI: 'bahaya', SEDANG: 'peringatan', BIASA: 'sukses' };

/** Perubahan oleh Admin: BE (withAdminMark) menambah `byAdmin: true` di diff. */
export function olehAdmin(diff: unknown): boolean {
  return !!diff && typeof diff === 'object' && (diff as Record<string, unknown>).byAdmin === true;
}

/** Pasangan {kunci: {from, to}} dari diff BE; null bila bentuk lain. `byAdmin` dan `reason` dipisah. */
export function pasanganSebelumSesudah(diff: unknown): { kunci: string; dari: unknown; ke: unknown }[] | null {
  if (!diff || typeof diff !== 'object' || Array.isArray(diff)) return null;
  const hasil: { kunci: string; dari: unknown; ke: unknown }[] = [];
  for (const [k, v] of Object.entries(diff as Record<string, unknown>)) {
    if (k === 'byAdmin' || k === 'reason' || k === 'alasan') continue;
    if (v && typeof v === 'object' && !Array.isArray(v) && 'from' in v && 'to' in v) {
      hasil.push({ kunci: k, dari: (v as { from: unknown }).from, ke: (v as { to: unknown }).to });
    } else return null;
  }
  return hasil.length > 0 ? hasil : null;
}

export function alasanDiff(diff: unknown): string | null {
  if (!diff || typeof diff !== 'object') return null;
  const d = diff as Record<string, unknown>;
  const a = d.reason ?? d.alasan;
  return typeof a === 'string' && a ? a : null;
}
