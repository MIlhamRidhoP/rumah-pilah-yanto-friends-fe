import * as React from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { Tombol } from '@/components/admin-1';

/** Kartu putih Dasbor (node 149311, 149553): radius 20, padding 20, gap 16. */
export function KartuPutih({ className, ...props }: React.HTMLAttributes<HTMLElement> & { 'aria-labelledby'?: string }) {
  return <section className={cn('flex flex-col gap-4 rounded-r1-20 bg-kartu p-5', className)} {...props} />;
}

/** Kepala kartu (node 149554): judul 18/700 hutan/900, keterangan 13 tinta/500, aksi di kanan. */
export function KepalaKartu({ id, judul, keterangan, tengah, aksi }: { id: string; judul: string; keterangan?: string; tengah?: React.ReactNode; aksi?: React.ReactNode }) {
  return (
    <div className="flex min-h-[44px] flex-wrap items-center gap-3">
      <div className="flex min-w-0 flex-col gap-[2px]">
        <h2 id={id} className="text-lg font-bold leading-[22px] text-hutan-900">
          {judul}
        </h2>
        {keterangan ? <p className="text-[13px] leading-4 text-tinta-500">{keterangan}</p> : null}
      </div>
      {tengah}
      <div className="flex-1" />
      {aksi}
    </div>
  );
}

/** Tautan teks di kepala kartu (node 149559): tinggi 44, radius 12, hutan/700 600. */
export function TautanKartu({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex h-11 items-center rounded-r1-12 px-3 text-sm font-semibold text-hutan-700 hover:bg-krem-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
    >
      {children}
    </Link>
  );
}

/** Keadaan Gagal di dalam kartu: pesan galat server dan tombol Coba lagi (frame Gagal 195717). */
export function GalatKartu({ pesan, onCobaLagi }: { pesan: string; onCobaLagi: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-r1-16 bg-bahaya-50 p-4">
      <p className="min-w-0 flex-1 text-sm text-bahaya-600">{pesan}</p>
      <Tombol varian="sekunder" onClick={onCobaLagi}>
        Coba lagi
      </Tombol>
    </div>
  );
}

/** Kerangka Memuat (frame 193688): denyut dimatikan bila pengguna memilih gerak minimal. */
export function Kerangka({ label, className, children }: { label: string; className?: string; children?: React.ReactNode }) {
  return (
    <div role="status" aria-busy="true" className={className}>
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="motion-safe:animate-pulse">
        {children}
      </div>
    </div>
  );
}

export const Batang = ({ className }: { className?: string }) => <div className={cn('rounded-[8px] bg-krem-200', className)} />;

/** Teks kosong dalam kartu (frame Kosong 194721): tanpa angka atau tren karangan. */
export function KosongKartu({ children }: { children: React.ReactNode }) {
  return <p className="rounded-r1-16 bg-krem-50 p-4 text-sm text-tinta-700">{children}</p>;
}
