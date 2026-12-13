'use client';

import { formatNumber } from '@/lib/format';
import { usePeriode } from '@/components/admin-shell-1/pemilih-periode';
import { labelPeriode } from '@/lib/periode';
import { Batang, GalatKartu, KartuPutih, KepalaKartu, Kerangka, KosongKartu } from './bagian';
import { kelompokkanJenis, kg, pesanGalat, useJenis } from './data';

const R = 66;
const KELILING = 2 * Math.PI * R;

const persen = (n: number) => `${new Intl.NumberFormat('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n)}%`;

/**
 * Kartu Jenis sampah (node 149799). Data: GET /dashboard/waste-type-breakdown (sepanjang waktu atau periode header, setoran menunggu + terverifikasi).
 * Tujuh jenis tampilan digabung menjadi lima baris (catatan desain 150129). Endpoint tidak menerima rentang, jadi tidak ikut periode.
 */
export function KartuJenis() {
  const q = useJenis();
  const { dari, sampai } = usePeriode();
  const baris = q.data ? kelompokkanJenis(q.data) : [];
  const total = baris.reduce((n, b) => n + b.kg, 0);
  const ringkas = baris.map((b) => `${b.kelompok.label} ${persen(total > 0 ? (b.kg / total) * 100 : 0)}`).join(', ');

  let mulai = 0;
  return (
    <KartuPutih aria-labelledby="judul-jenis" className="min-w-[300px] flex-1">
      <KepalaKartu id="judul-jenis" judul={q.data && total > 0 ? `Jenis sampah · ${kg(total)}` : 'Jenis sampah'} keterangan={dari || sampai ? `Berat ${labelPeriode(dari, sampai)} menurut jenis` : 'Berat sepanjang waktu menurut jenis'} />
      {q.isPending ? (
        <Kerangka label="Memuat jenis sampah">
          <Batang className="mx-auto h-[168px] w-[168px] !rounded-full" />
          <Batang className="mt-4 h-[120px] w-full" />
        </Kerangka>
      ) : q.isError ? (
        <GalatKartu pesan={pesanGalat(q.error, 'Jenis sampah tidak bisa dimuat. Periksa koneksi lalu coba lagi.')} onCobaLagi={() => void q.refetch()} />
      ) : total <= 0 ? (
        <KosongKartu>Belum ada setoran yang tercatat.</KosongKartu>
      ) : (
        <>
          <div className="relative mx-auto h-[168px] w-[168px]">
            <svg viewBox="0 0 168 168" width="168" height="168" role="img" aria-label={`Komposisi jenis sampah: ${ringkas}.`}>
              <g transform="rotate(-90 84 84)" fill="none" strokeWidth="26">
                {baris.map((b) => {
                  const bagian = (b.kg / total) * KELILING;
                  const el = b.kg > 0 ? (
                    <circle
                      key={b.kelompok.id}
                      cx="84"
                      cy="84"
                      r={R}
                      className={b.kelompok.stroke}
                      strokeDasharray={`${Math.max(0, bagian - 2)} ${KELILING - Math.max(0, bagian - 2)}`}
                      strokeDashoffset={-mulai}
                    />
                  ) : null;
                  mulai += bagian;
                  return el;
                })}
              </g>
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center" aria-hidden="true">
              <span className="text-[26px] font-bold leading-[31px] text-hutan-900">{total >= 1000 ? formatNumber(Math.round(total / 100) / 10) : formatNumber(Math.round(total * 10) / 10)}</span>
              <span className="text-xs text-tinta-700">{total >= 1000 ? 'ton total' : 'kg total'}</span>
            </div>
          </div>
          <ul className="flex flex-col">
            {baris.map((b) => (
              <li key={b.kelompok.id} className="flex min-h-11 items-center gap-3 py-1">
                <span className={`h-[10px] w-[10px] shrink-0 rounded-[3px] ${b.kelompok.bg}`} aria-hidden="true" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-[13px] font-semibold leading-4 text-tinta-900">{b.kelompok.label}</span>
                  <span className="text-xs text-tinta-700">{kg(b.kg)}</span>
                </span>
                <span className="text-sm font-bold text-tinta-900">{persen((b.kg / total) * 100)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </KartuPutih>
  );
}
