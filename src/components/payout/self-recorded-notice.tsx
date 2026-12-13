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

/** Warning for the verifier: the person who recorded this deposit is also the anggota it is credited to. */
export function SelfRecordedNotice({
  tx,
  canVerify = true
}: {
  tx: Pick<WasteTransactionSummary, 'selfRecorded' | 'petugasName'> & { recordedByName?: string | null };
  /** UP16: pembaca yang tidak bisa memverifikasi (mis. pencatatnya sendiri) tidak diberi ajakan "periksa sebelum memverifikasi". */
  canVerify?: boolean;
}) {
  if (!tx.selfRecorded) return null;
  const name = recorderName(tx);
  if (!canVerify) {
    return (
      <div className="mt-1 rounded-sm border border-border bg-surface p-2.5 text-xs text-muted">
        Dicatat {name ? `oleh ${name} ` : ''}atas nama pencatat sendiri, jadi diverifikasi oleh staf lain di komunitas.
      </div>
    );
  }
  return (
    <div className="mt-1 rounded-sm border border-gold/40 bg-gold-soft p-2.5 text-xs font-semibold text-gold-deep">
      Dicatat {name ? `oleh ${name} ` : ''}atas nama pencatat sendiri — periksa berat dan nilainya dengan teliti sebelum memverifikasi.
    </div>
  );
}
