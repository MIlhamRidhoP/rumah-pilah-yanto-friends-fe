'use client';

import { DialogInformasi } from '@/components/admin-1';

const DAFTAR: { tombol: string; arti: string }[] = [
  { tombol: 'J', arti: 'Baris berikutnya' },
  { tombol: 'K', arti: 'Baris sebelumnya' },
  { tombol: 'X', arti: 'Centang baris aktif' },
  { tombol: 'Enter', arti: 'Buka panel baris aktif' },
  { tombol: 'R', arti: 'Tandai anomali baris aktif ditinjau' },
  { tombol: 'Esc', arti: 'Tutup panel atau dialog' },
  { tombol: '?', arti: 'Tampilkan daftar pintasan ini' }
];

/** Pintasan papan ketik Antrean (frame 258437). Tidak aktif saat mengetik di kolom isian. */
export function DialogPintasan({ buka, onBukaBerubah }: { buka: boolean; onBukaBerubah: (b: boolean) => void }) {
  return (
    <DialogInformasi buka={buka} onBukaBerubah={onBukaBerubah} judul="Pintasan papan ketik">
      <dl className="flex flex-col">
        {DAFTAR.map((d) => (
          <div key={d.tombol} className="flex min-h-11 items-center gap-4 border-b border-krem-200 last:border-b-0">
            <dt>
              <kbd className="inline-flex h-8 min-w-8 items-center justify-center rounded-r1-12 bg-krem-50 px-2 text-xs font-bold text-hutan-900">{d.tombol}</kbd>
            </dt>
            <dd className="text-sm text-tinta-900">{d.arti}</dd>
          </div>
        ))}
      </dl>
    </DialogInformasi>
  );
}
