'use client';

import { useRouter } from 'next/navigation';
import { Users } from 'lucide-react';
import { AppBarDetail1 } from '@/components/anggota-1/umum';
import { KeadaanKosong1, Tombol1 } from '@/components/pwa-1/elemen';

/** Tampil menggantikan isi fitur bila pengguna belum punya keanggotaan komunitas aktif. Bergaya 1.0 (AppBarDetail1, KeadaanKosong1, Tombol1). */
export function NoKomunitasNotice({ title }: { title: string }) {
  const router = useRouter();
  return (
    <div>
      <AppBarDetail1 judul={title} onKembali={() => router.push('/app')} />
      <div className="px-5 pb-8 pt-1">
        <KeadaanKosong1
          besar
          ikon={<Users className="h-8 w-8 text-daun-600" aria-hidden="true" />}
          judul="Anda belum tergabung di komunitas manapun"
          keterangan="Gabung ke komunitas dulu untuk bisa menyetor sampah dan menukar poin."
          aksi={<Tombol1 onClick={() => router.push('/app/gabung-komunitas')}>Cari dan Gabung Komunitas</Tombol1>}
        />
      </div>
    </div>
  );
}
