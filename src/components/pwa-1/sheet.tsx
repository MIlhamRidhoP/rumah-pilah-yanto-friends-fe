'use client';

import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { cn } from '@/lib/utils';
import { Tombol1 } from './elemen';

/** Sheet / Bawah (node 37881): putih, radius atas 28, padding 12/24/32, gap 12, pegangan 44x5 krem/200; lapisan gelap tinta/900 alfa 0,45. */
export function SheetBawah1({ buka, onTutup, judul, deskripsi, judulTersembunyi, rapat, children }: { buka: boolean; onTutup: () => void; judul: string; deskripsi?: string; /** Judul hanya untuk pembaca layar (Pengurus 1.0 node 82680: nama ada di dalam kartu rincian). */ judulTersembunyi?: boolean; /** Sheet / Aksi risiko (Pengurus 1.0 101643): padding 12/16/24, isi 358 lebar. */ rapat?: boolean; children: React.ReactNode }) {
  return (
    <DialogPrimitive.Root open={buka} onOpenChange={(o) => (!o ? onTutup() : undefined)}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-lapisan" />
        <DialogPrimitive.Content
          className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92dvh] w-full max-w-md flex-col gap-3 overflow-y-auto [&>*]:shrink-0 overscroll-contain rounded-t-r1-28 bg-kartu pt-3 font-r1 text-tinta-900 focus-visible:outline-none"
          style={{ paddingInline: rapat ? 16 : 24, paddingBottom: `calc(${rapat ? '1.5rem' : '2rem'} + env(safe-area-inset-bottom))` }}
        >
          <span aria-hidden="true" className="mx-auto h-[5px] w-11 shrink-0 rounded-[3px] bg-krem-200" />
          <DialogPrimitive.Title className={cn('text-center text-xl font-bold leading-6 text-tinta-900', judulTersembunyi && 'sr-only')}>{judul}</DialogPrimitive.Title>
          {deskripsi ? <DialogPrimitive.Description className="text-center text-sm text-tinta-500">{deskripsi}</DialogPrimitive.Description> : <DialogPrimitive.Description className="sr-only">{judul}</DialogPrimitive.Description>}
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

const kelasDialog =
  'fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[342px] -translate-x-1/2 -translate-y-1/2 flex-col gap-3 overflow-y-auto rounded-r1-24 bg-kartu p-6 font-r1 text-tinta-900 shadow-r1-dialog focus-visible:outline-none';

/**
 * Aktivasi ganda tombol aksi (klik ganda, Enter + klik) dalam jendela singkat dijatuhkan. Dialog baru tertutup setelah permintaan selesai, jadi
 * klik kedua lolos; permintaan tulis identik digabung `dedupeWrite`, tetapi dua pemanggil sama-sama menjalankan toast sukses (audit N6).
 */
const JENDELA_AKTIVASI_MS = 800;
function useSekaliAktif(): (aksi: () => void) => void {
  const terakhir = React.useRef(0);
  return React.useCallback((aksi: () => void) => {
    const kini = Date.now();
    if (kini - terakhir.current < JENDELA_AKTIVASI_MS) return;
    terakhir.current = kini;
    aksi();
  }, []);
}

/** Dialog konfirmasi (node 28227 dan 95569): judul 20/700 tengah, isi 14, tombol utama di atas "Kembali". */
export function DialogKonfirmasi1({
  buka,
  onTutup,
  judul,
  isi,
  labelYa,
  labelBatal = 'Kembali',
  onYa,
  sibuk,
  sejajar,
  aksiBahaya
}: {
  buka: boolean;
  onTutup: () => void;
  judul: string;
  isi: React.ReactNode;
  labelYa: string;
  labelBatal?: string;
  onYa: () => void;
  sibuk?: boolean;
  /** Dialog / Konfirmasi Sejajar (Setoran Bank 109338): dua tombol sebaris, batal di kiri dan aksi di kanan. */
  sejajar?: boolean;
  /** Tombol aksi merah penuh (Dialog / Konfirmasi Sejajar, Aksi=Danger: Pengurus 1.0 89491). */
  aksiBahaya?: boolean;
}) {
  const sekali = useSekaliAktif();
  const ya = () => sekali(onYa);
  return (
    <DialogPrimitive.Root open={buka} onOpenChange={(o) => (!o ? onTutup() : undefined)}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-lapisan" />
        <DialogPrimitive.Content className={cn(kelasDialog, 'z-[60]')}>
          <DialogPrimitive.Title className="text-center text-xl font-bold leading-6">{judul}</DialogPrimitive.Title>
          <DialogPrimitive.Description asChild>
            <div className="text-center text-sm text-tinta-700">{isi}</div>
          </DialogPrimitive.Description>
          {sejajar ? (
            <div className="mt-2 flex gap-3">
              <Tombol1 varian="garis" className="flex-1 px-4" onClick={onTutup}>
                {labelBatal}
              </Tombol1>
              <Tombol1
                varian={aksiBahaya ? 'bahaya' : 'primer'}
                disabled={sibuk}
                onClick={ya}
                className={cn('h-12 flex-1 px-4', aksiBahaya && 'border-bahaya-600 bg-bahaya-600 text-white hover:bg-bahaya-600')}
              >
                {labelYa}
              </Tombol1>
            </div>
          ) : (
            <>
              <Tombol1 disabled={sibuk} onClick={ya} className="mt-2">
                {labelYa}
              </Tombol1>
              <Tombol1 varian="garis" onClick={onTutup}>
                {labelBatal}
              </Tombol1>
            </>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** Dialog alasan (node 32641/32653): textarea wajib, galat "Alasan wajib diisi" setelah ditekan kosong, tombol Batal dan aksi sejajar. */
export function DialogAlasan1({
  buka,
  onTutup,
  judul,
  isi,
  labelField,
  keteranganLabel = '(wajib)',
  aksiPadat,
  placeholder,
  maksimum,
  labelAksi,
  onKirim,
  sibuk
}: {
  buka: boolean;
  onTutup: () => void;
  judul: string;
  isi: string;
  labelField: string;
  /** Teks setelah label kolom; bawaan "(wajib)". Pengurus 1.0 (node 87648): "(wajib, maks 300)". */
  keteranganLabel?: string;
  /** Tombol aksi merah penuh (teks putih), bukan garis merah: Pengurus 1.0 "Tolak" 87648 dan "Ya, hapus" 87161. */
  aksiPadat?: boolean;
  placeholder: string;
  maksimum: number;
  labelAksi: string;
  onKirim: (alasan: string) => void;
  sibuk?: boolean;
}) {
  const [alasan, setAlasan] = React.useState('');
  const [disentuh, setDisentuh] = React.useState(false);
  React.useEffect(() => {
    if (buka) {
      setAlasan('');
      setDisentuh(false);
    }
  }, [buka]);
  const sekali = useSekaliAktif();
  const kosong = alasan.trim().length === 0;
  const galat = disentuh && kosong;
  return (
    <DialogPrimitive.Root open={buka} onOpenChange={(o) => (!o ? onTutup() : undefined)}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-lapisan" />
        <DialogPrimitive.Content className={cn(kelasDialog, 'z-[60]')}>
          <DialogPrimitive.Title className="text-xl font-bold leading-6">{judul}</DialogPrimitive.Title>
          <DialogPrimitive.Description className="text-sm text-tinta-500">{isi}</DialogPrimitive.Description>
          <label htmlFor="alasan-tolak-1" className="text-sm font-bold text-tinta-900">
            {labelField} {keteranganLabel}
          </label>
          <textarea
            id="alasan-tolak-1"
            value={alasan}
            maxLength={maksimum}
            rows={3}
            placeholder={placeholder}
            aria-invalid={galat || undefined}
            aria-describedby={galat ? 'alasan-tolak-1-galat' : undefined}
            onChange={(e) => setAlasan(e.target.value)}
            className={cn(
              'w-full resize-none rounded-r1-16 border bg-kartu p-3 text-sm text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
              galat ? 'border-bahaya-600 bg-bahaya-50' : 'border-pasir-200'
            )}
          />
          {galat ? (
            <p id="alasan-tolak-1-galat" role="alert" className="text-sm font-bold text-bahaya-600">
              Alasan wajib diisi
            </p>
          ) : null}
          <div className="flex gap-3 pt-1">
            <Tombol1 varian="garis" onClick={onTutup} className="flex-1 px-4">
              Batal
            </Tombol1>
            <Tombol1
              varian="bahaya"
              disabled={sibuk || kosong}
              onClick={() => sekali(() => onKirim(alasan.trim()))}
              // Nonaktif sampai alasan terisi; ketukan saat kosong menampilkan galat (frame "Tolak alasan kosong").
              onClickCapture={() => {
                if (kosong) setDisentuh(true);
              }}
              className={cn('flex-1 px-4', aksiPadat && 'border-bahaya-600 bg-bahaya-600 text-white hover:bg-bahaya-600')}
            >
              {labelAksi}
            </Tombol1>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
