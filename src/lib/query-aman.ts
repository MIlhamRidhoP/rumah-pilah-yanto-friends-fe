/**
 * Pagar query GET di sisi FE. BE kini menolak 400 query tak sah (enum peka huruf besar-kecil, tanggal di luar 1900..2200 atau bukan
 * tanggal kalender, teks > 100 karakter, 'undefined'/'null' sebagai teks). Fungsi di sini membuang atau memotong nilai sebelum dikirim.
 */

/** Batas panjang teks bebas (search, q, kecamatan) di BE. */
export const MAKS_TEKS_QUERY = 100;
/** Kunci query teks bebas yang dipotong ke MAKS_TEKS_QUERY. */
const KUNCI_TEKS = new Set(['search', 'q', 'kecamatan', 'cari']);
/** Kunci query tanggal (YYYY-MM-DD atau ISO 8601); tanggal tak sah dibuang, bukan dikirim. */
const KUNCI_TANGGAL = new Set(['dateFrom', 'dateTo', 'from', 'to', 'dari', 'sampai']);

const TANGGAL_SAJA = /^\d{4}-\d{2}-\d{2}$/;
const TAHUN_MIN = 1900;
const TAHUN_MAKS = 2200;

/** True bila `v` adalah tanggal YYYY-MM-DD yang ada di kalender dan bertahun 1900..2200. */
export function tanggalSahBe(v: string): boolean {
  if (!TANGGAL_SAJA.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) return false;
  const t = d.getUTCFullYear();
  return t >= TAHUN_MIN && t <= TAHUN_MAKS;
}

/** True bila `v` tanggal-saja atau ISO 8601 yang bisa diurai dan bertahun 1900..2200. */
export function tanggalQuerySah(v: string): boolean {
  if (TANGGAL_SAJA.test(v)) return tanggalSahBe(v);
  if (!/^\d{4}-\d{2}-\d{2}T/.test(v)) return false;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return false;
  const t = d.getUTCFullYear();
  return t >= TAHUN_MIN && t <= TAHUN_MAKS;
}

/** Nilai enum persis (huruf besar-kecil dihormati) atau undefined bila tak dikenal; dipakai untuk nilai yang berasal dari URL. */
export function enumAtauKosong<T extends string>(nilai: string | null | undefined, daftar: readonly T[]): T | undefined {
  return nilai != null && (daftar as readonly string[]).includes(nilai) ? (nilai as T) : undefined;
}

/**
 * Menyaring satu pasangan query. Mengembalikan undefined bila nilai harus tidak dikirim: kosong, teks 'undefined'/'null', atau tanggal tak sah.
 * Teks bebas dipotong ke 100 karakter setelah dirapikan.
 */
export function saringNilaiQuery(kunci: string, nilai: unknown): string | undefined {
  if (nilai === undefined || nilai === null) return undefined;
  if (typeof nilai === 'number' && !Number.isFinite(nilai)) return undefined;
  let t = String(nilai);
  if (t === '' || t === 'undefined' || t === 'null' || t === 'NaN') return undefined;
  if (KUNCI_TEKS.has(kunci)) {
    t = t.trim().slice(0, MAKS_TEKS_QUERY);
    return t === '' ? undefined : t;
  }
  if (KUNCI_TANGGAL.has(kunci)) return tanggalQuerySah(t.trim()) ? t.trim() : undefined;
  return t;
}
