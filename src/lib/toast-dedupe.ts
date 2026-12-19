import { toast } from 'sonner';

/**
 * Toast ganda (audit N6): satu aksi (satu permintaan) memunculkan dua toast yang sama. Permintaan tulis identik yang masih berjalan digabung oleh
 * `dedupeWrite` (lib/write-dedupe.ts), sehingga dua pemanggil yang sama-sama menunggu satu promise sama-sama menjalankan `onSuccess` dan memanggil
 * toast. Pagar ini menahan toast dengan jenis dan teks identik dalam jendela singkat, apa pun penyebab pemanggilan gandanya.
 * Akar utamanya sudah ditutup di sumber (dialog konfirmasi mengabaikan aktivasi ganda: components/pwa-1/sheet.tsx); pagar ini hanya jaring pengaman.
 * Toast ber-`id` (pembaruan toast yang sudah tampil) TIDAK pernah disaring, supaya pembaruan tidak tertelan.
 * Dipasang sekali dari providers.tsx.
 */
const JENDELA_MS = 1500;
const terakhir = new Map<string, number>();

function sudahBaruSaja(kunci: string): boolean {
  const kini = Date.now();
  const lalu = terakhir.get(kunci);
  if (lalu !== undefined && kini - lalu < JENDELA_MS) return true;
  terakhir.set(kunci, kini);
  if (terakhir.size > 50) {
    for (const [k, t] of terakhir) if (kini - t >= JENDELA_MS) terakhir.delete(k);
  }
  return false;
}

/** Kunci jenis + teks; null bila pesan bukan teks sederhana (mis. elemen React) atau opsi memuat `id` (pembaruan toast), yang tidak disaring. */
export function kunciToast(jenis: string, pesan: unknown, data?: unknown): string | null {
  if (typeof pesan !== 'string') return null;
  if (data && typeof data === 'object' && 'id' in data && (data as { id?: unknown }).id !== undefined) return null;
  const deskripsi = data && typeof data === 'object' && 'description' in data && typeof (data as { description?: unknown }).description === 'string' ? (data as { description: string }).description : '';
  return `${jenis}|${pesan}|${deskripsi}`;
}

/** Untuk toast kustom (tampilkanToastBerhasil): true bila toast yang sama baru saja tampil. */
export function toastKembar(jenis: string, judul: string, keterangan?: string): boolean {
  return sudahBaruSaja(`${jenis}|${judul}|${keterangan ?? ''}`);
}

let terpasang = false;

export function pasangPagarToastGanda(): void {
  if (terpasang) return;
  terpasang = true;
  type Pemanggil = (pesan: unknown, data?: unknown) => string | number;
  const bungkus = (jenis: 'success' | 'error' | 'info' | 'warning' | 'message') => {
    const asli = (toast as unknown as Record<string, Pemanggil>)[jenis];
    if (typeof asli !== 'function') return;
    (toast as unknown as Record<string, Pemanggil>)[jenis] = (pesan, data) => {
      const kunci = kunciToast(jenis, pesan, data);
      if (kunci && sudahBaruSaja(kunci)) return '';
      return asli.call(toast, pesan, data);
    };
  };
  (['success', 'error', 'info', 'warning', 'message'] as const).forEach(bungkus);
}
