/** Periode halaman Admin 1.0: disimpan di query URL (`?dari=YYYY-MM-DD&sampai=YYYY-MM-DD`) supaya header dan halaman berbagi state. */

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const TANGGAL_ID = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;

function valid(t: number, b: number, h: number): boolean {
  // BE menolak tanggal bertahun di luar 1900..2200 (400), jadi periode seperti 0001-01-01 dianggap tidak valid.
  if (t < 1900 || t > 2200) return false;
  if (b < 1 || b > 12 || h < 1) return false;
  const d = new Date(Date.UTC(t, b - 1, h));
  return d.getUTCFullYear() === t && d.getUTCMonth() === b - 1 && d.getUTCDate() === h;
}

/** Mengembalikan nilai ISO bila valid, selain itu string kosong. */
export function isoValid(v: string | null | undefined): string {
  const m = v ? ISO.exec(v) : null;
  return m && valid(Number(m[1]), Number(m[2]), Number(m[3])) ? v! : '';
}

/** "2026-11-18" menjadi "18/11/2026" (tampilan Indonesia di kolom isian). */
export function isoKeInput(iso: string): string {
  const m = ISO.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}

/** "18/11/2026" (atau "1/2/2026") menjadi "2026-11-18"; string kosong bila tidak valid. */
export function inputKeIso(teks: string): string {
  const m = TANGGAL_ID.exec(teks.trim());
  if (!m) return '';
  const [h, b, t] = [Number(m[1]), Number(m[2]), Number(m[3])];
  return valid(t, b, h) ? `${m[3]}-${String(b).padStart(2, '0')}-${String(h).padStart(2, '0')}` : '';
}

function bagian(iso: string) {
  const m = ISO.exec(iso)!;
  return { t: Number(m[1]), b: Number(m[2]), h: Number(m[3]) };
}

/** Label tombol periode: "1–18 Nov 2026", "1 Nov – 18 Des 2026", "Semua periode" bila kosong. */
export function labelPeriode(dari: string, sampai: string): string {
  if (!dari && !sampai) return 'Semua periode';
  const tgl = (p: ReturnType<typeof bagian>, tahun = true) => `${p.h} ${BULAN[p.b - 1]}${tahun ? ` ${p.t}` : ''}`;
  if (dari && !sampai) return `Mulai ${tgl(bagian(dari))}`;
  if (!dari && sampai) return `Sampai ${tgl(bagian(sampai))}`;
  const a = bagian(dari);
  const z = bagian(sampai);
  if (dari === sampai) return tgl(a);
  if (a.t === z.t && a.b === z.b) return `${a.h}–${z.h} ${BULAN[z.b - 1]} ${z.t}`;
  if (a.t === z.t) return `${tgl(a, false)} – ${tgl(z)}`;
  return `${tgl(a)} – ${tgl(z)}`;
}
