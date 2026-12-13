import * as React from 'react';
import { cn } from '@/lib/utils';

/** Panel detail (node 248963): lebar 312, kartu radius 20, padding 20, gap 12. */
export function PanelDetail({
  lencana,
  judul,
  keterangan,
  rincian,
  catatanAtas,
  aksi,
  catatanAksi,
  aksiBerisiko,
  zonaBerisiko,
  sembunyikanJudul,
  className
}: {
  /** Lencana status di atas judul (mis. status dan umur). */
  lencana?: React.ReactNode;
  judul: string;
  keterangan?: string;
  /** Pasangan label dan nilai (label 12 tinta/700, nilai 14/600). */
  rincian: { label: string; nilai: React.ReactNode }[];
  /** Kotak keterangan di antara rincian dan tombol (mis. jejak ringkas). */
  catatanAtas?: React.ReactNode;
  /** Tombol aksi biasa (tinggi 44, lebar penuh). */
  aksi?: React.ReactNode;
  /** Teks kecil di bawah tombol aksi. */
  catatanAksi?: React.ReactNode;
  /** Tombol berisiko tanpa kotak (Tolak, Hapus): dipisah garis, lebar penuh. */
  aksiBerisiko?: React.ReactNode;
  zonaBerisiko?: { judul: string; keterangan?: string; aksi: React.ReactNode };
  /** Judul, keterangan, dan garis pemisahnya tidak digambar (judul sudah ada di header PanelSamping). Nama aksesibel tetap `Rincian <judul>`. */
  sembunyikanJudul?: boolean;
  className?: string;
}) {
  return (
    <section aria-label={`Rincian ${judul}`} className={cn('flex w-[312px] flex-col gap-3 rounded-r1-20 bg-kartu p-5', className)}>
      {lencana ? <div className="flex">{lencana}</div> : null}
      {sembunyikanJudul ? null : (
        <>
          <div className="flex flex-col gap-0.5">
            <h2 className="text-lg font-bold leading-[22px] text-hutan-900">{judul}</h2>
            {keterangan ? <p className="text-xs text-tinta-700">{keterangan}</p> : null}
          </div>
          <div className="h-px bg-krem-200" aria-hidden="true" />
        </>
      )}
      <dl className="flex flex-col gap-3">
        {rincian.map((r) => (
          <div key={r.label} className="flex flex-col gap-0.5">
            <dt className="text-xs text-tinta-700">{r.label}</dt>
            <dd className="text-sm font-semibold text-tinta-900">{r.nilai}</dd>
          </div>
        ))}
      </dl>
      {catatanAtas}
      {aksi ? <div className="flex flex-col gap-3 [&_button]:w-full">{aksi}</div> : null}
      {catatanAksi ? <p className="text-xs text-tinta-700">{catatanAksi}</p> : null}
      {aksiBerisiko ? (
        <>
          <div className="h-px bg-krem-200" aria-hidden="true" />
          <div className="flex flex-col gap-3 [&_button]:w-full">{aksiBerisiko}</div>
        </>
      ) : null}
      {zonaBerisiko ? (
        <div className="flex flex-col gap-2 rounded-r1-12 border border-bahaya-600 p-3 [&_button]:w-full">
          <p className="text-sm font-bold text-bahaya-600">{zonaBerisiko.judul}</p>
          {zonaBerisiko.keterangan ? <p className="text-xs text-tinta-900">{zonaBerisiko.keterangan}</p> : null}
          {zonaBerisiko.aksi}
        </div>
      ) : null}
    </section>
  );
}
