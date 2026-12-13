import { Lencana } from '@/components/admin-1';
import { formatNumber } from '@/lib/format';
import type { RingkasanSetoran } from './helpers';

/**
 * Kartu "Menunggu verifikasi per komunitas" (frame 159137 node 159797): putih, radius 20, padding 16, gap 12; judul 16/700;
 * baris kartu komunitas (gap 12) yang masing-masing 241x99 pada lebar 1000, jadi empat kartu pas satu baris.
 * Komunitas ke-5 dan seterusnya (urutan dari BE: terbanyak menunggu dulu) dicapai dengan menggulir baris ke samping,
 * sehingga tidak ada komunitas yang menunggu tersembunyi. Disembunyikan bila tidak ada yang menunggu.
 */
export function KartuMenungguKomunitas({ data }: { data: RingkasanSetoran['pendingByKomunitas'] }) {
  if (data.length === 0) return null;
  return (
    <section aria-labelledby="judul-menunggu-komunitas" className="flex flex-col gap-3 rounded-r1-20 bg-kartu p-4">
      <h2 id="judul-menunggu-komunitas" className="text-base font-bold leading-[19px] text-hutan-900">
        Menunggu verifikasi per komunitas
      </h2>
      {/* Wilayah gulir bisa difokus papan ketik agar komunitas di luar layar terjangkau. */}
      <ul
        tabIndex={0}
        aria-label="Komunitas dengan setoran menunggu verifikasi"
        className="flex gap-3 overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
      >
        {data.map((k) => (
          <li
            key={k.komunitasId}
            className="flex min-h-[99px] w-[calc(25%-9px)] min-w-[200px] shrink-0 flex-col gap-[6px] rounded-r1-12 border border-krem-200 p-3"
          >
            <p className="truncate text-xs font-semibold leading-[15px] text-tinta-700" title={k.komunitasName}>
              {k.komunitasName}
            </p>
            <p className="text-lg font-bold leading-[22px] text-hutan-900">{formatNumber(k.pending)} setoran</p>
            {k.pendingOlderThan2Days > 0 ? (
              <Lencana varian="bahaya" className="self-start">
                {formatNumber(k.pendingOlderThan2Days)} lebih dari 2 hari
              </Lencana>
            ) : (
              <Lencana varian="sukses" className="self-start">
                Dalam batas
              </Lencana>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
