/**
 * Klik ganda tidak mengirim permintaan tulis yang sama dua kali (temuan QA RGS01, RGD01-RGD04, RGD06).
 *
 * Banyak tombol simpan hanya dikunci lewat `isPending` React Query, yang baru berlaku setelah render ulang, sehingga klik kedua
 * yang sangat cepat lolos dan membuat data ganda (stok +10, dua penukaran poin, dua produk, dua post). Daripada menambal setiap
 * tombol, useApi menahan permintaan tulis yang identik (metode, path, query, isi) selama yang pertama masih berjalan: pemanggil kedua
 * menerima hasil (atau galat) yang sama tanpa mengirim lagi. Begitu selesai, permintaan yang sama boleh dikirim lagi.
 * Unggahan (FormData) dan GET tidak ditahan.
 */
interface WriteOptions {
  method?: string;
  body?: unknown;
  query?: Record<string, unknown>;
}

const inFlight = new Map<string, Promise<unknown>>();

/** Kunci permintaan tulis, atau `null` bila permintaan ini tidak perlu ditahan. */
export function writeRequestKey(path: string, options: WriteOptions | undefined): string | null {
  const method = (options?.method ?? 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD') return null;
  const body = options?.body;
  if (typeof FormData !== 'undefined' && body instanceof FormData) return null;
  try {
    return `${method} ${path} ${JSON.stringify(options?.query ?? null)} ${JSON.stringify(body ?? null)}`;
  } catch {
    return null;
  }
}

/** Jalankan `send`, kecuali permintaan dengan kunci yang sama masih berjalan: pakai hasil yang itu. */
export function dedupeWrite<T>(key: string | null, send: () => Promise<T>): Promise<T> {
  if (!key) return send();
  const running = inFlight.get(key);
  if (running) return running as Promise<T>;
  const p = send().finally(() => {
    inFlight.delete(key);
  });
  inFlight.set(key, p);
  return p;
}
