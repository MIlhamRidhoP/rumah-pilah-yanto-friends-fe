export const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember'
];

/** Exclusive [start, end) ms bounds for a calendar year, or a single month within it when `month` isn't 'all'. */
export function periodBounds(year: number, month: string): { start: number; end: number } {
  if (month === 'all') return { start: new Date(year, 0, 1).getTime(), end: new Date(year + 1, 0, 1).getTime() };
  const m = Number(month);
  return { start: new Date(year, m, 1).getTime(), end: new Date(year, m + 1, 1).getTime() };
}

/** Cutoff for resolving "price as of" a chosen year/month — the period's end, clamped to now if it's still ongoing. `null` means no period is selected ("Semua"). */
export function periodAsOf(year: string, month: string): number | null {
  if (year === 'all') return null;
  const { end } = periodBounds(Number(year), month);
  const now = Date.now();
  return now < end ? now : end - 1;
}
