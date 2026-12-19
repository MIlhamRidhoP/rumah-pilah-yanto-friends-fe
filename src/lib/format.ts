export function formatRupiah(value: number): string {
  return new Intl.NumberFormat('id-ID').format(Math.round(value));
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('id-ID').format(value);
}

/** E06: berat dalam kg, selalu satu angka desimal dengan pemisah id-ID ("15,5", "1.234,0"); pengganti `toFixed(1)` ("15.5"). */
export function formatKg(value: number | string): string {
  // Audit L8: berat yang bukan kelipatan 0,1 (mis. 2,25) tidak dibulatkan diam-diam ke 1 desimal; kelipatan 0,1 tetap "2,5".
  return new Intl.NumberFormat('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 3 }).format(Number(value));
}

/** E06: jumlah baris setoran sesuai satuannya: kg memakai `formatKg`, satuan lain (pcs, dst.) bilangan biasa ("2", bukan "2.0"). */
export function formatQty(value: number | string, uom: string | null | undefined): string {
  return uom && uom.toLowerCase() !== 'kg' ? formatNumber(Number(value)) : formatKg(value);
}

export function formatDate(value: string | Date): string {
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value));
}

export function formatDateTime(value: string | Date): string {
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(
    new Date(value)
  );
}

/**
 * RGS10: lama pesanan menunggu dihitung per tanggal kalender (zona waktu perangkat, sama dengan `formatDate`), bukan per 24 jam penuh.
 * Pesanan semalam pukul 21.50 dihitung "1 hari" esok paginya, bukan "sejak hari ini".
 */
export function waitingSinceLabel(createdAt: string | Date, now: Date = new Date()): string {
  const start = new Date(createdAt);
  const days = Math.round(
    (Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(start.getFullYear(), start.getMonth(), start.getDate())) / 86_400_000
  );
  return days > 0 ? `Menunggu ${days} hari` : 'Menunggu sejak hari ini';
}

/**
 * Bagian tanggal dan jam menurut WIB (Asia/Jakarta), sama di server dan peramban.
 * Server Next bisa berjalan dalam UTC; memakai getHours()/getDate() lokal untuk teks yang dirender server
 * (sapaan "Selamat pagi", tanggal hari ini) membuat isi server dan klien berbeda (galat hydration React #418/#425).
 */
const HARI_INGGRIS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export function bagianWib(d: Date = new Date()): { jam: number; hari: number; tanggal: number; bulan: number; tahun: number } {
  const p: Record<string, string> = {};
  for (const x of new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta',
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    weekday: 'short'
  }).formatToParts(d)) {
    p[x.type] = x.value;
  }
  return { jam: Number(p.hour) % 24, hari: HARI_INGGRIS.indexOf(p.weekday), tanggal: Number(p.day), bulan: Number(p.month) - 1, tahun: Number(p.year) };
}

/** Sapaan menurut jam WIB (sama di server dan klien). */
export function sapaanWib(d: Date = new Date()): string {
  const jam = bagianWib(d).jam;
  return jam < 11 ? 'Selamat pagi' : jam < 15 ? 'Selamat siang' : jam < 18 ? 'Selamat sore' : 'Selamat malam';
}
