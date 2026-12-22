/**
 * PDF Ilham 6.1 (F5): utilitas validasi dan tampilan rincian beberapa kali timbang per jenis.
 * Tanpa pembulatan diam-diam: KG harus > 0 maks 2 desimal; PCS harus bilangan bulat > 0.
 */

export const MAX_WEIGHING_QTY = 100000;
export const MAX_WEIGHINGS_PER_ITEM = 50;

/** Batas keras berat per setoran (kg), sama dengan `BATAS_BERAT_SETORAN_KG` di BE (waste-transactions.service). */
export const BATAS_BERAT_SETORAN_KG = 5000;

/** Bulatkan ke 2 desimal, sama dengan kolom `total_weight_kg` di BE (BE menolak total klien yang selisih > 0,01 kg dari jumlah baris). */
export function bulatkanKg(kg: number): number {
  return Math.round(kg * 100) / 100;
}

/**
 * Validasi berat TOTAL setoran (jumlah baris KG) sebelum kirim; teks sama dengan BE. null bila sah.
 * Setoran tanpa berat KG sama sekali (kosong atau hanya PCS) ditolak BE, jadi ditahan di klien juga.
 */
export function galatBeratSetoran(totalKg: number): string | null {
  const kg = bulatkanKg(totalKg);
  if (!(kg > 0)) return 'Total berat setoran harus lebih dari 0 kg';
  if (kg > BATAS_BERAT_SETORAN_KG) return `Berat setoran maksimal ${BATAS_BERAT_SETORAN_KG.toLocaleString('id-ID')} kg per setoran`;
  return null;
}

export interface ParsedWeighing {
  empty: boolean;
  value: number;
  error: string | null;
}

export function parseWeighingInput(raw: string, uom: string): ParsedWeighing {
  const trimmed = raw.trim().replace(',', '.');
  if (trimmed === '') return { empty: true, value: 0, error: null };
  if (trimmed.startsWith('-')) {
    return { empty: false, value: 0, error: 'Angka timbangan tidak boleh negatif' };
  }
  if (uom === 'PCS') {
    if (!/^\d+$/.test(trimmed)) {
      return { empty: false, value: 0, error: 'Satuan PCS harus bilangan bulat lebih dari 0' };
    }
    const n = Number(trimmed);
    if (!Number.isSafeInteger(n) || n <= 0) {
      return { empty: false, value: 0, error: 'Satuan PCS harus bilangan bulat lebih dari 0' };
    }
    if (n > MAX_WEIGHING_QTY) {
      return { empty: false, value: n, error: `Maksimal ${MAX_WEIGHING_QTY.toLocaleString('id-ID')}` };
    }
    return { empty: false, value: n, error: null };
  }

  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return { empty: false, value: 0, error: 'Satuan KG harus angka > 0 dengan maksimal 2 angka di belakang koma' };
  }
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n <= 0) {
    return { empty: false, value: 0, error: 'Berat harus lebih dari 0' };
  }
  if (n > MAX_WEIGHING_QTY) {
    return { empty: false, value: n, error: `Maksimal ${MAX_WEIGHING_QTY.toLocaleString('id-ID')} kg` };
  }
  return { empty: false, value: n, error: null };
}

export function evaluateItemWeighings(entries: string[] | undefined, uom: string): {
  values: number[];
  sum: number;
  errors: (string | null)[];
  itemError: string | null;
} {
  const rawList = entries && entries.length > 0 ? entries : [''];
  const parsed = rawList.map((raw) => parseWeighingInput(raw, uom));
  const errors = parsed.map((p) => p.error);
  const values = parsed.filter((p) => !p.empty && !p.error).map((p) => p.value);
  const sum = Math.round(values.reduce((acc, v) => acc + v, 0) * 100) / 100;
  let itemError: string | null = errors.find((e) => e !== null) ?? null;
  if (!itemError && sum > MAX_WEIGHING_QTY) {
    itemError = `Total timbangan per jenis maksimal ${MAX_WEIGHING_QTY.toLocaleString('id-ID')}`;
  }
  return { values, sum, errors, itemError };
}

export interface StoredLineWeighing {
  index?: number;
  catalogItemId?: string | null;
  material?: string;
  uom?: string;
  weighings?: number[];
}

/** Ambil rincian beberapa kali timbang dari metadata setoran untuk satu baris item (hanya bila > 1 kali timbang). */
export function lineWeighingsOf(
  metadata: Record<string, unknown> | null | undefined,
  line: { catalogItemId?: string | null; material: string },
  index: number
): number[] | null {
  const raw = (metadata as { lineWeighings?: unknown } | null | undefined)?.lineWeighings;
  if (!Array.isArray(raw)) return null;
  const entries = raw as StoredLineWeighing[];
  const byCatalog = line.catalogItemId ? entries.find((e) => e.catalogItemId && e.catalogItemId === line.catalogItemId) : undefined;
  const byIndex = entries.find((e) => e.index === index && (!e.material || e.material === line.material));
  const byMaterial = entries.find((e) => e.material === line.material);
  const match = byCatalog ?? byIndex ?? byMaterial;
  if (!match || !Array.isArray(match.weighings) || match.weighings.length <= 1) return null;
  const valid = match.weighings.filter((n): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0);
  return valid.length > 1 ? valid : null;
}

/** Format rincian timbangan: mis. `1,2 + 0,8 = 2 kg` atau `2 + 3 = 5 pcs`. */
export function formatWeighingsBreakdown(weighings: number[], uom: string): string {
  const fmt = (n: number) =>
    n.toLocaleString('id-ID', { maximumFractionDigits: uom === 'PCS' ? 0 : 2 });
  const sum = Math.round(weighings.reduce((acc, v) => acc + v, 0) * 100) / 100;
  return `${weighings.map(fmt).join(' + ')} = ${fmt(sum)} ${uom.toLowerCase()}`;
}
