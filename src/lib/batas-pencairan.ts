/**
 * Batas pencairan komunitas (BE tahap 2: withdrawMinAmount/withdrawMaxAmount, null = tanpa batas) dan pesan terkunci.
 * Validasi di FE hanya pengantar; BE tetap penentu (400 "Minimal pencairan Rp X" / "Maksimal pencairan Rp Y per pengajuan. Diatur Pengurus.").
 */
import { formatRupiah } from '@/lib/format';

export const PESAN_DITANGGUHKAN = 'Komunitas sedang ditangguhkan. Aksi uang dikunci sampai ditinjau Admin.';

const rp = (n: number) => `Rp ${formatRupiah(n)}`;

/** "Minimal Rp X · maksimal Rp Y per pengajuan"; null bila tidak ada batas sama sekali. */
export function petunjukBatasPencairan(min?: number | null, maks?: number | null): string | null {
  const adaMin = typeof min === 'number' && min > 0;
  const adaMaks = typeof maks === 'number' && maks > 0;
  if (adaMin && adaMaks) return `Minimal ${rp(min)} · maksimal ${rp(maks)} per pengajuan`;
  if (adaMin) return `Minimal ${rp(min)} per pengajuan`;
  if (adaMaks) return `Maksimal ${rp(maks)} per pengajuan`;
  return null;
}

/** Pesan galat bila nominal di luar batas (sama kata dengan BE); null bila lolos atau nominal belum diisi. */
export function galatBatasPencairan(nominal: number, min?: number | null, maks?: number | null): string | null {
  if (!(nominal > 0)) return null;
  if (typeof min === 'number' && min > 0 && nominal < min) return `Minimal pencairan ${rp(min)}`;
  if (typeof maks === 'number' && maks > 0 && nominal > maks) return `Maksimal pencairan ${rp(maks)} per pengajuan. Diatur Pengurus.`;
  return null;
}
