'use client';

import { useRouter } from 'next/navigation';
import { BookOpen } from 'lucide-react';
import { AppBarDetail1 } from '@/components/anggota-1/umum';
import { KeadaanKosong1 } from '@/components/pwa-1/elemen';
import { PengetahuanKelolaStaf1 } from '@/components/staf-1/pengetahuan-kelola';
import { useActiveMembership } from '@/hooks/use-active-membership';

/**
 * PDF Ilham 7, 7.1, 7.3 kanan (F3): Pengurus mengelola konten Pengetahuan komunitasnya
 * (tulis, ubah, tayang langsung, arsip, hapus permanen dari arsip) serta melihat daftar kode jenis
 * katalog komunitas yang belum memiliki Panduan tayang. Seluruh layar memakai Pengurus 1.0 section 26
 * (PengetahuanKelolaStaf1); tampilan lama (KelolaPengetahuanLama + ArticleEditor) sudah dihapus dari rute ini.
 * Peran aktif selain Petugas/Pengurus hanya melihat keterangan "Khusus Pengurus" bergaya 1.0.
 */
export default function KelolaPengetahuanPage() {
  const router = useRouter();
  const { membership } = useActiveMembership();
  if (membership?.role === 'PETUGAS' || membership?.role === 'PENGURUS') return <PengetahuanKelolaStaf1 />;
  return (
    <div>
      <AppBarDetail1 judul="Kelola Pengetahuan" onKembali={() => router.push('/app/pengetahuan')} />
      <div className="px-5 pb-8 pt-1">
        <KeadaanKosong1
          besar
          ikon={<BookOpen className="h-8 w-8 text-daun-600" aria-hidden="true" />}
          judul="Khusus Pengurus"
          keterangan="Hanya Pengurus komunitas yang dapat menulis dan mengelola konten Pengetahuan."
        />
      </div>
    </div>
  );
}
