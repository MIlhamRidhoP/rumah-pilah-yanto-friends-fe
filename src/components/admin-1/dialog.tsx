'use client';

import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Dialog } from '@/components/ui/dialog';
import { useFokusKembali } from '@/components/ui/fokus-kembali';
import { Tombol } from './tombol';

/*
 * Dialog Admin 1.0. Memakai Root Radix yang sama dengan src/components/ui/dialog.tsx (re-ekspor `Dialog`),
 * tetapi Content/Overlay sendiri karena chrome Content lama (radius, padding, bayangan) tidak bisa ditimpa.
 * Esc dan klik di luar menutup (bawaan Radix).
 */

const kelasKonten =
  'fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[560px] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 overflow-y-auto overscroll-contain rounded-r1-20 bg-kartu p-6 font-r1 text-tinta-900 shadow-r1-dialog focus-visible:outline-none';

function KepalaDialog({ judul, objek }: { judul: string; objek?: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 flex-col gap-1">
        <DialogPrimitive.Title className="text-[22px] font-bold leading-[27px] text-hutan-900">{judul}</DialogPrimitive.Title>
        {objek ? <DialogPrimitive.Description className="text-sm text-tinta-700">{objek}</DialogPrimitive.Description> : null}
      </div>
      <DialogPrimitive.Close
        aria-label="Tutup"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-r1-12 bg-krem-50 text-hutan-900 hover:bg-krem-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
      >
        <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
      </DialogPrimitive.Close>
    </div>
  );
}

function Lapisan() {
  return <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-lapisan" />;
}

export interface DialogBerisikoProps {
  buka: boolean;
  onBukaBerubah: (buka: boolean) => void;
  judul: string;
  /** Objek yang terdampak, mis. nama komunitas (dari data). */
  objek?: string;
  /** Ringkasan pasangan label dan nilai di kartu krem. */
  ringkasan?: { label: string; nilai: React.ReactNode }[];
  peringatan?: { judul: string; isi: React.ReactNode; /** Bawaan 'bahaya' (merah); 'kuning' untuk peringatan dampak (mis. Nonaktifkan akun). */ nada?: 'bahaya' | 'kuning' };
  /** Kolom alasan. Bila ada, fokus awal ke kolom ini; bila tidak, ke tombol Batal. */
  alasan?: {
    label?: string;
    placeholder?: string;
    nilai: string;
    onUbah: (nilai: string) => void;
    maksimum?: number;
    bantuan?: string;
    /** Bawaan true: tombol bahaya nonaktif sampai alasan terisi. */
    wajib?: boolean;
    /** Jumlah karakter minimum (setelah dipangkas) agar tombol bahaya aktif. Bawaan 1. */
    minimum?: number;
  };
  /** Alasan dari daftar baku (pilihan tunggal). Bila ada, tombol bahaya nonaktif sampai satu alasan dipilih; fokus awal ke pilihan ini. */
  alasanBaku?: {
    label?: string;
    opsi: string[];
    nilai: string;
    onUbah: (nilai: string) => void;
    placeholder?: string;
    bantuan?: string;
  };
  info?: { label: string; isi: React.ReactNode };
  labelBatal?: string;
  labelBahaya: string;
  onKonfirmasi: () => void;
  sedangMemproses?: boolean;
  /** Pesan galat dari server, ditampilkan sebagai peringatan (role=alert). */
  galat?: string;
}

/** Dialog / Konfirmasi berisiko (node 248991): lebar 560, radius 20, padding 24, gap 16, bayangan r1-dialog. */
export function DialogKonfirmasiBerisiko({
  buka,
  onBukaBerubah,
  judul,
  objek,
  ringkasan,
  peringatan,
  alasan,
  alasanBaku,
  info,
  labelBatal = 'Batal',
  labelBahaya,
  onKonfirmasi,
  sedangMemproses,
  galat
}: DialogBerisikoProps) {
  const batalRef = React.useRef<HTMLButtonElement>(null);
  const alasanRef = React.useRef<HTMLTextAreaElement>(null);
  const alasanBakuRef = React.useRef<HTMLSelectElement>(null);
  const idAlasan = React.useId();
  const idAlasanBaku = React.useId();
  const idPetunjuk = React.useId();
  const maks = alasan?.maksimum ?? 300;
  const alasanWajib = alasan ? (alasan.wajib ?? true) : false;
  const alasanTerisi = (!alasan || alasan.nilai.trim().length >= (alasan.minimum ?? 1)) && (!alasanBaku || alasanBaku.nilai.length > 0);
  const bolehKonfirmasi = (!(alasanWajib || alasanBaku) || alasanTerisi) && !sedangMemproses;
  // Alasan tombol bahaya nonaktif; dibacakan lewat aria-describedby (tombol tetap bisa difokus, lihat Tombol).
  const petunjukNonaktif = sedangMemproses ? 'Sedang memproses.' : !alasanTerisi && (alasanWajib || alasanBaku) ? (alasan?.minimum && alasan.minimum > 1 ? `Isi alasan minimal ${alasan.minimum} karakter agar tombol ini aktif.` : 'Isi alasan terlebih dahulu agar tombol ini aktif.') : null;
  const fokus = useFokusKembali((e) => {
    e.preventDefault();
    (alasanBaku ? alasanBakuRef.current : alasan ? alasanRef.current : batalRef.current)?.focus({ preventScroll: true });
  });

  return (
    <Dialog open={buka} onOpenChange={onBukaBerubah}>
      <DialogPrimitive.Portal>
        <Lapisan />
        <DialogPrimitive.Content
          className={kelasKonten}
          {...(objek ? {} : { 'aria-describedby': undefined })}
          {...fokus}
        >
          <KepalaDialog judul={judul} objek={objek} />
          {ringkasan && ringkasan.length > 0 ? (
            <dl className="flex flex-col gap-2 rounded-r1-12 bg-krem-50 p-4">
              {ringkasan.map((r) => (
                <div key={r.label} className="flex gap-3 text-xs">
                  <dt className="w-32 shrink-0 text-tinta-700">{r.label}</dt>
                  <dd className="min-w-0 flex-1 text-sm font-semibold text-tinta-900">{r.nilai}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          {peringatan ? (
            <KotakDampak nada={peringatan.nada ?? 'bahaya'} judul={peringatan.judul}>
              {peringatan.isi}
            </KotakDampak>
          ) : null}
          {alasan ? (
            <div className="flex flex-col gap-1">
              <label htmlFor={idAlasan} className="text-xs font-semibold text-tinta-700">
                {alasan.label ?? (alasanWajib ? 'Alasan (wajib)' : 'Alasan')}
              </label>
              <textarea
                id={idAlasan}
                ref={alasanRef}
                value={alasan.nilai}
                maxLength={maks}
                required={alasanWajib}
                aria-required={alasanWajib}
                placeholder={alasan.placeholder}
                onChange={(e) => alasan.onUbah(e.target.value)}
                className="h-[88px] w-full resize-none rounded-r1-12 border border-tinta-500 bg-kartu p-3 text-sm text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
              />
              <p className="text-xs text-tinta-700">
                {alasan.nilai.length}/{maks} karakter.{alasan.bantuan ? ` ${alasan.bantuan}` : ''}
              </p>
            </div>
          ) : null}
          {alasanBaku ? (
            <div className="flex flex-col gap-1">
              <label htmlFor={idAlasanBaku} className="text-xs font-semibold text-tinta-700">
                {alasanBaku.label ?? 'Alasan (wajib)'}
              </label>
              <PilihanIsian
                id={idAlasanBaku}
                ref={alasanBakuRef}
                value={alasanBaku.nilai}
                required
                aria-required
                onChange={(e) => alasanBaku.onUbah(e.target.value)}
              >
                <option value="">{alasanBaku.placeholder ?? 'Pilih alasan'}</option>
                {alasanBaku.opsi.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </PilihanIsian>
              {alasanBaku.bantuan ? <p className="text-xs text-tinta-700">{alasanBaku.bantuan}</p> : null}
            </div>
          ) : null}
          {info ? (
            <div className="flex flex-col gap-0.5 px-1">
              <p className="text-xs font-semibold text-tinta-700">{info.label}</p>
              <div className="text-sm text-tinta-900">{info.isi}</div>
            </div>
          ) : null}
          {galat ? (
            <p role="alert" className="rounded-r1-12 bg-bahaya-100 p-3 text-sm font-semibold text-bahaya-600">
              {galat}
            </p>
          ) : null}
          <div className="flex items-center justify-end gap-3">
            <Tombol ref={batalRef} varian="sekunder" onClick={() => onBukaBerubah(false)}>
              {labelBatal}
            </Tombol>
            {/* type=button dan tanpa <form>: Enter tidak pernah menjalankan aksi bahaya. */}
            <Tombol varian="bahaya" disabled={!bolehKonfirmasi} aria-describedby={petunjukNonaktif ? idPetunjuk : undefined} onClick={onKonfirmasi}>
              {labelBahaya}
            </Tombol>
            {petunjukNonaktif ? (
              <span id={idPetunjuk} className="sr-only">
                {petunjukNonaktif}
              </span>
            ) : null}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </Dialog>
  );
}

export interface DialogFormulirProps {
  buka: boolean;
  onBukaBerubah: (buka: boolean) => void;
  judul: string;
  objek?: string;
  /** Isian formulir (gunakan `Isian`, `KolomIsian`). Gap antar isian 16. */
  children: React.ReactNode;
  labelBatal?: string;
  labelSimpan: string;
  onSimpan: () => void;
  /** Tombol simpan nonaktif (mis. isian wajib belum lengkap). */
  simpanNonaktif?: boolean;
  sedangMemproses?: boolean;
  galat?: string;
  /** Lebar 720 (dialog dua kolom, mis. Tambah komunitas node 177322); bawaan 560. */
  lebar?: boolean;
  /** Tombol di kiri Batal, terdorong ke tepi kiri (mis. Hapus event di dialog Kelola event, node 184883). */
  aksiKiri?: React.ReactNode;
}

/** Dialog / Formulir (node 249037): lebar 560, radius 20, padding 24, gap 16; isi gap 16. Fokus awal di tombol Batal. */
export function DialogFormulir({
  buka,
  onBukaBerubah,
  judul,
  objek,
  children,
  labelBatal = 'Batal',
  labelSimpan,
  onSimpan,
  simpanNonaktif,
  sedangMemproses,
  galat,
  lebar,
  aksiKiri
}: DialogFormulirProps) {
  const batalRef = React.useRef<HTMLButtonElement>(null);
  const mati = Boolean(simpanNonaktif) || Boolean(sedangMemproses);
  const fokus = useFokusKembali((e) => {
    e.preventDefault();
    batalRef.current?.focus({ preventScroll: true });
  });

  return (
    <Dialog open={buka} onOpenChange={onBukaBerubah}>
      <DialogPrimitive.Portal>
        <Lapisan />
        <DialogPrimitive.Content
          className={cn(kelasKonten, lebar && 'max-w-[720px]')}
          {...(objek ? {} : { 'aria-describedby': undefined })}
          {...fokus}
        >
          <KepalaDialog judul={judul} objek={objek} />
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!mati) onSimpan();
            }}
          >
            <div className="flex flex-col gap-4">{children}</div>
            {galat ? (
              <p role="alert" className="rounded-r1-12 bg-bahaya-100 p-3 text-sm font-semibold text-bahaya-600">
                {galat}
              </p>
            ) : null}
            <div className="flex items-center justify-end gap-3">
              {aksiKiri ? <div className="mr-auto">{aksiKiri}</div> : null}
              <Tombol ref={batalRef} varian="sekunder" onClick={() => onBukaBerubah(false)}>
                {labelBatal}
              </Tombol>
              <Tombol type="submit" varian="primer" disabled={mati}>
                {labelSimpan}
              </Tombol>
            </div>
          </form>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </Dialog>
  );
}

/** Isian formulir (node 249045): label 12/600 tinta/700, kolom 44 radius 12 garis tinta/500, bantuan 12. */
export function Isian({ id, label, bantuan, galat, children }: { id: string; label: string; bantuan?: string; /** Pesan isian tidak sah; beri `aria-invalid` dan `aria-describedby={`${id}-galat`}` pada kolomnya. */ galat?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-xs font-semibold text-tinta-700">
        {label}
      </label>
      {children}
      {galat ? (
        <p id={`${id}-galat`} role="alert" className="text-xs font-semibold text-bahaya-600">
          {galat}
        </p>
      ) : null}
      {bantuan ? <p className="text-xs text-tinta-700">{bantuan}</p> : null}
    </div>
  );
}

export const KolomIsian = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'h-11 w-full rounded-r1-12 border border-tinta-500 bg-kartu p-3 text-sm text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 aria-[invalid=true]:border-bahaya-600',
      className
    )}
    {...props}
  />
));
KolomIsian.displayName = 'KolomIsian';

/** Kartu krem berisi pasangan label dan nilai (ringkasan objek di dialog Setoran, node 167103). */
export function RingkasanDialog({ baris }: { baris: { label: string; nilai: React.ReactNode }[] }) {
  return (
    <dl className="flex flex-col gap-2 rounded-r1-12 bg-krem-50 p-4">
      {baris.map((r) => (
        <div key={r.label} className="flex gap-3 text-xs">
          <dt className="w-32 shrink-0 text-tinta-700">{r.label}</dt>
          <dd className="min-w-0 flex-1 text-sm font-semibold text-tinta-900">{r.nilai}</dd>
        </div>
      ))}
    </dl>
  );
}

const nadaPeringatan = {
  kuning: { kotak: 'bg-kuning-100', judul: 'text-kuning-900' },
  daun: { kotak: 'bg-daun-100', judul: 'text-hutan-900' },
  bahaya: { kotak: 'bg-bahaya-100', judul: 'text-bahaya-600' }
} as const;

/** Kotak peringatan/dampak di dialog (radius 12, padding 12, gap 4). */
export function KotakDampak({ nada, judul, children }: { nada: keyof typeof nadaPeringatan; judul: string; children: React.ReactNode }) {
  return (
    <div className={cn('flex flex-col gap-1 rounded-r1-12 p-3', nadaPeringatan[nada].kotak)}>
      <p className={cn('text-sm font-bold', nadaPeringatan[nada].judul)}>{judul}</p>
      <div className="text-sm text-tinta-900">{children}</div>
    </div>
  );
}

export const AreaIsian = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'min-h-[88px] w-full resize-none rounded-r1-12 border border-tinta-500 bg-kartu p-3 text-sm text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
      className
    )}
    {...props}
  />
));
AreaIsian.displayName = 'AreaIsian';

export const PilihanIsian = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      'h-11 w-full rounded-r1-12 border border-tinta-500 bg-kartu px-3 text-sm text-tinta-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
      className
    )}
    {...props}
  />
));
PilihanIsian.displayName = 'PilihanIsian';

export interface DialogInformasiProps {
  buka: boolean;
  onBukaBerubah: (buka: boolean) => void;
  judul: string;
  objek?: string;
  children: React.ReactNode;
  labelTutup?: string;
  /** Tombol tambahan di kiri Tutup (mis. Tolak dan Setujui di Periksa pendaftaran). */
  aksi?: React.ReactNode;
  /** Esc dan klik di luar tidak menutup (mis. kode pemulihan 2FA yang tidak ditampilkan lagi); hanya tombol Tutup atau X. */
  tahanKeluar?: boolean;
}

/** Dialog hanya-baca (mis. Jejak lengkap, node 172141): tombol tunggal Tutup yang mendapat fokus awal. */
export function DialogInformasi({ buka, onBukaBerubah, judul, objek, children, labelTutup = 'Tutup', aksi, tahanKeluar }: DialogInformasiProps) {
  const tutupRef = React.useRef<HTMLButtonElement>(null);
  const fokus = useFokusKembali((e) => {
    e.preventDefault();
    tutupRef.current?.focus({ preventScroll: true });
  });

  return (
    <Dialog open={buka} onOpenChange={onBukaBerubah}>
      <DialogPrimitive.Portal>
        <Lapisan />
        <DialogPrimitive.Content
          className={kelasKonten}
          {...(objek ? {} : { 'aria-describedby': undefined })}
          onEscapeKeyDown={tahanKeluar ? (e) => e.preventDefault() : undefined}
          onInteractOutside={tahanKeluar ? (e) => e.preventDefault() : undefined}
          {...fokus}
        >
          <KepalaDialog judul={judul} objek={objek} />
          <div className="flex flex-col gap-4">{children}</div>
          <div className="flex items-center justify-end gap-3">
            <Tombol ref={tutupRef} varian="sekunder" onClick={() => onBukaBerubah(false)}>
              {labelTutup}
            </Tombol>
            {aksi}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </Dialog>
  );
}
