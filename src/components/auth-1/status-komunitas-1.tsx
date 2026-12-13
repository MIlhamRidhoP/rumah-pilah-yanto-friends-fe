'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Lencana1 } from '@/components/pwa-1';
import { HeroAuth1, KartuAuth1, LayarAuth1, LingkaranBerhasil1, LingkaranStatus1, TombolAuth1 } from '@/components/auth-1/auth-1';

/*
 * Auth 1.0 / Daftar komunitas: Menunggu persetujuan 73432, Ditolak dengan alasan 73472, Ajukan ulang berhasil 73600.
 * Data yang tidak dikirim BE sengaja tidak ditampilkan (BUTUH BE): tanggal pengajuan, perkiraan waktu, kontak admin,
 * tombol "Hubungi admin via WhatsApp" (nomor kontak admin per komunitas).
 */
export type JenisStatusKomunitas = 'menunggu' | 'ditolak' | 'diajukan-ulang';

export function StatusKomunitas1({ jenis, komunitas, alasan }: { jenis: JenisStatusKomunitas; komunitas: string; alasan?: string | null }) {
  const router = useRouter();
  return (
    <LayarAuth1>
      <HeroAuth1 judul={jenis === 'diajukan-ulang' ? 'Pengajuan ulang' : 'Status pendaftaran'} subjudul={komunitas} />
      <KartuAuth1>
        {jenis === 'diajukan-ulang' ? <LingkaranBerhasil1 /> : <LingkaranStatus1 varian={jenis === 'ditolak' ? 'peringatan' : 'info'} />}
        <h2 className="text-center text-2xl font-bold leading-tight text-tinta-900">
          {jenis === 'menunggu' ? 'Komunitas Anda sedang diperiksa admin' : jenis === 'ditolak' ? 'Pendaftaran belum bisa disetujui' : 'Pendaftaran sudah diajukan ulang'}
        </h2>
        <p className="text-center text-base text-tinta-900">
          {jenis === 'menunggu'
            ? `Terima kasih. Admin RumahPilah sedang memeriksa data ${komunitas}. Anda bisa masuk setelah komunitas disetujui.`
            : jenis === 'ditolak'
              ? alasan
                ? `Admin sudah memeriksa data ${komunitas}. Perbaiki data sesuai alasan di bawah, lalu ajukan ulang.`
                : `Admin sudah memeriksa data ${komunitas}. Perbaiki datanya lalu ajukan ulang.`
              : `Terima kasih. Admin akan memeriksa data ${komunitas} sekali lagi. Anda bisa masuk setelah komunitas disetujui.`}
        </p>
        {jenis === 'ditolak' && alasan ? (
          <section aria-label="Alasan dari admin" className="flex flex-col gap-1.5 rounded-[18px] border-[1.5px] border-bahaya-300 bg-bahaya-50 p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-tinta-900">Alasan dari admin</h3>
              <Lencana1 varian="ditolak">Ditolak</Lencana1>
            </div>
            <p className="text-base text-tinta-900">“{alasan}”</p>
          </section>
        ) : jenis === 'ditolak' ? null : (
          <div className="flex items-center justify-between rounded-[18px] border-[1.5px] border-krem-200 bg-krem-50 p-4">
            <span className="text-sm text-tinta-500">Status</span>
            <Lencana1 varian="menunggu">Menunggu</Lencana1>
          </div>
        )}
        {jenis === 'ditolak' ? (
          <TombolAuth1 onClick={() => router.push('/daftar-komunitas/ajukan-ulang')}>Ajukan ulang</TombolAuth1>
        ) : (
          <TombolAuth1 onClick={() => router.push('/login')}>{jenis === 'menunggu' ? 'Coba masuk lagi' : 'Ke halaman masuk'}</TombolAuth1>
        )}
      </KartuAuth1>
    </LayarAuth1>
  );
}
