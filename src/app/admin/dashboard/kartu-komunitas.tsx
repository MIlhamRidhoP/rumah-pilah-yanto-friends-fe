'use client';

import Link from 'next/link';
import { formatNumber } from '@/lib/format';
import { Lencana } from '@/components/admin-1';
import { usePeriode } from '@/components/admin-shell-1/pemilih-periode';
import { labelPeriode } from '@/lib/periode';
import { Batang, GalatKartu, KartuPutih, KepalaKartu, Kerangka, KosongKartu, TautanKartu } from './bagian';
import { kg, pesanGalat, usePerhatian, useStatistikKomunitas, useTopKomunitas, type KomunitasPerhatian } from './data';

/** Alasan "perlu perhatian" hanya dari kriteria yang dihitung BE (GET /komunitas/attention). */
function alasan(k: KomunitasPerhatian): string[] {
  const a: string[] = [];
  if (k.pendingOlderThan48h > 0) a.push(`${formatNumber(k.pendingOlderThan48h)} setoran lebih dari 48 jam`);
  else if (k.pendingCount > 0) a.push(`${formatNumber(k.pendingCount)} setoran menunggu`);
  if (k.noActiveStaff) a.push('Tanpa Pengurus atau Petugas aktif');
  if (k.suspended) a.push('Ditangguhkan');
  return a;
}

/**
 * Kartu Komunitas (node 149151). Tabel lintas komunitas di desain butuh berat, setoran, dan anggota per komunitas untuk periode terpilih
 * (BUTUH BE), jadi dibagi dua daftar dari endpoint yang ada: "Perlu perhatian" (GET /komunitas/attention) dan "Berat tertinggi"
 * (GET /dashboard/top-komunitas, mengikuti periode di header). Ringkasan jumlah dari GET /komunitas/stats-admin.
 */
export function KartuKomunitas() {
  const perhatian = usePerhatian();
  const top = useTopKomunitas();
  const { dari, sampai } = usePeriode();
  const stat = useStatistikKomunitas();
  const maks = top.data?.[0]?.totalWeightKg || 1;
  return (
    <KartuPutih aria-labelledby="judul-komunitas">
      <KepalaKartu
        id="judul-komunitas"
        judul="Komunitas"
        keterangan={stat.data ? `${formatNumber(stat.data.approved)} komunitas aktif dan ${formatNumber(stat.data.pending)} menunggu verifikasi` : undefined}
        aksi={<TautanKartu href="/admin/komunitas">Lihat semua komunitas</TautanKartu>}
      />
      <div className="flex flex-wrap gap-6">
        <section aria-labelledby="judul-perhatian" className="flex min-w-[320px] flex-1 flex-col gap-2">
          <h3 id="judul-perhatian" className="flex items-center gap-2 text-base font-bold text-hutan-900">
            Perlu perhatian
            {perhatian.data ? <Lencana varian={perhatian.data.total > 0 ? 'peringatan' : 'sukses'}>{formatNumber(perhatian.data.total)}</Lencana> : null}
          </h3>
          {perhatian.isPending ? (
            <Kerangka label="Memuat komunitas yang perlu perhatian">
              <Batang className="h-16 w-full" />
            </Kerangka>
          ) : perhatian.isError ? (
            <GalatKartu pesan={pesanGalat(perhatian.error, 'Daftar perhatian tidak bisa dimuat.')} onCobaLagi={() => void perhatian.refetch()} />
          ) : perhatian.data.items.length === 0 ? (
            <KosongKartu>Tidak ada komunitas yang perlu perhatian.</KosongKartu>
          ) : (
            <ul>
              {perhatian.data.items.slice(0, 6).map((k) => (
                <li key={k.komunitasId} className="flex min-h-[64px] items-center gap-3 border-b border-krem-200 py-2 last:border-b-0">
                  <div className="flex min-w-0 flex-1 flex-col">
                    <Link href="/admin/komunitas" className="truncate text-[13px] font-semibold text-tinta-900 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
                      {k.name}
                    </Link>
                    <span className="text-xs text-tinta-700">{k.kecamatan}</span>
                  </div>
                  <span className="max-w-[200px] text-[13px] font-semibold text-tinta-900">{alasan(k).join(', ')}</span>
                </li>
              ))}
            </ul>
          )}
          {perhatian.data && perhatian.data.items.length > 6 ? <p className="text-xs text-tinta-700">Menampilkan 6 dari {formatNumber(perhatian.data.items.length)} komunitas.</p> : null}
        </section>

        <section aria-labelledby="judul-top" className="flex min-w-[320px] flex-1 flex-col gap-2">
          <h3 id="judul-top" className="text-base font-bold text-hutan-900">
            Berat tertinggi <span className="text-xs font-normal text-tinta-700">{dari || sampai ? labelPeriode(dari, sampai) : 'sepanjang waktu'}</span>
          </h3>
          {top.isPending ? (
            <Kerangka label="Memuat komunitas teratas">
              <Batang className="h-16 w-full" />
            </Kerangka>
          ) : top.isError ? (
            <GalatKartu pesan={pesanGalat(top.error, 'Komunitas teratas tidak bisa dimuat.')} onCobaLagi={() => void top.refetch()} />
          ) : top.data.length === 0 ? (
            <KosongKartu>Belum ada komunitas dengan setoran.</KosongKartu>
          ) : (
            <ol>
              {top.data.map((k, i) => (
                <li key={k.id} className="flex min-h-[64px] items-center gap-3 border-b border-krem-200 py-2 last:border-b-0">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-krem-50 text-xs font-bold text-hutan-900">{i + 1}</span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="truncate text-[13px] font-semibold text-tinta-900">
                      {k.name} <span className="text-xs font-normal text-tinta-700">{k.kecamatan}</span>
                    </span>
                    <span className="h-2 w-full rounded bg-krem-200" aria-hidden="true">
                      <span className="block h-2 rounded bg-grafik-batang-gelap" style={{ width: `${Math.max(2, Math.round((k.totalWeightKg / maks) * 100))}%` }} />
                    </span>
                  </div>
                  <span className="w-24 shrink-0 text-right text-sm font-semibold text-tinta-900">{kg(k.totalWeightKg)}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </KartuPutih>
  );
}
