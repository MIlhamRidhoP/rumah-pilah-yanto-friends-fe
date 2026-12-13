'use client';

import * as React from 'react';
import { DialogKonfirmasiBerisiko } from './dialog';

export const ALASAN_ADMIN_MIN = 5;
export const ALASAN_ADMIN_MAKS = 300;

export interface DialogAlasanAdminProps {
  buka: boolean;
  onBukaBerubah: (buka: boolean) => void;
  judul: string;
  /** Objek yang terdampak, mis. nama komunitas. */
  objek?: string;
  ringkasan?: { label: string; nilai: React.ReactNode }[];
  labelAksi: string;
  /** Dipanggil dengan alasan yang sudah dipangkas (5..300 karakter). */
  onKonfirmasi: (alasan: string) => void;
  sedangMemproses?: boolean;
  galat?: string;
}

/**
 * Dialog alasan wajib untuk Admin yang mengubah/membatalkan data komunitas (keputusan 13 Des). Alasan 5..300 karakter; tombol aktif
 * hanya bila panjangnya (setelah dipangkas) cukup. Pengurus komunitas diberi tahu dan tindakan tercatat di jejak audit (BE).
 */
export function DialogAlasanAdmin({ buka, onBukaBerubah, judul, objek, ringkasan, labelAksi, onKonfirmasi, sedangMemproses, galat }: DialogAlasanAdminProps) {
  const [alasan, setAlasan] = React.useState('');
  React.useEffect(() => {
    if (buka) setAlasan('');
  }, [buka]);
  const panjang = alasan.trim().length;
  const kurang = panjang < ALASAN_ADMIN_MIN;
  return (
    <DialogKonfirmasiBerisiko
      buka={buka}
      onBukaBerubah={onBukaBerubah}
      judul={judul}
      objek={objek}
      ringkasan={ringkasan}
      peringatan={{ nada: 'kuning', judul: 'Pengurus akan diberi tahu', isi: 'Pengurus komunitas akan diberi tahu. Tercatat di jejak audit.' }}
      alasan={{
        label: `Alasan (wajib, ${ALASAN_ADMIN_MIN}–${ALASAN_ADMIN_MAKS} karakter)`,
        nilai: alasan,
        onUbah: setAlasan,
        maksimum: ALASAN_ADMIN_MAKS,
        minimum: ALASAN_ADMIN_MIN,
        bantuan: kurang && alasan.length > 0 ? `Minimal ${ALASAN_ADMIN_MIN} karakter.` : undefined
      }}
      labelBahaya={labelAksi}
      onKonfirmasi={() => {
        if (!kurang) onKonfirmasi(alasan.trim());
      }}
      sedangMemproses={sedangMemproses}
      galat={galat}
    />
  );
}
