import * as React from 'react';
import { CircleAlert, Inbox } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Tombol } from './tombol';

function KartuKeadaan({ ikon, lingkar, judul, keterangan, aksi, role, className }: {
  ikon: React.ReactNode;
  lingkar: string;
  judul: string;
  keterangan: string;
  aksi?: React.ReactNode;
  role?: 'alert' | 'status';
  className?: string;
}) {
  return (
    <div role={role} className={cn('flex flex-col items-center gap-3 rounded-r1-20 bg-kartu p-12 text-center', className)}>
      <span className={cn('flex h-[72px] w-[72px] items-center justify-center rounded-r1-36', lingkar)} aria-hidden="true">
        {ikon}
      </span>
      <h2 className="text-xl font-bold leading-6 text-hutan-900">{judul}</h2>
      <p className="max-w-[600px] text-sm text-tinta-700">{keterangan}</p>
      {aksi}
    </div>
  );
}

/** Keadaan / Kosong (node 249085): kartu radius 20, padding 48, gap 12, lingkar ikon 72 daun/100. */
export function KeadaanKosong({ judul, keterangan, aksi, className }: { judul: string; keterangan: string; aksi?: { label: string; onKlik: () => void }; className?: string }) {
  return (
    <KartuKeadaan
      className={className}
      lingkar="bg-daun-100"
      ikon={<Inbox className="h-8 w-8 text-hutan-900" strokeWidth={2} />}
      judul={judul}
      keterangan={keterangan}
      aksi={aksi ? <Tombol onClick={aksi.onKlik}>{aksi.label}</Tombol> : undefined}
    />
  );
}

/** Keadaan / Gagal (node 249092): lingkar bahaya/100, tombol "Coba lagi". `keterangan` dari pesan galat server. */
export function KeadaanGagal({ judul = 'Data gagal dimuat', keterangan, onCobaLagi, labelCobaLagi = 'Coba lagi', className }: {
  judul?: string;
  keterangan: string;
  onCobaLagi: () => void;
  labelCobaLagi?: string;
  className?: string;
}) {
  return (
    <KartuKeadaan
      role="alert"
      className={className}
      lingkar="bg-bahaya-100"
      ikon={<CircleAlert className="h-6 w-6 text-bahaya-600" strokeWidth={2} />}
      judul={judul}
      keterangan={keterangan}
      aksi={<Tombol onClick={onCobaLagi}>{labelCobaLagi}</Tombol>}
    />
  );
}

const batang = 'rounded-[8px] bg-krem-200';
const denyut = 'motion-safe:animate-pulse';

/** Keadaan / Memuat ringkasan (node 249102): kerangka kartu 240x118, padding 20, gap 12; jarak antar kartu 24. */
export function MemuatRingkasan({ jumlah = 4, label = 'Memuat ringkasan', className }: { jumlah?: number; label?: string; className?: string }) {
  return (
    <div aria-busy="true" role="status" className={cn('flex flex-wrap items-center gap-6', className)}>
      <span className="sr-only">{label}</span>
      {Array.from({ length: jumlah }, (_, i) => (
        <div key={i} aria-hidden="true" className={cn('flex h-[118px] w-60 flex-col gap-3 rounded-r1-20 bg-kartu p-5', denyut)}>
          <div className={cn(batang, 'h-[14px] w-[120px]')} />
          <div className={cn(batang, 'h-7 w-20')} />
          <div className={cn(batang, 'h-3 w-[200px] max-w-full')} />
        </div>
      ))}
    </div>
  );
}

/** Keadaan / Memuat tabel (node 249119): kartu radius 20, padding 20, gap 16; kepala 40, baris 44 gap 24. */
export function MemuatTabel({ baris = 6, label = 'Memuat tabel', className }: { baris?: number; label?: string; className?: string }) {
  return (
    <div aria-busy="true" role="status" className={cn('flex flex-col gap-4 rounded-r1-20 bg-kartu p-5', className)}>
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className={cn('flex flex-col gap-4', denyut)}>
        <div className="h-10 w-full rounded-[10px] bg-krem-200" />
        {Array.from({ length: baris }, (_, i) => (
          <div key={i} className="flex h-11 items-center gap-6">
            <div className={cn(batang, 'h-[14px] w-[220px] shrink-0')} />
            <div className={cn(batang, 'h-[14px] min-w-0 flex-1')} />
            <div className="h-6 w-24 shrink-0 rounded-r1-12 bg-krem-200" />
          </div>
        ))}
      </div>
    </div>
  );
}
