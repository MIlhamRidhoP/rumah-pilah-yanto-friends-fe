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
