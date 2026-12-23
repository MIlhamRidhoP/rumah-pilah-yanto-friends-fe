import * as React from 'react';
import { CircleAlert, Info, TriangleAlert, Inbox, Check, X as IkonX } from 'lucide-react';
import { ApiError, MEMBERSHIP_INACTIVE_CODE } from '@/lib/api-client';
import { cn } from '@/lib/utils';

/*
 * Elemen dasar PWA 1.0 (papan Komponen dasar 19033/28151 dan Komponen Petugas 32389). Lebar desain 390; teks isi 14, minimal 12;
 * target sentuh 44. Teks hijau di atas krem/50 memakai hutan/700 (daun/600 hanya 4,48:1).
 */

export type VarianTombol1 = 'primer' | 'garis' | 'bahaya' | 'teks';

const dasarTombol =
  'inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-full text-[15px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2 aria-disabled:cursor-not-allowed';

const varianTombol: Record<VarianTombol1, string> = {
  // Tombol / Utama (node 37885): tinggi 52, daun/600, teks putih 15/700.
  primer: 'h-[52px] w-full bg-daun-600 px-6 text-white hover:bg-hutan-700 aria-disabled:bg-krem-200 aria-disabled:text-tinta-700 aria-disabled:hover:bg-krem-200',
  // Tombol / Outline (node 38640): tinggi 48, putih, teks hutan/700.
  garis: 'h-12 w-full border border-pasir-200 bg-kartu px-7 text-hutan-700 hover:bg-krem-50 aria-disabled:bg-krem-200 aria-disabled:text-tinta-700',
  // Tombol / Outline Danger (node 86592): garis 1,5 dan teks bahaya.
  bahaya: 'h-12 w-full border-[1.5px] border-bahaya-600 bg-kartu px-7 text-bahaya-600 hover:bg-bahaya-50 aria-disabled:border-pasir-200 aria-disabled:bg-krem-200 aria-disabled:text-tinta-700',
  // Tombol teks "Tutup" (node 48803): tinggi 44.
  teks: 'h-11 w-full text-hutan-700 hover:bg-krem-50'
};

export interface Tombol1Props extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  varian?: VarianTombol1;
}

/** `disabled` dipetakan ke `aria-disabled` agar fokus papan ketik tetap sampai dan alasan nonaktif bisa dibacakan (aria-describedby). */
export const Tombol1 = React.forwardRef<HTMLButtonElement, Tombol1Props>(
  ({ varian = 'primer', className, disabled, type = 'button', onClick, ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      aria-disabled={disabled || undefined}
      className={cn(dasarTombol, varianTombol[varian], className)}
      onClick={(e) => {
        if (disabled) {
          e.preventDefault();
          return;
        }
        onClick?.(e);
      }}
      {...props}
    />
  )
);
Tombol1.displayName = 'Tombol1';

/** Chip / Aktif dan Chip / Biasa (node 34040, 34042): tinggi 44, pil, padding 13/18, huruf 14/700. */
export function Chip1({ aktif, className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { aktif?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={aktif}
      className={cn(
        'inline-flex h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-[18px] text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
        aktif ? 'bg-daun-600 text-white' : 'border border-pasir-200 bg-kartu px-[17px] text-tinta-900 hover:bg-krem-200',
        className
      )}
      {...props}
    />
  );
}

export type VarianBanner = 'info' | 'peringatan' | 'galat' | 'sukses';

const varianBanner: Record<VarianBanner, { latar: string; teks: string; ikon: React.ReactNode }> = {
  // Banner / Info (node 34027): langit/100, teks langit/700, radius 20, padding 14, gap 12.
  info: { latar: 'bg-langit-100', teks: 'text-langit-700', ikon: <Info className="h-6 w-6" aria-hidden="true" /> },
  peringatan: { latar: 'bg-kuning-100', teks: 'text-kuning-900', ikon: <TriangleAlert className="h-6 w-6" aria-hidden="true" /> },
  galat: { latar: 'bg-bahaya-100', teks: 'text-bahaya-600', ikon: <CircleAlert className="h-6 w-6" aria-hidden="true" /> },
  sukses: { latar: 'bg-daun-100', teks: 'text-hutan-900', ikon: <Check className="h-6 w-6" aria-hidden="true" /> }
};

export function Banner1({ varian = 'info', judul, children, className, role }: { varian?: VarianBanner; judul?: string; children?: React.ReactNode; className?: string; role?: 'status' | 'alert' }) {
  const v = varianBanner[varian];
  return (
    <div role={role ?? (varian === 'galat' ? 'alert' : 'status')} className={cn('flex items-start gap-3 rounded-r1-20 p-[14px]', v.latar, v.teks, className)}>
      <span className="mt-px shrink-0">{v.ikon}</span>
      <div className="min-w-0 flex-1 text-sm font-semibold leading-[17px]">
        {judul ? <p className="text-base font-bold leading-5">{judul}</p> : null}
        {children}
      </div>
    </div>
  );
}

export type VarianLencana1 = 'menunggu' | 'terverifikasi' | 'ditolak' | 'netral';

const varianLencana: Record<VarianLencana1, string> = {
  menunggu: 'bg-kuning-100 text-kuning-900',
  terverifikasi: 'bg-daun-100 text-hutan-900',
  ditolak: 'bg-bahaya-100 text-bahaya-600',
  netral: 'bg-krem-200 text-tinta-700'
};

/** Badge / Status (set 82346): pil, huruf 14/700. */
export function Lencana1({ varian = 'netral', className, ...props }: React.HTMLAttributes<HTMLSpanElement> & { varian?: VarianLencana1 }) {
  return <span className={cn('inline-flex min-h-[28px] items-center whitespace-nowrap rounded-full px-3 text-sm font-bold', varianLencana[varian], className)} {...props} />;
}

/** Ilustrasi daun untuk keadaan kosong Pasar dan Keranjang (node 20096): lingkar 96 daun/100, daun 36 hutan/700, titik limau dan hutan. */
export function IlustrasiDaun1() {
  return (
    <span aria-hidden="true" className="relative flex h-24 w-24 items-center justify-center rounded-full bg-daun-100">
      <svg viewBox="0 0 64 64" className="h-16 w-16" fill="none">
        <path d="M14 52C14 32 26 16 50 16c0 24-14 36-36 36Z" className="fill-hutan-700" />
        <path d="M18 48 40 26" className="stroke-daun-100" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <span className="absolute left-2.5 top-[18px] h-2.5 w-2.5 rounded-full bg-limau-400" />
      <span className="absolute left-[78px] top-16 h-[7px] w-[7px] rounded-full bg-hutan-700" />
    </span>
  );
}

/** Keadaan / Kosong (node 19703): kartu putih radius 24 bergaris krem/200, padding 24, jarak 10, lingkar ikon 72 daun/100, judul 16/700, isi 14. `besar` = varian Pasar/Keranjang (node 20095): isi 16, lebar isi 280, lingkar ikon diganti `ikon`. */
export function KeadaanKosong1({ judul, keterangan, aksi, ikon, besar }: { judul: string; keterangan: string; aksi?: React.ReactNode; ikon?: React.ReactNode; besar?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-2.5 rounded-r1-24 border border-krem-200 bg-kartu p-6 text-center">
      {ikon && besar ? (
        ikon
      ) : (
        <span aria-hidden="true" className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-daun-100">
          {ikon ?? <Inbox className="h-6 w-6 text-daun-600" />}
        </span>
      )}
      <h2 className="text-base font-bold leading-[19px] text-tinta-900">{judul}</h2>
      <p className={cn('max-w-[280px] text-tinta-500', besar ? 'text-base leading-[19px]' : 'text-sm leading-[17px]')}>{keterangan}</p>
      {aksi ? <div className="mt-1 w-full">{aksi}</div> : null}
    </div>
  );
}

/**
 * Keadaan / Gagal (node 23098): kartu bahaya/50 radius 24 bergaris bahaya/300, lingkar ikon 72 bergaris 4; tombol "Coba Lagi" di luar kartu (node 23106). `besar` = isi 16 (node 20102).
 * T2: bila `galat` diberikan dan berupa ApiError 403/404 (akses ditolak / data tidak ada, bukan galat jaringan), kartu memakai kalimat
 * "tidak tersedia" (kode MEMBERSHIP_INACTIVE: akun dinonaktifkan Pengurus) dan tombol "Coba Lagi" disembunyikan karena mengulang tidak akan membantu.
 */
export function KeadaanGagal1({ judul, keterangan, onCobaLagi, besar, galat }: { judul: string; keterangan: string; onCobaLagi: () => void; besar?: boolean; galat?: unknown }) {
  const ditolak = galat instanceof ApiError && (galat.status === 403 || galat.status === 404);
  if (ditolak) {
    const nonaktif = galat.code === MEMBERSHIP_INACTIVE_CODE;
    return (
      <KeadaanKosong1
        besar={besar}
        judul={nonaktif ? 'Tidak tersedia untuk akun nonaktif' : 'Tidak tersedia'}
        keterangan={
          nonaktif
            ? 'Akun Anda dinonaktifkan Pengurus, jadi bagian ini dimatikan. Saldo dan poin tetap aman. Hubungi Pengurus.'
            : galat.status === 404
              ? 'Data ini tidak ditemukan atau sudah tidak tersedia.'
              : 'Bagian ini tidak tersedia untuk akun Anda saat ini. Hubungi Pengurus komunitas bila perlu.'
        }
      />
    );
  }
  return (
    <div className="flex flex-col gap-3.5">
      <div role="alert" className="flex flex-col items-center gap-2.5 rounded-r1-24 border border-bahaya-300 bg-bahaya-50 p-6 text-center">
        <span aria-hidden="true" className="flex h-[72px] w-[72px] items-center justify-center rounded-full border-4 border-bahaya-300 bg-bahaya-100">
          <CircleAlert className="h-6 w-6 text-bahaya-600" />
        </span>
        <h2 className="text-base font-bold leading-[19px] text-bahaya-600">{judul}</h2>
        <p className={cn('max-w-[280px] text-tinta-500', besar ? 'text-base leading-[19px]' : 'text-sm leading-[17px]')}>{keterangan}</p>
      </div>
      <Tombol1 className="h-12" onClick={onCobaLagi}>Coba Lagi</Tombol1>
    </div>
  );
}

/** Keadaan / Memuat: kerangka baris (kerangka krem/200). */
export function MemuatBaris1({ jumlah = 5, tinggi = 68, label }: { jumlah?: number; tinggi?: number; label: string }) {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-3">
      <span className="sr-only">{label}</span>
      {Array.from({ length: jumlah }, (_, i) => (
        <div key={i} style={{ height: tinggi }} className="rounded-r1-16 bg-krem-200 motion-safe:animate-pulse" />
      ))}
    </div>
  );
}

/** Kartu / Hasil (varian Sukses / Ditolak): layar hasil tanpa menu bawah. */
export function KartuHasil1({ varian, judul, keterangan, children, aksi }: { varian: 'sukses' | 'ditolak' | 'sebagian'; judul: string; keterangan?: string; children?: React.ReactNode; aksi: React.ReactNode }) {
  return (
    <div role="status" className="flex flex-col items-center gap-3 rounded-r1-20 bg-kartu p-5 text-center shadow-r1-kartu">
      <span
        className={cn(
          'flex h-12 w-12 items-center justify-center rounded-full',
          varian === 'sukses' ? 'bg-daun-100 text-hutan-900' : varian === 'sebagian' ? 'bg-kuning-100 text-kuning-900' : 'bg-krem-200 text-tinta-700'
        )}
        aria-hidden="true"
      >
        {varian === 'ditolak' ? <IkonX className="h-6 w-6" /> : <Check className="h-6 w-6" />}
      </span>
      <h2 className="text-lg font-bold text-hutan-900">{judul}</h2>
      {keterangan ? <p className="text-sm text-tinta-700">{keterangan}</p> : null}
      {children ? <div className="w-full rounded-r1-16 bg-krem-50 p-3 text-left">{children}</div> : null}
      <div className="w-full pt-1">{aksi}</div>
    </div>
  );
}

/** Baris label-nilai di sheet dan kartu hasil (node 48743): label tinta/500 14/400, nilai tinta/900 14/700. */
export function BarisRincian1({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 text-sm">
      <span className="min-w-0 flex-1 break-words text-tinta-500">{label}</span>
      <span className="min-w-0 max-w-[60%] shrink-0 break-words text-right font-bold text-tinta-900">{children}</span>
    </div>
  );
}

/** Tab / Sub (node 93399): dua tab teks dengan garis bawah; aktif hutan/700 tebal, lainnya tinta/500; tinggi 44. */
/** `besar` = Tab / Bar 2 tab Setoran Bank (node 109813): tinggi 48, huruf 15. Tanpa `besar` tab lain tidak berubah (tinggi 44, huruf 14). */
export function TabSub1<T extends string>({ label, nilai, pilihan, onUbah, besar }: { label: string; nilai: T; pilihan: { id: T; label: string }[]; onUbah: (id: T) => void; besar?: boolean }) {
  return (
    <div role="tablist" aria-label={label} className="flex border-b border-pasir-200">
      {pilihan.map((p) => {
        const aktif = p.id === nilai;
        return (
          <button
            key={p.id}
            type="button"
            role="tab"
            aria-selected={aktif}
            onClick={() => onUbah(p.id)}
            className={cn(
              'relative -mb-px flex-1 border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
              besar ? 'h-12 text-[15px]' : 'h-11 text-sm',
              aktif ? 'border-hutan-700 font-bold text-hutan-700' : 'border-transparent font-semibold text-tinta-500'
            )}
          >
            {p.label}
          </button>
        );
      })}
    </div>
  );
}
