import type { KomunitasRole, WasteTransactionSummary } from '@green-community/types';
import { KOMUNITAS_ROLE_LABEL } from '@/lib/labels';

/**
 * UG05: nama yang benar-benar mencatat setoran. `petugasName` bisa petugas pengganti saat pengurus/admin mencatat, jadi `recordedByName`
 * (dari recordedByMembership atau metadata.recordedByUserId) didahulukan; data lama tanpa field itu jatuh ke `petugasName`.
 */
export function recorderName(tx: Pick<WasteTransactionSummary, 'petugasName'> & { recordedByName?: string | null }): string | null {
  return tx.recordedByName ?? tx.petugasName;
}

/** Keputusan tim No. 43: tampilkan "[nama] ([peran])" bila peran pencatat (Pengurus/Petugas) tersedia. */
export function recorderLabel(
  tx: Pick<WasteTransactionSummary, 'petugasName'> & { recordedByName?: string | null; recordedByRole?: KomunitasRole | null }
): string | null {
  const name = recorderName(tx);
  if (!name) return null;
  const roleLabel = tx.recordedByRole ? KOMUNITAS_ROLE_LABEL[tx.recordedByRole] : null;
  return roleLabel ? `${name} (${roleLabel})` : name;
}
