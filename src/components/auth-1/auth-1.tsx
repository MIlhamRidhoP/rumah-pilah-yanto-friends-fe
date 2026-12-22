'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { CircleAlert, Check, Clock, Eye, EyeOff, Info, Loader2, TriangleAlert, X } from 'lucide-react';
import { Tema1 } from '@/components/tema-1/tema-1';
import { Banner1, Tombol1, type VarianBanner } from '@/components/pwa-1';
import { SANDI_MIN, sandiTerlaluUmum } from '@/lib/sandi';
import { cn } from '@/lib/utils';
import gaya from './auth-1.module.css';

/*
 * Komponen Auth 1.0 (papan Sistem 1.0 / Komponen Auth, node 70222). Lebar desain 390; teks isi 16 (kolom, penjelasan), label 14/700,
 * kolom tinggi 56 radius 18 garis 1,5, tombol tinggi 56 pil. Teks hijau di atas putih/krem memakai hutan/700.
 */

/** Layar penuh (menimpa pembungkus lama grup (auth)): latar krem/50, satu kolom terpusat maksimum 448. */
export function LayarAuth1({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <Tema1 className={cn('fixed inset-0 z-10 overflow-y-auto bg-krem-50', className)}>
      <div className="mx-auto flex min-h-full w-full max-w-md flex-col">{children}</div>
    </Tema1>
  );
}

/** Kepala Auth / Hero hijau (node 70467 Tinggi 280, 70482 Rendah): hutan/900 dengan cincin dan daun garis hutan/700.
 *  Posisi dekorasi diambil dari ekspor SVG frame 70691 (Tinggi) dan 71406 (Rendah), dijangkar ke kanan atas kanvas 390.
 *  Animasi (riak lalu napas, daun turun lalu bergoyang): permintaan pemilik 10 Des, lihat auth-1.module.css. */
function tunda(d: number, t?: number): React.CSSProperties {
  return { ['--d' as string]: `${d}s`, ...(t ? { ['--t' as string]: `${t}s` } : {}) } as React.CSSProperties;
}

export function HeroAuth1({ tinggi = false, judul, subjudul }: { tinggi?: boolean; judul: string; subjudul: string }) {
  return (
    <header
      className={cn(
        'relative flex shrink-0 flex-col overflow-hidden bg-hutan-900 px-6 pb-6',
        tinggi ? 'min-h-[280px] gap-1.5 pt-[60px]' : 'min-h-[190px] gap-2 pt-10'
      )}
    >
      <svg aria-hidden="true" viewBox="0 0 390 280" className="pointer-events-none absolute right-0 top-0 h-[280px] w-[390px] overflow-visible" fill="none">
        {tinggi ? (
          <>
            <circle className={`${gaya.cincin} stroke-hutan-700`} style={tunda(0.15)} cx="380" cy="-40" r="149.25" strokeWidth="1.5" />
            <circle className={`${gaya.cincin} stroke-hutan-700`} style={tunda(0)} cx="380" cy="0" r="104.25" strokeWidth="1.5" />
            <g className={gaya.daun} style={tunda(0.35, 5.5)}>
              <path d="M300 112C300 66 334 36 380 36C380 82 346 112 300 112Z" className="stroke-hutan-700" strokeWidth="2" strokeLinejoin="round" />
              <path d="M306 106L368 44" className="stroke-hutan-700" strokeWidth="2" strokeLinecap="round" />
            </g>
            <path className={`${gaya.daun} stroke-hutan-700`} style={tunda(0.55, 4.5)} d="M250 232C250 206 268 190 294 190C294 216 276 232 250 232Z" strokeWidth="2" strokeLinejoin="round" />
          </>
        ) : (
          <>
            <circle className={`${gaya.cincin} stroke-hutan-700`} style={tunda(0.15)} cx="380" cy="-60" r="129.25" strokeWidth="1.5" />
            <circle className={`${gaya.cincin} stroke-hutan-700`} style={tunda(0)} cx="380" cy="-18" r="87.25" strokeWidth="1.5" />
            <path className={`${gaya.daun} stroke-hutan-700`} style={tunda(0.35, 5)} d="M320 70C320 40 340 22 370 22C370 52 350 70 320 70Z" strokeWidth="2" strokeLinejoin="round" />
          </>
        )}
      </svg>
      <div className="relative flex items-center gap-2.5">
        <Image src="/images/rumahpilah-ubin-krem.svg" alt="" width={44} height={44} className={cn('shrink-0', tinggi ? 'h-11 w-11' : 'h-9 w-9')} />
        <span className={cn('font-bold text-white', tinggi ? 'text-lg' : 'text-base')}>RumahPilah</span>
      </div>
      {tinggi ? <div className="h-3" aria-hidden="true" /> : null}
      <h1 className={cn('relative font-bold leading-tight text-white', tinggi ? 'text-[28px]' : 'text-2xl')}>{judul}</h1>
      <p className={cn('relative text-hutan-100', tinggi ? 'text-base' : 'text-[15px]')}>{subjudul}</p>
    </header>
  );
}

/** Kartu Auth (node 70494): putih, sudut atas 32, menimpa hero 28 px, padding 28/24/32/24. */
export function KartuAuth1({ children, className }: { children: React.ReactNode; className?: string }) {
  return <main className={cn('relative -mt-7 flex flex-1 flex-col gap-4 rounded-t-r1-32 bg-kartu px-6 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-7', className)}>{children}</main>;
}

interface KolomProps {
  id: string;
  label: string;
  bantuan?: string;
  galat?: string | null;
  nonaktif?: boolean;
  /** Penanda "(opsional)" di samping label (node 71438). */
  opsional?: boolean;
  /** Kolom / Teks / Terisi (node 71421): centang daun/600 di ujung kotak. */
  valid?: boolean;
}

export function BarisBantuan({ id, bantuan, galat }: Pick<KolomProps, 'id' | 'bantuan' | 'galat'>) {
  if (galat) {
    return (
      <p id={`${id}-bantuan`} role="alert" className="flex items-start gap-2 text-sm font-bold text-bahaya-600">
        <CircleAlert className="h-6 w-6 shrink-0" aria-hidden="true" />
        <span className="pt-0.5">{galat}</span>
      </p>
    );
  }
  return bantuan ? (
    <p id={`${id}-bantuan`} className="text-sm text-tinta-500">
      {bantuan}
    </p>
  ) : null;
}

function kotakKolom(galat: boolean, nonaktif?: boolean) {
  return cn(
    'flex h-14 items-center rounded-[18px] border-[1.5px] focus-within:ring-2 focus-within:ring-hutan-700 focus-within:ring-offset-2',
    galat ? 'border-bahaya-600 bg-bahaya-50' : 'border-garis-kolom bg-krem-50',
    nonaktif && 'border-krem-200 bg-krem-200'
  );
}

const kelasIsi = 'h-full min-w-0 flex-1 bg-transparent text-base text-tinta-900 outline-none placeholder:text-tinta-500 disabled:text-tinta-700';

/** Kolom / Teks (Normal, Terisi, Galat, Nonaktif; node 70265). */
export const KolomTeks1 = React.forwardRef<HTMLInputElement, KolomProps & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'id'>>(
  ({ id, label, bantuan, galat, nonaktif, opsional, valid, className, ...props }, ref) => (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-bold text-tinta-900">
        {label}
        {opsional ? <span className="font-normal text-tinta-500"> (opsional)</span> : null}
      </label>
      <div className={cn(kotakKolom(!!galat, nonaktif), 'gap-2 px-4')}>
        <input
          ref={ref}
          id={id}
          disabled={nonaktif}
          aria-invalid={galat ? true : undefined}
          aria-describedby={galat || bantuan ? `${id}-bantuan` : undefined}
          className={cn(kelasIsi, className)}
          {...props}
        />
        {valid && !galat ? <Check className="h-6 w-6 shrink-0 text-daun-600" aria-hidden="true" /> : null}
      </div>
      <BarisBantuan id={id} bantuan={bantuan} galat={galat} />
    </div>
  )
);
KolomTeks1.displayName = 'KolomTeks1';

/** Kolom / Sandi (Tersembunyi, Terlihat, Galat; node 70275/70286): tombol "Tampilkan"/"Sembunyikan" tinggi 44 di dalam kotak. */
export const KolomSandi1 = React.forwardRef<HTMLInputElement, KolomProps & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'id' | 'type'>>(
  ({ id, label, bantuan, galat, nonaktif, className, ...props }, ref) => {
    const [terlihat, setTerlihat] = React.useState(false);
    return (
      <div className="flex flex-col gap-1.5">
        <label htmlFor={id} className="text-sm font-bold text-tinta-900">
          {label}
        </label>
        <div className={cn(kotakKolom(!!galat, nonaktif), 'gap-1 pl-4 pr-1.5')}>
          <input
            ref={ref}
            id={id}
            type={terlihat ? 'text' : 'password'}
            disabled={nonaktif}
            aria-invalid={galat ? true : undefined}
            aria-describedby={galat || bantuan ? `${id}-bantuan` : undefined}
            className={cn(kelasIsi, className)}
            {...props}
          />
          <button
            type="button"
            disabled={nonaktif}
            aria-pressed={terlihat}
            aria-label={terlihat ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
            onClick={() => setTerlihat((v) => !v)}
            className="flex h-11 w-11 shrink-0 items-center justify-center gap-1.5 rounded-[22px] text-sm font-semibold text-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 disabled:text-tinta-700 min-[400px]:w-auto min-[400px]:px-2.5"
          >
            {terlihat ? <EyeOff aria-hidden="true" className="h-5 w-5" /> : <Eye aria-hidden="true" className="h-5 w-5" />}
            <span className="sr-only min-[400px]:not-sr-only">{terlihat ? 'Sembunyikan' : 'Tampilkan'}</span>
          </button>
        </div>
        <BarisBantuan id={id} bantuan={bantuan} galat={galat} />
      </div>
    );
  }
);
KolomSandi1.displayName = 'KolomSandi1';

export type KekuatanSandi = 'lemah' | 'sedang' | 'kuat';

/** Kekuatan sandi / Lemah-Sedang-Kuat (node 70408/70414/70420). Aturan FE: <8 atau sandi umum lemah, 8-11 sedang, >=12 kuat (BE mensyaratkan 8..128 dan menolak sandi umum). */
export function hitungKekuatanSandi(sandi: string): KekuatanSandi {
  if (sandi.trim().length < SANDI_MIN || sandiTerlaluUmum(sandi)) return 'lemah';
  return sandi.length < 12 ? 'sedang' : 'kuat';
}

const dataKekuatan: Record<KekuatanSandi, { bilah: number; warna: string; teks: string; kelasTeks: string }> = {
  lemah: { bilah: 1, warna: 'bg-bahaya-600', teks: 'Lemah. Pakai minimal 8 karakter dan bukan sandi umum.', kelasTeks: 'text-bahaya-600' },
  sedang: { bilah: 2, warna: 'bg-kuning-500', teks: 'Cukup. Makin panjang makin aman.', kelasTeks: 'text-kuning-900' },
  kuat: { bilah: 3, warna: 'bg-daun-600', teks: 'Kuat. Kata sandi ini aman.', kelasTeks: 'text-hutan-700' }
};

export function KekuatanSandi1({ tingkat }: { tingkat: KekuatanSandi }) {
  const d = dataKekuatan[tingkat];
  return (
    <div className="flex flex-col gap-2" role="status">
      <div className="flex gap-1.5" aria-hidden="true">
        {[1, 2, 3].map((n) => (
          <span key={n} className={cn('h-1.5 flex-1 rounded-[3px]', n <= d.bilah ? d.warna : 'bg-pasir-200')} />
        ))}
      </div>
      <p className={cn('text-sm font-bold', d.kelasTeks)}>{d.teks}</p>
    </div>
  );
}

/** Tombol / Primer, tinggi 56 (Auth). `memuat` = Tombol / Primer / Memuat (node 74931): spinner putih 24 dan teks "Memproses...". */
export function TombolAuth1({ memuat, teksMemuat = 'Memproses...', children, className, ...props }: React.ComponentProps<typeof Tombol1> & { memuat?: boolean; teksMemuat?: string }) {
  return (
    <Tombol1 className={cn('h-14', className)} aria-busy={memuat || undefined} {...props} disabled={props.disabled || memuat}>
      {memuat ? <Loader2 className="h-6 w-6 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : null}
      {memuat ? teksMemuat : children}
    </Tombol1>
  );
}

const kelasOutline =
  'inline-flex h-14 w-full items-center justify-center rounded-full border-[1.5px] border-daun-600 bg-kartu px-7 text-[15px] font-bold text-daun-600 hover:bg-krem-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2';

/** Tombol / Outline (Auth): tautan berbentuk tombol, tinggi 56, garis daun/600. */
export function TombolOutlineAuth1({ href, children, onClick }: { href: string; children: React.ReactNode; onClick?: () => void }) {
  return (
    <Link href={href} className={kelasOutline} onClick={onClick}>
      {children}
    </Link>
  );
}

/** Tombol / Outline (Auth) berupa aksi (bukan pindah halaman): sama dengan TombolOutlineAuth1. */
export function TombolOutlineAksi1({ children, className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={cn(kelasOutline, className)} {...props}>
      {children}
    </button>
  );
}

/** Tautan / Teks (node 70724): tinggi 44, teks 16/600 hutan/700, di tengah. */
export function TautanTeks1({
  href,
  children,
  onClick,
  className
}: {
  href: string;
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={cn(
        'flex min-h-11 items-center justify-center rounded-lg px-2 text-base font-semibold text-hutan-700 underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
        className
      )}
    >
      {children}
    </Link>
  );
}

/** Tautan / Teks berupa tombol (aksi, bukan pindah halaman): tinggi 44; nonaktif = teks tinta/500 tanpa garis bawah, fokus tetap sampai. */
export function TombolTautan1({ nonaktif, children, onClick, className }: { nonaktif?: boolean; children: React.ReactNode; onClick?: () => void; className?: string }) {
  return (
    <button
      type="button"
      aria-disabled={nonaktif || undefined}
      onClick={() => {
        if (!nonaktif) onClick?.();
      }}
      className={cn(
        'flex min-h-11 w-full items-center justify-center rounded-lg px-2 text-base font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
        nonaktif ? 'cursor-not-allowed text-tinta-500' : 'text-hutan-700 underline underline-offset-2',
        className
      )}
    >
      {children}
    </button>
  );
}

/** Ikon Auth / Lingkaran status / Berhasil (node 70427): 72, daun/100, centang hutan/700. */
export function LingkaranBerhasil1() {
  return (
    <span className="flex h-[72px] w-[72px] items-center justify-center self-center rounded-full bg-daun-100 text-hutan-700" aria-hidden="true">
      <Check className="h-8 w-8" strokeWidth={2.5} />
    </span>
  );
}

/**
 * Ikon Auth / Lingkaran status (72): menunggu = langit/100 + jam (node 75018); info = langit/100 + "i" (node 73448); peringatan = amber/100 +
 * segitiga (node 73488); ditolak = bahaya/100 + silang.
 */
export function LingkaranStatus1({ varian }: { varian: 'menunggu' | 'ditolak' | 'info' | 'peringatan' }) {
  const kelas = {
    menunggu: 'bg-langit-100 text-langit-700',
    info: 'bg-langit-100 text-langit-700',
    ditolak: 'bg-bahaya-100 text-bahaya-600',
    peringatan: 'bg-kuning-100 text-kuning-900'
  }[varian];
  const ikon = { menunggu: Clock, info: Info, ditolak: X, peringatan: TriangleAlert }[varian];
  const Ikon = ikon;
  return (
    <span className={cn('flex h-[72px] w-[72px] items-center justify-center self-center rounded-full', kelas)} aria-hidden="true">
      <Ikon className="h-8 w-8" strokeWidth={2.5} />
    </span>
  );
}

/** Indikator langkah (node 72843): teks 14/600 dan tiga bilah tinggi 6, aktif daun/600, sisanya pasir/200. */
export function IndikatorLangkah1({ langkah, dari = 3 }: { langkah: number; dari?: number }) {
  return (
    <div className="flex flex-col gap-2" role="group" aria-label={`Langkah ${langkah} dari ${dari}`}>
      <p className="text-sm font-semibold text-tinta-900">
        Langkah {langkah} dari {dari}
      </p>
      <div className="flex gap-1.5" aria-hidden="true">
        {Array.from({ length: dari }, (_, i) => (
          <span key={i} className={cn('h-1.5 flex-1 rounded-[3px]', i < langkah ? 'bg-daun-600' : 'bg-pasir-200')} />
        ))}
      </div>
    </div>
  );
}

/** Kolom / Area teks (node 72876): kotak tinggi 120, radius 18, hitungan "n/maks" di kanan bantuan. */
export const KolomArea1 = React.forwardRef<
  HTMLTextAreaElement,
  Omit<KolomProps, 'valid'> & { maks: number } & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'>
>(({ id, label, bantuan, galat, nonaktif, opsional, maks, className, value, ...props }, ref) => (
  <div className="flex flex-col gap-1.5">
    <label htmlFor={id} className="text-sm font-bold text-tinta-900">
      {label}
      {opsional ? <span className="font-normal text-tinta-500"> (opsional)</span> : null}
    </label>
    <div className={cn(kotakKolom(!!galat, nonaktif), 'h-auto min-h-[120px] items-stretch p-4')}>
      <textarea
        ref={ref}
        id={id}
        value={value}
        maxLength={maks}
        disabled={nonaktif}
        aria-invalid={galat ? true : undefined}
        aria-describedby={galat || bantuan ? `${id}-bantuan` : undefined}
        className={cn(kelasIsi, 'h-auto min-h-[88px] resize-none', className)}
        {...props}
      />
    </div>
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0 flex-1">
        <BarisBantuan id={id} bantuan={bantuan} galat={galat} />
      </div>
      <span className="shrink-0 text-sm text-tinta-500" aria-hidden="true">
        {String(value ?? '').length}/{maks}
      </span>
    </div>
  </div>
));
KolomArea1.displayName = 'KolomArea1';

export { Banner1 };
export type VarianBannerAuth = VarianBanner;
