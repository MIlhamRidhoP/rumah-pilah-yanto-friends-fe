'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import { Bell, ChevronRight } from 'lucide-react';
import { useApi } from '@/hooks/use-api';
import { cn, initialsOf } from '@/lib/utils';
import { sapaanWib } from '@/lib/format';

/*
 * Bagian bersama layar staf 1.0 (Petugas 1.0 halaman 32388, Pengurus 1.0 halaman 76994). Hanya dipakai peran PETUGAS dan PENGURUS;
 * layar Anggota memakai src/components/anggota-1 dan tidak disentuh.
 */

export function sapaanStaf1(): string {
  // Jam WIB, bukan jam lokal proses: server Next bisa UTC sehingga sapaan server dan klien berbeda (galat hydration).
  return sapaanWib();
}

/** Tanggal lokal YYYY-MM-DD (sama dengan kunci sesi timbang di /weigh-sessions). */
export function tanggalLokal1(d: Date = new Date()): string {
  const bln = String(d.getMonth() + 1).padStart(2, '0');
  const tgl = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${bln}-${tgl}`;
}

/** Lonceng notifikasi 44 px (Home Petugas node 44671, Pengurus node 77019); kunci query sama dengan lonceng Anggota. */
export function LoncengStaf1() {
  const api = useApi();
  const { status } = useSession();
  const { data } = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: () => api<{ unreadCount: number }>('/notifications', { query: { page: 1, pageSize: 1 } }),
    enabled: status === 'authenticated',
    refetchInterval: 60_000
  });
  const belum = data?.unreadCount ?? 0;
  return (
    <Link
      href="/app/notifikasi"
      aria-label={belum > 0 ? `Notifikasi (${belum} belum dibaca)` : 'Notifikasi'}
      className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-hutan-700 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-limau-400"
    >
      <Bell className="h-5 w-5" aria-hidden="true" />
      {belum > 0 ? (
        <span aria-hidden="true" className="absolute -right-1 -top-1 flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-bahaya-600 px-1 text-[13px] font-bold leading-none text-white">
          {belum > 99 ? '99+' : belum}
        </span>
      ) : null}
    </Link>
  );
}

/** Sapaan di atas hero hijau (node 44667/77013): avatar 44 limau/400 membuka Akun, salam 20/700, peran dan komunitas 14. */
export function SapaanStaf1({ peranLabel, komunitas }: { peranLabel: string; komunitas?: string }) {
  const { data: session } = useSession();
  const nama = session?.user?.name ?? '';
  const foto = session?.user?.avatarUrl;
  return (
    <div className="flex items-center gap-3">
      <Link href="/app/akun" aria-label="Akun saya" className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-limau-400 text-base font-bold text-hutan-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
        {foto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={foto} alt="" className="h-full w-full object-cover" />
        ) : (
          initialsOf(nama)
        )}
      </Link>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xl font-bold leading-6 text-white">
          {sapaanStaf1()}, {nama}
        </p>
        <p className="truncate text-sm text-hutan-100">
          {peranLabel}
          {komunitas ? ` · ${komunitas}` : ''}
        </p>
      </div>
      <LoncengStaf1 />
    </div>
  );
}

/** Kartu angka di hero (node 47841/77028): krem/50 alfa 8% bergaris krem/50 alfa 20%, radius 16, padding 14, angka 32/700. */
/** `ikon` (frame Petugas 47841/47852): lingkar 36 limau/20 berikon 24, label 13/700, kartu krem/8 bergaris krem/20, angka dan satuan krem/50. */
export function AngkaHero1({ label, angka, satuan, sub, ikon }: { label: string; angka: string; satuan?: string; sub?: string; ikon?: React.ReactNode }) {
  return (
    <div className={cn('flex min-w-0 flex-1 flex-col gap-2 rounded-r1-16 border border-krem-50/20 p-[14px] text-white', ikon ? 'bg-krem-50/[0.08]' : 'bg-krem-50/10')}>
      {ikon ? (
        <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-full bg-limau-400/20 text-limau-400">
          {ikon}
        </span>
      ) : null}
      <p className={cn('font-bold uppercase text-hutan-100', ikon ? 'text-[13px] leading-4' : 'text-sm')}>{label}</p>
      <p className={cn('flex items-baseline gap-1', ikon && 'text-krem-50')}>
        <span className="text-[32px] font-bold leading-[39px]">{angka}</span>
        {satuan ? <span className={cn('text-base font-bold', ikon ? 'text-krem-50' : 'text-hutan-100')}>{satuan}</span> : null}
      </p>
      {sub ? <p className="text-sm text-hutan-100">{sub}</p> : null}
    </div>
  );
}

/** Wadah hero hijau hutan/900 (node 44666/76998): radius bawah 28, padding 24/16/36. */
export function HeroStaf1({ children, dekor = false }: { children: React.ReactNode; dekor?: boolean | 'pengurus' }) {
  if (!dekor) return <section className="flex flex-col gap-[14px] rounded-b-r1-28 bg-hutan-900 px-4 pb-9 pt-6">{children}</section>;
  // Frame Petugas Home 44666: hiasan (cahaya, kontur, bukit, semak, ilustrasi lapak) diekspor dari FigCraft; dijangkar kanan-bawah (frame 390x396, svg 550x485 di x -50, y -70).
  return (
    <section className="relative overflow-hidden rounded-b-r1-28 bg-hutan-900">
      {/* Pengurus 1.0 Home 76998/250534: tinggi hero 264 (padding 20/16/20, jarak antar blok 8); Petugas tetap 24/36 dan jarak 14. Hiasan yang sama tanpa ilustrasi lapak (hero-staf-dekor-pengurus.svg = berkas Petugas tanpa grup lapak). */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={dekor === 'pengurus' ? '/images/hero-staf-dekor-pengurus.svg' : '/images/hero-staf-dekor.svg'} alt="" aria-hidden="true" width={550} height={485} className="pointer-events-none absolute -bottom-[19px] -right-[110px] h-[485px] w-[550px] max-w-none select-none" />
      <div className={cn('relative flex flex-col px-4', dekor === 'pengurus' ? 'gap-2 pb-5 pt-5' : 'gap-[14px] pb-9 pt-6')}>{children}</div>
    </section>
  );
}

/** Baris / Antrean (node 80897): ikon bulat daun/100, judul 16/700, sub 14, panah. */
/** `mendesak`: lingkaran ikon kuning (frame 250618, #FBE3A6 dipetakan ke kuning-100) dan sub berwarna kuning-900 (frame #8A5A00; kuning-700 token terlalu terang untuk teks). */
export function BarisAntrean1({ href, ikon, judul, sub, mendesak }: { href: string; ikon: React.ReactNode; judul: string; sub?: string; mendesak?: boolean }) {
  return (
    <Link href={href} className="flex min-h-[64px] items-center gap-3 rounded-r1-16 bg-kartu p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
      <span aria-hidden="true" className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-hutan-900', mendesak ? 'bg-kuning-100' : 'bg-daun-100')}>
        {ikon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-bold leading-5 text-tinta-900">{judul}</span>
        {sub ? <span className={cn('block text-sm', mendesak ? 'font-semibold text-kuning-900' : 'text-tinta-500')}>{sub}</span> : null}
      </span>
      <ChevronRight className="h-6 w-6 shrink-0 text-tinta-500" aria-hidden="true" />
    </Link>
  );
}

/**
 * Ubin / Pintasan (node 80946): kartu putih radius 20 bergaris pasir/200, ikon bulat 44, label 14/700 dan sub 14.
 * Dengan `latar`, memakai Ubin Beranda Petugas (node 44712, 44719, 44727, 44735): tanpa garis, latar berwarna, padding 12, jarak 10,
 * lingkar ikon putih 40 berikon daun/600, hitungan merah 24 di kanan label.
 */
export function UbinPintasan1({ href, ikon, label, sub, lencana, latar }: { href: string; ikon: React.ReactNode; label: string; sub?: string; lencana?: number; latar?: string }) {
  if (latar) {
    return (
      <Link
        href={href}
        className={cn('flex min-h-[72px] min-w-0 flex-1 items-center gap-2.5 rounded-r1-20 p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700', latar)}
      >
        <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-kartu text-daun-600">
          {ikon}
        </span>
        <span className="min-w-0 flex-1 text-sm font-bold leading-[17px] text-tinta-900">{label}</span>
        {lencana ? (
          <span role="status" aria-label={`${lencana} menunggu`} className="flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-bahaya-600 px-1 text-[13px] font-bold leading-none text-white">
            {lencana > 99 ? '99+' : lencana}
          </span>
        ) : null}
      </Link>
    );
  }
  return (
    <Link
      href={href}
      className="relative flex min-h-[72px] min-w-0 flex-1 items-center gap-3 rounded-r1-20 border border-pasir-200 bg-kartu p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
    >
      <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-daun-100 text-hutan-900">
        {ikon}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-bold leading-[17px] text-tinta-900">{label}</span>
        {sub ? <span className="block text-[13px] leading-4 text-tinta-500">{sub}</span> : null}
      </span>
      {lencana ? (
        <span role="status" aria-label={`${lencana} menunggu`} className="absolute right-2 top-2 flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-bahaya-600 px-1 text-[13px] font-bold leading-none text-white">
          {lencana > 99 ? '99+' : lencana}
        </span>
      ) : null}
    </Link>
  );
}

export function JudulBlok1({ children, className }: { children: React.ReactNode; className?: string }) {
  return <h2 className={cn('text-[17px] font-bold leading-[21px] text-tinta-900', className)}>{children}</h2>;
}

/** Waktu relatif ringkas untuk antrean ("Baru saja", "3 jam lalu", "kemarin"). */
export function waktuRelatif1(iso: string): string {
  const menit = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (menit < 1) return 'Baru saja';
  if (menit < 60) return `${menit} menit lalu`;
  const jam = Math.floor(menit / 60);
  if (jam < 24) return `${jam} jam lalu`;
  const hari = Math.floor(jam / 24);
  if (hari === 1) return 'kemarin';
  if (hari < 30) return `${hari} hari lalu`;
  return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}
