import type { ApiResponse } from '@green-community/types';
import { API_BASE } from './api-url';
import { saringNilaiQuery } from './query-aman';

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    /** `data.code` dari envelope galat BE (mis. MUST_CHANGE_PASSWORD); kosong bila tidak ada. */
    public code?: string,
    /** `data.retryAfterSeconds` pada galat 429 (RATE_LIMITED); kosong bila BE tidak mengirim. */
    public retryAfterSeconds?: number,
    /** `data.attemptsRemaining` pada MFA_CODE_INVALID: sisa percobaan sebelum dikunci. */
    public attemptsRemaining?: number,
    /** `data` mentah dari envelope galat BE (mis. rincian 409 NILAI_BERBEDA, 429 REMIND_THROTTLED); kosong bila tidak ada. */
    public data?: unknown
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Kode galat BE: sandi sementara belum diganti (semua endpoint ber-JWT kecuali /auth/me, change-password, logout membalas 403). */
export const MUST_CHANGE_PASSWORD_CODE = 'MUST_CHANGE_PASSWORD';

/** Kode galat BE: keanggotaan dinonaktifkan Pengurus; semua aksi tulis ditolak 403 (membaca data sendiri tetap boleh). */
export const MEMBERSHIP_INACTIVE_CODE = 'MEMBERSHIP_INACTIVE';

export const SERVER_UNREACHABLE_MESSAGE = 'Server tidak dapat dihubungi. Periksa koneksi internet lalu coba lagi.';
/** Kode ApiError (status 0) bila permintaan melewati `timeoutMs`: server mungkin sudah memprosesnya, jadi pemanggil harus kirim ulang dengan kunci idempoten yang sama. */
export const REQUEST_TIMEOUT_CODE = 'REQUEST_TIMEOUT';
export const REQUEST_TIMEOUT_MESSAGE = 'Koneksi terputus atau terlalu lambat. Hasil pengiriman belum diketahui.';
/** 413 (isi permintaan melebihi batas BE/proxy): pesan seragam, tidak bergantung pada bentuk jawaban. */
export const DATA_TERLALU_BESAR_MESSAGE = 'Data terlalu besar. Perkecil ukurannya lalu coba lagi.';
export const SERVER_ERROR_MESSAGE = 'Server sedang bermasalah. Coba lagi beberapa saat lagi.';

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  token?: string | null;
  query?: Record<string, string | number | boolean | undefined>;
  /** Batas waktu menunggu jawaban (ms). Lewat batas: ApiError status 0 dengan kode REQUEST_TIMEOUT. Tanpa nilai ini tidak ada batas (perilaku lama). */
  timeoutMs?: number;
}

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, token, query, timeoutMs } = options;

  const url = new URL(`${API_BASE}${path}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      // Pagar query: BE menolak 400 nilai tak sah, jadi 'undefined'/'null', tanggal di luar 1900..2200, dan teks > 100 karakter tidak dikirim apa adanya.
      const nilai = saringNilaiQuery(key, value);
      if (nilai !== undefined) url.searchParams.set(key, nilai);
    }
  }

  const isFormData = body instanceof FormData;

  let res: Response;
  const pengendali = timeoutMs ? new AbortController() : undefined;
  let habisWaktu = false;
  const pewaktu = pengendali
    ? setTimeout(() => {
        habisWaktu = true;
        pengendali.abort();
      }, timeoutMs)
    : undefined;
  try {
    res = await fetch(url.toString(), {
      method,
      signal: pengendali?.signal,
      headers: {
        ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
      cache: 'no-store'
    });
  } catch {
    if (pewaktu) clearTimeout(pewaktu);
    // Melewati batas waktu: server mungkin sudah menerima permintaan (jawaban saja yang tidak sampai).
    if (habisWaktu) throw new ApiError(REQUEST_TIMEOUT_MESSAGE, 0, REQUEST_TIMEOUT_CODE);
    // A10: server mati atau jaringan putus dibedakan dari galat yang dijawab server (status 0 = tidak ada jawaban).
    throw new ApiError(SERVER_UNREACHABLE_MESSAGE, 0);
  }

  // Batas waktu juga mencakup pembacaan isi jawaban: body yang menggantung ikut dibatalkan (abort), bukan menunggu tanpa akhir.
  let json: ApiResponse<T>;
  try {
    json = (await res.json()) as ApiResponse<T>;
  } catch {
    if (habisWaktu) throw new ApiError(REQUEST_TIMEOUT_MESSAGE, 0, REQUEST_TIMEOUT_CODE);
    // A10: jawaban bukan JSON (mis. 502 dari proxy) bukan "salah sandi".
    throw new ApiError(res.status === 413 ? DATA_TERLALU_BESAR_MESSAGE : res.status >= 500 ? SERVER_ERROR_MESSAGE : 'Terjadi kesalahan', res.status);
  } finally {
    if (pewaktu) clearTimeout(pewaktu);
  }
  if (!res.ok || !json.success) {
    const code = (json.data as { code?: unknown } | null | undefined)?.code;
    const detik = (json.data as { retryAfterSeconds?: unknown } | null | undefined)?.retryAfterSeconds;
    const sisa = (json.data as { attemptsRemaining?: unknown } | null | undefined)?.attemptsRemaining;
    throw new ApiError(
      res.status === 413 ? DATA_TERLALU_BESAR_MESSAGE : (json.message ?? 'Terjadi kesalahan'),
      res.status,
      typeof code === 'string' ? code : undefined,
      typeof detik === 'number' ? detik : undefined,
      typeof sisa === 'number' ? sisa : undefined,
      json.data ?? undefined
    );
  }
  return json.data;
}

export interface BerkasUnduhan {
  blob: Blob;
  /** Nama berkas dari X-Export-Filename, cadangan Content-Disposition; null bila tidak terbaca. */
  namaBerkas: string | null;
  /** Header X-Export-Count; null bila tidak ada. */
  jumlah: number | null;
  /** Header X-Export-Truncated: true bila hasil dipotong oleh batas BE. */
  terpotong: boolean;
}

/** Nama berkas dari Content-Disposition (`filename="x.csv"` atau `filename*=UTF-8''x.csv`). */
export function namaBerkasDariHeader(header: string | null): string | null {
  if (!header) return null;
  const utf8 = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(header);
  if (utf8) {
    try {
      return decodeURIComponent(utf8[1].trim());
    } catch {
      /* jatuh ke filename biasa */
    }
  }
  const biasa = /filename\s*=\s*"?([^";]+)"?/i.exec(header);
  return biasa ? biasa[1].trim() : null;
}

/**
 * Nama berkas ekspor: X-Export-Filename lebih dulu (BE tidak mengirim Content-Disposition untuk PDF), lalu Content-Disposition
 * sebagai cadangan. Nilai X-Export-Filename boleh berkode persen.
 */
export function namaBerkasDariResponse(headers: Pick<Headers, 'get'>): string | null {
  const khusus = headers.get('X-Export-Filename');
  if (khusus && khusus.trim()) {
    try {
      return decodeURIComponent(khusus.trim());
    } catch {
      return khusus.trim();
    }
  }
  return namaBerkasDariHeader(headers.get('Content-Disposition'));
}

/**
 * GET yang menjawab berkas (bukan envelope JSON), mis. ekspor CSV. Galat dari BE tetap berbentuk envelope JSON dan
 * dijadikan ApiError dengan pesan BE.
 */
export async function apiFetchBerkas(path: string, options: Pick<RequestOptions, 'token' | 'query'> = {}): Promise<BerkasUnduhan> {
  const { token, query } = options;
  const url = new URL(`${API_BASE}${path}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      const nilai = saringNilaiQuery(key, value);
      if (nilai !== undefined) url.searchParams.set(key, nilai);
    }
  }

  let res: Response;
  try {
    res = await fetch(url.toString(), { headers: token ? { Authorization: `Bearer ${token}` } : {}, cache: 'no-store' });
  } catch {
    throw new ApiError(SERVER_UNREACHABLE_MESSAGE, 0);
  }

  if (!res.ok) {
    let pesan: string | undefined;
    try {
      pesan = ((await res.json()) as { message?: string }).message;
    } catch {
      /* bukan JSON */
    }
    throw new ApiError(pesan || (res.status >= 500 ? SERVER_ERROR_MESSAGE : 'Terjadi kesalahan'), res.status);
  }

  const jumlah = Number(res.headers.get('X-Export-Count'));
  return {
    blob: await res.blob(),
    namaBerkas: namaBerkasDariResponse(res.headers),
    jumlah: res.headers.get('X-Export-Count') !== null && Number.isFinite(jumlah) ? jumlah : null,
    terpotong: res.headers.get('X-Export-Truncated') === 'true'
  };
}
