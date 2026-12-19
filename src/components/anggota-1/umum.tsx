'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { ChevronLeft } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Tombol1 } from '@/components/pwa-1/elemen';
import { useActiveMembership } from '@/hooks/use-active-membership';

/** Peran aktif ANGGOTA (peran lain memakai layar 1.0 stafnya sendiri, atau layar Anggota 1.0 yang sama dalam mode lihat saja). */
export function useAnggota1(): boolean {
  const { membership } = useActiveMembership();
  return membership?.role === 'ANGGOTA';
}

/**
 * Peran aktif PETUGAS membuka layar Anggota 1.0 dari menu Lainnya dalam mode "lihat saja" (keputusan pemilik 9 Des 2026: Petugas juga Anggota,
 * menu Lainnya memuat Feed/Event/Pasar/Hadiah "lihat saja"). Layar yang memakai ini menyembunyikan aksi yang mengubah data (buat post, keranjang, tukar poin).
 */
export function useLihatSaja1(): boolean {
  const { membership } = useActiveMembership();
  return membership?.role === 'PETUGAS';
}

/** AppBar / Detail (node 20414): tinggi 76, padding 16/20/12/12, jarak 12, tombol kembali 44 (lingkaran putih bergaris krem/200), judul 20/700. */
export function AppBarDetail1({ judul, onKembali, aksi, tanpaKembali }: { judul: string; onKembali?: () => void; aksi?: React.ReactNode; /** Layar hasil (Pengurus 1.0 88364): tombol kembali disembunyikan. */ tanpaKembali?: boolean }) {
  const router = useRouter();
  return (
    <header className={`flex h-[76px] items-center gap-3 bg-krem-50 pb-3 pr-5 pt-4 ${tanpaKembali ? 'pl-5' : 'pl-3'}`}>
      {tanpaKembali ? null : <button
        type="button"
        aria-label="Kembali"
        onClick={onKembali ?? (() => router.back())}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-krem-200 bg-kartu text-tinta-900 hover:bg-krem-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
      >
        <ChevronLeft className="h-6 w-6" aria-hidden="true" />
      </button>}
      <h1 className="min-w-0 flex-1 truncate text-xl font-bold leading-6 text-tinta-900">{judul}</h1>
      {aksi}
    </header>
  );
}

/** Kartu putih radius 24 bergaris pasir/200 (kartu Kontak, node 23554). */
export function Kartu1({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-r1-24 border border-pasir-200 bg-kartu p-5', className)} {...props} />;
}

/** Kolom isian (node 23558): tinggi 48, radius 16, krem/50 bergaris pasir/200, huruf 15. */
export const kelasIsian1 =
  'h-12 w-full rounded-r1-16 border border-pasir-200 bg-krem-50 px-4 text-[15px] text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 disabled:text-tinta-500';

export const kelasLabel1 = 'text-[13px] font-bold text-tinta-900';

/** Saklar (node 23564): 52x28, kenop 22; target sentuh 44 lewat tinggi tombol. */
export function Saklar1({ nyala, onUbah, nonaktif, ...aria }: { nyala: boolean; onUbah: (v: boolean) => void; nonaktif?: boolean } & React.AriaAttributes) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={nyala}
      disabled={nonaktif}
      onClick={() => onUbah(!nyala)}
      className="flex h-11 w-[60px] shrink-0 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 disabled:cursor-not-allowed"
      {...aria}
    >
      <span className={cn('relative h-7 w-[52px] rounded-full transition-colors', nyala ? 'bg-daun-600' : 'bg-pasir-200', nonaktif && 'opacity-60')}>
        <span className={cn('absolute top-[3px] h-[22px] w-[22px] rounded-full bg-kartu shadow-r1-kartu transition-all', nyala ? 'left-[27px]' : 'left-[3px]')} />
      </span>
    </button>
  );
}

export const kelasDialog =
  'fixed left-1/2 top-1/2 z-[60] flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[342px] -translate-x-1/2 -translate-y-1/2 flex-col gap-3 overflow-y-auto rounded-r1-28 bg-kartu p-6 font-r1 text-tinta-900 shadow-r1-dialog focus-visible:outline-none';

/** Dialog / Konfirmasi / Tiga tombol (node 75065): judul 18/700, isi 13, tombol utama, Outline Bahaya, Batal. */
export function DialogTigaTombol1({
  buka,
  onTutup,
  judul,
  isi,
  utama,
  bahaya,
  sibuk
}: {
  buka: boolean;
  onTutup: () => void;
  judul: string;
  isi: string;
  utama: { label: string; onKlik: () => void };
  bahaya: { label: string; onKlik: () => void };
  sibuk?: boolean;
}) {
  return (
    <DialogPrimitive.Root open={buka} onOpenChange={(o) => (!o ? onTutup() : undefined)}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-lapisan" />
        <DialogPrimitive.Content className={cn(kelasDialog, 'max-w-[318px] items-center p-[22px] text-center shadow-r1-sheet')}>
          <DialogPrimitive.Title className="text-lg font-bold leading-[22px]">{judul}</DialogPrimitive.Title>
          <DialogPrimitive.Description className="text-[13px] leading-4 text-tinta-700">{isi}</DialogPrimitive.Description>
          <Tombol1 disabled={sibuk} onClick={utama.onKlik} className="mt-1 h-12">
            {utama.label}
          </Tombol1>
          <Tombol1 varian="bahaya" disabled={sibuk} onClick={bahaya.onKlik} className="border-[1.5px] border-bahaya-300">
            {bahaya.label}
          </Tombol1>
          <Tombol1 varian="garis" onClick={onTutup} className="border-[1.5px] border-hutan-700">
            Batal
          </Tombol1>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** Tanggal pendek id-ID untuk daftar (mis. 18 Nov 2026). */
export function tanggalPendek1(iso: string): string {
  return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function rupiah1(n: number): string {
  return `Rp ${Math.round(n).toLocaleString('id-ID')}`;
}

/** Dialog / Konfirmasi / Bahaya (node 73126): judul 18/700 dan isi 13 rata tengah, tombol utama merah (bahaya/600) dan Batal outline hutan/700. */
export function DialogBahaya1({
  buka,
  onTutup,
  judul,
  isi,
  labelYa,
  labelBatal = 'Batal',
  onYa,
  sibuk
}: {
  buka: boolean;
  onTutup: () => void;
  judul: string;
  isi: string;
  labelYa: string;
  labelBatal?: string;
  onYa: () => void;
  sibuk?: boolean;
}) {
  return (
    <DialogPrimitive.Root open={buka} onOpenChange={(o) => (!o ? onTutup() : undefined)}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-lapisan" />
        <DialogPrimitive.Content className={cn(kelasDialog, 'max-w-[318px] items-center p-[22px] text-center shadow-r1-sheet')}>
          <DialogPrimitive.Title className="text-lg font-bold leading-[22px]">{judul}</DialogPrimitive.Title>
          <DialogPrimitive.Description className="text-[13px] leading-4 text-tinta-700">{isi}</DialogPrimitive.Description>
          <Tombol1 disabled={sibuk} onClick={onYa} className="mt-1 h-12 bg-bahaya-600 hover:bg-bahaya-600/90">
            {labelYa}
          </Tombol1>
          <Tombol1 varian="garis" onClick={onTutup} className="border-[1.5px] border-hutan-700">
            {labelBatal}
          </Tombol1>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** Teks stok hadiah: "Sisa X dari Y" bila stok awal diketahui (BE 7719615: initialStock), selain itu "Sisa X". Null = tanpa batas. */
export function teksStok1(stock: number | null, initialStock?: number | null): string {
  if (stock === null) return 'Tanpa batas';
  if (stock <= 0) return 'Stok habis';
  const f = (n: number) => n.toLocaleString('id-ID');
  return initialStock != null && initialStock >= stock ? `Sisa ${f(stock)} dari ${f(initialStock)}` : `Sisa ${f(stock)}`;
}

/** Lebar bar stok (0-100): stok / stok awal; tanpa stok awal yang sah bar penuh. */
export function persenStok1(stock: number, initialStock?: number | null): number {
  if (initialStock == null || initialStock <= 0) return 100;
  return Math.max(0, Math.min(100, Math.round((stock / initialStock) * 100)));
}

/** Bar stok hadiah (daun/600 di atas krem/200), tinggi 8, proporsional sisa terhadap stok awal. */
export function BarStok1({ stock, initialStock, className }: { stock: number; initialStock?: number | null; className?: string }) {
  return (
    <div aria-hidden="true" className={cn('h-2 overflow-hidden rounded-full bg-krem-200', className)}>
      <div className="h-full rounded-full bg-daun-600" style={{ width: `${persenStok1(stock, initialStock)}%` }} />
    </div>
  );
}
