'use client';

import * as React from 'react';
import { DialogKonfirmasiBerisiko } from '@/components/admin-1';
import { ALASAN_MAKS, ALASAN_MIN } from './data';

export interface DialogAlasanEventProps {
  judul: string;
  objek: string;
  ringkasan?: { label: string; nilai: React.ReactNode }[];
  peringatan?: { judul: string; isi: React.ReactNode; nada?: 'bahaya' | 'kuning' };
  /** Label kolom alasan; bawaan "Alasan". Kata "wajib" dan batas ditambahkan di sini. */
  labelAlasan?: string;
  placeholder?: string;
  /** Wajib 5..300 (event komunitas buatan Pengurus) atau opsional (Global / buatan Admin). */
  wajib: boolean;
  labelAksi: string;
  /** Pengurus komunitas diberi tahu (hanya bila alasan wajib). Mengubah teks bantuan. */
  bantuanTambahan?: string;
  sedangMemproses?: boolean;
  galat?: string;
  onTutup: () => void;
  /** Alasan yang sudah dipangkas; string kosong bila opsional dan dikosongkan. */
  onKonfirmasi: (alasan: string) => void;
}

/**
 * Dialog alasan Admin untuk event (frame Dialog batalkan event 282911, Dialog alasan Admin 283437, Bagikan poin 283963): alasan 5..300
 * karakter. Wajib untuk event komunitas buatan Pengurus; untuk event Global atau buatan Admin alasan opsional, tetapi bila diisi
 * tetap harus 5..300 supaya cocok dengan validasi BE.
 */
export function DialogAlasanEvent({
  judul,
  objek,
  ringkasan,
  peringatan,
  labelAlasan = 'Alasan',
  placeholder = 'Tulis alasan',
  wajib,
  labelAksi,
  bantuanTambahan,
  sedangMemproses,
  galat,
  onTutup,
  onKonfirmasi
}: DialogAlasanEventProps) {
  const [alasan, setAlasan] = React.useState('');
  const panjang = alasan.trim().length;
  const kurang = panjang > 0 && panjang < ALASAN_MIN;
  const label = wajib ? `${labelAlasan} (wajib, ${ALASAN_MIN}–${ALASAN_MAKS} karakter)` : `${labelAlasan} (opsional, ${ALASAN_MIN}–${ALASAN_MAKS} karakter)`;
  const dasar = `${ALASAN_MIN}–${ALASAN_MAKS} karakter. ${bantuanTambahan ?? 'Tercatat di jejak audit.'}`;
  return (
    <DialogKonfirmasiBerisiko
      buka
      onBukaBerubah={(b) => !b && onTutup()}
      judul={judul}
      objek={objek}
      ringkasan={ringkasan}
      peringatan={peringatan}
      alasan={{
        label,
        placeholder,
        nilai: alasan,
        onUbah: setAlasan,
        maksimum: ALASAN_MAKS,
        minimum: wajib ? ALASAN_MIN : 0,
        wajib,
        bantuan: kurang ? `Minimal ${ALASAN_MIN} karakter.` : dasar
      }}
      labelBahaya={labelAksi}
      onKonfirmasi={() => {
        if (kurang || (wajib && panjang < ALASAN_MIN)) return;
        onKonfirmasi(alasan.trim());
      }}
      sedangMemproses={sedangMemproses}
      galat={galat}
    />
  );
}
