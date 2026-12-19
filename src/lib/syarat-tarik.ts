/**
 * Syarat setoran sebelum tarik saldo yang BERLAKU untuk satu keanggotaan.
 * BE (GET savings balance) mengirim ambang komunitas mentah (`withdrawMinDeposits`) dan aturan turunan (`withdrawRule`).
 * Anggota lama (withdrawExempt) punya `isNewMember: false` walau setorannya di bawah ambang: syarat tidak berlaku (0).
 */
export function syaratSetorBerlaku(b: {
  withdrawMinDeposits: number;
  verifiedDepositCount: number;
  withdrawRule?: { isNewMember: boolean } | null;
}): number {
  const dibebaskan = b.withdrawRule?.isNewMember === false && b.verifiedDepositCount < b.withdrawMinDeposits;
  return dibebaskan ? 0 : b.withdrawMinDeposits;
}
