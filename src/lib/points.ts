/** Fallback point rules while the platform's admin-configured rules are loading or unset. */
export const DEFAULT_POINTS_PER_KG = 3;
export const DEFAULT_KEAKTIFAN_POINTS = 1;
export const DEFAULT_EVENT_POINTS = 1;

/** Points a deposit of `weightKg` kg earns at `pointsPerKg` — mirrors the API's award for waste points. */
export const pointsForWeight = (weightKg: number, pointsPerKg: number = DEFAULT_POINTS_PER_KG): number =>
  Math.round(weightKg * pointsPerKg);

/**
 * Poin satu setoran dengan rumus server (`depositPoints`): round(kg x poin/kg) + poin keaktifan; 0 bila tanpa berat.
 * Dipakai pratinjau Catat Setoran dan estimasi poin setoran yang masih menunggu (UK13), supaya keduanya sama.
 */
export const depositPointsEstimate = (
  weightKg: number,
  pointsPerKg: number = DEFAULT_POINTS_PER_KG,
  keaktifanPoints: number = DEFAULT_KEAKTIFAN_POINTS
): number => (weightKg > 0 ? pointsForWeight(weightKg, pointsPerKg) + keaktifanPoints : 0);

/**
 * Rincian poin satu baris berat untuk detail setoran: "2,5 kg × 3 pts/kg = 8 pts + bonus keaktifan 1 pts = 9 pts".
 * Rumus server: poin = round(kg × poin/kg) + bonus keaktifan. Tarif yang dipakai adalah tarif aturan poin (bukan total poin dibagi berat,
 * yang salah karena bonus keaktifan ikut terhitung). Bonus = total poin - poin berat; bila tak positif, bonus tidak ditampilkan.
 * `totalPoin` null/undefined = estimasi (setoran belum terverifikasi): total dihitung dari aturan.
 */
export function rincianPoinSetoran(
  weightKg: number,
  pointsPerKg: number,
  keaktifanPoints: number,
  totalPoin?: number | null
): { beratPoints: number; bonus: number; total: number; teks: (kgTeks: string, fmt: (n: number) => string) => string } {
  const beratPoints = pointsForWeight(weightKg, pointsPerKg);
  const total = totalPoin != null ? totalPoin : weightKg > 0 ? beratPoints + keaktifanPoints : 0;
  const bonus = total > beratPoints ? total - beratPoints : 0;
  return {
    beratPoints,
    bonus,
    total,
    teks: (kgTeks, fmt) =>
      `${kgTeks} kg × ${fmt(pointsPerKg)} pts/kg = ${fmt(beratPoints)} pts` + (bonus > 0 ? ` + bonus keaktifan ${fmt(bonus)} pts = ${fmt(total)} pts` : '')
  };
}
