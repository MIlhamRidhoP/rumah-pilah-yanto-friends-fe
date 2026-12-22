'use client';

import * as React from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatNumber } from '@/lib/format';

/*
 * Grafik interaktif Admin 1.0 (batang, garis, donat): tooltip saat hover atau fokus, klik/Enter/Spasi memilih (onPilih), elemen terpilih
 * disorot dan chip "Disaring: X ×" menghapus pilihan. Dibangun dari pola grafik laporan (laporan/kartu.tsx): SVG dan div sendiri,
 * tanpa pustaka grafik. Warna hanya dari token Tailwind.
 */

export interface TitikGrafik {
  /** Kunci unik; dikirim ke `onPilih`. */
  kunci: string;
  /** Label sumbu dan tooltip. */
  label: string;
  nilai: number;
  /** Label sumbu pendek (bawaan `label`). */
  singkat?: string;
  /** Nilai periode pembanding (periode lalu) untuk garis putus abu pada grafik batang; null/undefined = tidak ada pembanding di titik ini. */
  pembanding?: number | null;
  /** Label titik pembanding untuk tooltip, mis. "17 Okt". */
  labelPembanding?: string;
}

export interface GrafikKlikProps {
  jenis: 'batang' | 'garis' | 'donat';
  data: TitikGrafik[];
  /** Kunci terpilih (terkendali). */
  terpilih?: string | null;
  /** Dipanggil dengan kunci titik yang dipilih, atau null saat pilihan dihapus. Tanpa prop ini grafik hanya menampilkan tooltip. */
  onPilih?: (kunci: string | null) => void;
  /** Format nilai di tooltip dan sumbu, mis. (n) => `${n} kg`. */
  formatNilai?: (nilai: number) => string;
  /** Nama grafik untuk pembaca layar. */
  label: string;
  /** Tinggi area grafik batang/garis (px). Bawaan 220. */
  tinggi?: number;
  /** Teks di tengah donat, mis. total. */
  tengah?: { nilai: string; label: string };
  /** Nama periode di tooltip tiga baris saat ada pembanding. Bawaan "Periode ini" / "Periode lalu". */
  namaPeriode?: { ini: string; lalu: string };
  className?: string;
}

const warnaDonat = ['stroke-hutan-900', 'stroke-daun-600', 'stroke-limau-400', 'stroke-kuning-500', 'stroke-tanah-500', 'stroke-langit-700'] as const;
const latarDonat = ['bg-hutan-900', 'bg-daun-600', 'bg-limau-400', 'bg-kuning-500', 'bg-tanah-500', 'bg-langit-700'] as const;

const batasBulat = (maks: number) => {
  if (maks <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(maks)));
  for (const k of [1, 2, 5, 10]) if (maks <= k * p) return k * p;
  return 10 * p;
};

function ChipSaring({ label, onHapus }: { label: string; onHapus: () => void }) {
  return (
    <button
      type="button"
      onClick={onHapus}
      aria-label={`Hapus saringan ${label}`}
      className="relative inline-flex h-8 w-fit items-center gap-1 rounded-r1-12 bg-krem-50 before:absolute before:inset-x-0 before:-inset-y-1.5 before:content-[''] pl-3 pr-2 text-xs font-semibold text-hutan-900 hover:bg-krem-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
    >
      Disaring: {label}
      <X className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

/** Lebar minimum satu batang beserta area ketuknya (px); grafik yang tidak muat bergulir mendatar. */
const LEBAR_KETUK = 24;

function Tooltip({ label, nilai, gaya, baris, rata = 'tengah' }: { label: string; nilai: string; gaya?: React.CSSProperties; baris?: string[]; /** Sisi yang ditempel ke posisi, supaya tooltip di tepi tidak terpotong. */ rata?: 'kiri' | 'tengah' | 'kanan' }) {
  return (
    <div role="tooltip" style={gaya} className={cn('pointer-events-none absolute z-10 whitespace-nowrap rounded-r1-12 bg-hutan-900 px-3 py-2 text-xs text-white shadow-r1-dialog', rata === 'tengah' && '-translate-x-1/2', rata === 'kanan' && '-translate-x-full')}>
      {baris ? (
        baris.map((b, i) => (
          <span key={i} className={cn('block', i === 0 ? 'text-sm font-bold' : 'text-hutan-100')}>
            {b}
          </span>
        ))
      ) : (
        <>
          <span className="block text-hutan-100">{label}</span>
          <span className="block text-sm font-bold">{nilai}</span>
        </>
      )}
    </div>
  );
}

/** Titik garis putus pembanding dalam koordinat 0..100; titik tanpa pembanding memutus garis. Segmen satu titik tidak digambar. */
function segmenPembanding(data: TitikGrafik[], batas: number): string[] {
  const hasil: string[] = [];
  let sekarang: string[] = [];
  const tutup = () => {
    if (sekarang.length > 1) hasil.push(sekarang.join(' '));
    sekarang = [];
  };
  data.forEach((d, i) => {
    if (d.pembanding === undefined || d.pembanding === null) {
      tutup();
      return;
    }
    sekarang.push(`${(((i + 0.5) / data.length) * 100).toFixed(2)},${(100 - (d.pembanding / batas) * 100).toFixed(2)}`);
  });
  tutup();
  return hasil;
}

/** Tooltip tiga baris pembanding: nilai periode ini, nilai periode lalu, dan selisih persen. */
function barisPembanding(d: TitikGrafik, fmt: (n: number) => string, nama: { ini: string; lalu: string }): string[] | undefined {
  if (d.pembanding === undefined || d.pembanding === null) return undefined;
  const selisih = d.pembanding === 0 ? null : ((d.nilai - d.pembanding) / Math.abs(d.pembanding)) * 100;
  const teksSelisih =
    selisih === null ? (d.nilai === 0 ? 'Sama dengan periode lalu' : 'Baru: periode lalu 0') : `${selisih >= 0 ? '▲' : '▼'} ${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(Math.abs(selisih))}% dari periode lalu`;
  return [`${nama.ini}: ${fmt(d.nilai)} (${d.label})`, `${nama.lalu}: ${fmt(d.pembanding)}${d.labelPembanding ? ` (${d.labelPembanding})` : ''}`, teksSelisih];
}

export function GrafikKlik({ jenis, data, terpilih = null, onPilih, formatNilai = (n) => formatNumber(n), label, tinggi = 220, tengah, namaPeriode = { ini: 'Periode ini', lalu: 'Periode lalu' }, className }: GrafikKlikProps) {
  const [sorot, setSorot] = React.useState<string | null>(null);
  const wadahBatang = React.useRef<HTMLDivElement>(null);
  // Grafik batang yang tidak muat dibuka di titik terbaru (kanan).
  React.useEffect(() => {
    const el = wadahBatang.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [jenis, data.length]);
  const bisaPilih = Boolean(onPilih);
  const pilih = (k: string) => onPilih?.(terpilih === k ? null : k);
  const dipilih = data.find((d) => d.kunci === terpilih) ?? null;
  const tampil = data.find((d) => d.kunci === sorot) ?? null;
  const maks = Math.max(0, ...data.map((d) => d.nilai), ...data.map((d) => d.pembanding ?? 0));
  const batas = batasBulat(maks);
  const garis = [0, 1, 2, 3].map((i) => (batas / 3) * i);
  const ringkas = `${label}. ${data.map((d) => `${d.label} ${formatNilai(d.nilai)}`).join(', ')}.`;

  // Label sumbu Y tepat di tengah garis bantunya (translate +50% karena diposisikan dari bawah).
  // Grafik garis memakai bantalan atas/bawah, grafik batang tidak.
  const PAD_GARIS = 12;
  const bawahSumbu = (v: number) => (jenis === 'garis' ? PAD_GARIS + (v / batas) * (tinggi - 2 * PAD_GARIS) : (v / batas) * tinggi);
  const sumbuY = (
    <div className="relative w-12 shrink-0 text-right text-xs font-medium text-tinta-500" style={{ height: tinggi }} aria-hidden="true">
      {garis.map((v) => (
        <span key={v} className="absolute right-0 translate-y-1/2" style={{ bottom: bawahSumbu(v) }}>
          {formatNumber(Math.round(v))}
        </span>
      ))}
    </div>
  );

  let isi: React.ReactNode;
  if (jenis === 'batang') {
    const kerapatan = data.length > 14 ? Math.ceil(data.length / 8) : 1;
    const barisTampil = tampil ? barisPembanding(tampil, formatNilai, namaPeriode) : undefined;
    const pusat = tampil ? (data.indexOf(tampil) + 0.5) / data.length : 0;
    const rata = pusat < 0.25 ? 'kiri' : pusat > 0.75 ? 'kanan' : 'tengah';
    isi = (
      <div className="flex gap-2">
        <div className="pt-2">{sumbuY}</div>
        <div ref={wadahBatang} className="min-w-0 flex-1 overflow-x-auto pt-2">
          <div className="relative" style={{ height: tinggi, minWidth: data.length * LEBAR_KETUK }}>
            {garis.map((v) => (
              <div key={v} aria-hidden="true" className="absolute inset-x-0 border-t border-grafik-garis-sumbu" style={{ bottom: (v / batas) * tinggi }} />
            ))}
            <ul className="absolute inset-0 flex items-end justify-between">
              {data.map((d) => {
                const aktif = d.kunci === terpilih;
                return (
                  <li key={d.kunci} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end">
                    <button
                      type="button"
                      role="button"
                      aria-label={`${d.label}: ${formatNilai(d.nilai)}`}
                      aria-pressed={bisaPilih ? aktif : undefined}
                      onClick={bisaPilih ? () => pilih(d.kunci) : undefined}
                      onMouseEnter={() => setSorot(d.kunci)}
                      onMouseLeave={() => setSorot((s) => (s === d.kunci ? null : s))}
                      onFocus={(e) => {
                        setSorot(d.kunci);
                        // Batang yang terlihat sebagian tidak digulir peramban saat difokus.
                        e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' });
                      }}
                      onBlur={() => setSorot((s) => (s === d.kunci ? null : s))}
                      className={cn('group flex h-full w-full items-end justify-center rounded-t-[8px] px-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-hutan-700', !bisaPilih && 'cursor-default')}
                    >
                      <span
                        className={cn('block w-full max-w-8 rounded-t-[8px]', aktif ? 'bg-hutan-900' : terpilih ? 'bg-grafik-batang-terang' : 'bg-grafik-batang-gelap', sorot === d.kunci && !aktif && 'bg-hutan-700')}
                        style={{ height: Math.max(d.nilai > 0 ? 2 : 0, (d.nilai / batas) * tinggi) }}
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
            {data.some((d) => d.pembanding !== undefined && d.pembanding !== null) ? (
              <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
                {segmenPembanding(data, batas).map((poli, i) => (
                  <polyline key={i} points={poli} fill="none" className="stroke-tinta-500" strokeWidth={2} strokeDasharray="5 4" vectorEffect="non-scaling-stroke" />
                ))}
              </svg>
            ) : null}
            {tampil ? (
              <Tooltip
                baris={barisTampil}
                rata={rata}
                label={tampil.label}
                nilai={formatNilai(tampil.nilai)}
                gaya={{ left: `${pusat * 100}%`, bottom: Math.min(tinggi - (barisTampil ? 64 : 48), (tampil.nilai / batas) * tinggi + 8) }}
              />
            ) : null}
          </div>
          <div aria-hidden="true" className="mt-1 flex justify-between text-xs font-medium text-tinta-500" style={{ minWidth: data.length * LEBAR_KETUK }}>
            {data.map((d, i) => (
              <span key={d.kunci} className="flex min-w-0 flex-1 justify-center">
                {i % kerapatan === 0 || i === data.length - 1 ? (d.singkat ?? d.label) : ''}
              </span>
            ))}
          </div>
        </div>
      </div>
    );
  } else if (jenis === 'garis') {
    const W = 600;
    const H = tinggi;
    const pad = PAD_GARIS;
    const x = (i: number) => (data.length > 1 ? pad + (i / (data.length - 1)) * (W - 2 * pad) : W / 2);
    const y = (v: number) => H - pad - (v / batas) * (H - 2 * pad);
    const jalur = data.map((d, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(d.nilai).toFixed(1)}`).join(' ');
    const kerapatan = data.length > 14 ? Math.ceil(data.length / 8) : 1;
    isi = (
      <div className="flex gap-2">
        {sumbuY}
        <div className="relative min-w-0 flex-1">
          <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} preserveAspectRatio="none" className="overflow-visible">
            {garis.map((v) => (
              <line key={v} x1={0} x2={W} y1={y(v)} y2={y(v)} className="stroke-grafik-garis-sumbu" strokeWidth={1} vectorEffect="non-scaling-stroke" />
            ))}
            <path d={jalur} fill="none" className="stroke-hutan-700" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </svg>
          {/* Titik sebagai tombol HTML agar tidak ikut melar oleh preserveAspectRatio="none". */}
          <ul className="absolute inset-0">
            {data.map((d, i) => {
              const aktif = d.kunci === terpilih;
              return (
                <li key={d.kunci} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${(x(i) / W) * 100}%`, top: y(d.nilai) }}>
                  <button
                    type="button"
                    role="button"
                    aria-label={`${d.label}: ${formatNilai(d.nilai)}`}
                    aria-pressed={bisaPilih ? aktif : undefined}
                    onClick={bisaPilih ? () => pilih(d.kunci) : undefined}
                    onMouseEnter={() => setSorot(d.kunci)}
                    onMouseLeave={() => setSorot((s) => (s === d.kunci ? null : s))}
                    onFocus={() => setSorot(d.kunci)}
                    onBlur={() => setSorot((s) => (s === d.kunci ? null : s))}
                    className={cn('flex h-6 w-6 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700', !bisaPilih && 'cursor-default')}
                  >
                    <span className={cn('block rounded-full border-2 border-kartu', aktif ? 'h-4 w-4 bg-hutan-900' : sorot === d.kunci ? 'h-3 w-3 bg-hutan-900' : 'h-2.5 w-2.5 bg-hutan-700')} />
                  </button>
                </li>
              );
            })}
          </ul>
          {tampil ? <Tooltip label={tampil.label} nilai={formatNilai(tampil.nilai)} gaya={{ left: `${(x(data.indexOf(tampil)) / W) * 100}%`, top: Math.max(0, y(tampil.nilai) - 56) }} /> : null}
          <div aria-hidden="true" className="mt-1 flex justify-between gap-1 text-xs font-medium text-tinta-500">
            {data.map((d, i) => (
              <span key={d.kunci} className="flex min-w-0 flex-1 justify-center">
                {i % kerapatan === 0 || i === data.length - 1 ? (d.singkat ?? d.label) : ''}
              </span>
            ))}
          </div>
        </div>
      </div>
    );
  } else {
    const R = 66;
    const KELILING = 2 * Math.PI * R;
    const total = data.reduce((n, d) => n + d.nilai, 0);
    let mulai = 0;
    isi = (
      <div className="flex flex-wrap items-center gap-6">
        <div className="relative h-[168px] w-[168px] shrink-0">
          <svg viewBox="0 0 168 168" width="168" height="168" role="group" aria-label={`Irisan ${label}`}>
            <g transform="rotate(-90 84 84)" fill="none" strokeWidth={26}>
              {data.map((d, i) => {
                const bagian = total > 0 ? (d.nilai / total) * KELILING : 0;
                const awal = mulai;
                mulai += bagian;
                if (d.nilai <= 0) return null;
                const aktif = d.kunci === terpilih;
                const redup = terpilih !== null && !aktif;
                return (
                  <circle
                    key={d.kunci}
                    cx={84}
                    cy={84}
                    r={R}
                    className={cn(warnaDonat[i % warnaDonat.length], redup && 'opacity-30', bisaPilih && 'cursor-pointer')}
                    strokeWidth={aktif || sorot === d.kunci ? 32 : 26}
                    strokeDasharray={`${Math.max(0, bagian - 2)} ${KELILING - Math.max(0, bagian - 2)}`}
                    strokeDashoffset={-awal}
                    // Irisan bisa diklik dan difokus papan ketik (Enter/Spasi), setara dengan baris legenda.
                    role={bisaPilih ? 'button' : 'img'}
                    aria-label={`${d.label}: ${formatNilai(d.nilai)}`}
                    aria-pressed={bisaPilih ? aktif : undefined}
                    tabIndex={bisaPilih ? 0 : undefined}
                    onClick={bisaPilih ? () => pilih(d.kunci) : undefined}
                    onKeyDown={
                      bisaPilih
                        ? (e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              pilih(d.kunci);
                            }
                          }
                        : undefined
                    }
                    onMouseEnter={() => setSorot(d.kunci)}
                    onMouseLeave={() => setSorot((s) => (s === d.kunci ? null : s))}
                    onFocus={() => setSorot(d.kunci)}
                    onBlur={() => setSorot((s) => (s === d.kunci ? null : s))}
                  />
                );
              })}
            </g>
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center" aria-hidden="true">
            {tampil ? (
              <>
                <span className="text-[22px] font-bold leading-[27px] text-hutan-900">{formatNilai(tampil.nilai)}</span>
                <span className="max-w-[100px] truncate text-xs text-tinta-700">{tampil.label}</span>
              </>
            ) : tengah ? (
              <>
                <span className="text-[26px] font-bold leading-[31px] text-hutan-900">{tengah.nilai}</span>
                <span className="text-xs text-tinta-700">{tengah.label}</span>
              </>
            ) : null}
          </div>
        </div>
        {/* Legenda = tombol: jalur papan ketik untuk memilih irisan. */}
        <ul className="flex min-w-[200px] flex-1 flex-col">
          {data.map((d, i) => {
            const aktif = d.kunci === terpilih;
            return (
              <li key={d.kunci}>
                <button
                  type="button"
                  aria-label={`${d.label}: ${formatNilai(d.nilai)}`}
                  aria-pressed={bisaPilih ? aktif : undefined}
                  onClick={bisaPilih ? () => pilih(d.kunci) : undefined}
                  onMouseEnter={() => setSorot(d.kunci)}
                  onMouseLeave={() => setSorot((s) => (s === d.kunci ? null : s))}
                  onFocus={() => setSorot(d.kunci)}
                  onBlur={() => setSorot((s) => (s === d.kunci ? null : s))}
                  className={cn(
                    'flex min-h-11 w-full items-center gap-3 rounded-r1-12 px-2 py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
                    aktif && 'bg-limau-100',
                    !aktif && bisaPilih && 'hover:bg-krem-50',
                    !bisaPilih && 'cursor-default'
                  )}
                >
                  <span className={cn('h-[10px] w-[10px] shrink-0 rounded-[3px]', latarDonat[i % latarDonat.length])} aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-tinta-900">{d.label}</span>
                  <span className="text-sm font-bold text-tinta-900">{formatNilai(d.nilai)}</span>
                  <span className="w-12 text-right text-xs text-tinta-700">{total > 0 ? `${Math.round((d.nilai / total) * 1000) / 10}%` : '0%'}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  return (
    <figure className={cn('flex flex-col gap-2', className)}>
      <figcaption className="sr-only">{ringkas}</figcaption>
      {dipilih ? <ChipSaring label={dipilih.label} onHapus={() => onPilih?.(null)} /> : null}
      {isi}
    </figure>
  );
}
