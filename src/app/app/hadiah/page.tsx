'use client';

import { Suspense, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { HadiahAnggota1 } from '@/components/anggota-1/hadiah';
import Link from 'next/link';
import { Gift } from 'lucide-react';
import { KeadaanKosong1 } from '@/components/pwa-1/elemen';
import { AppBarDetail1 } from '@/components/anggota-1/umum';
import { useActiveMembership, useTanpaKomunitas } from '@/hooks/use-active-membership';

/** Hadiah & Penukaran hanya ada di tampilan Anggota 1.0; Petugas melihat katalog saja (menu Lainnya); Pengurus diarahkan ke Tabungan (tab Poin) yang sudah ada. */
export default function HadiahPage() {
  const { membership, bacaSaja } = useActiveMembership();
  const router = useRouter();
  const tanpaKomunitas = useTanpaKomunitas();
  const bukanAnggota = !!membership && membership.role !== 'ANGGOTA' && membership.role !== 'PETUGAS';
  useEffect(() => {
    if (bukanAnggota) router.replace('/app/tabungan');
  }, [bukanAnggota, router]);
  // T6: akun tanpa komunitas melihat ajakan bergabung, bukan layar kosong.
  if (tanpaKomunitas) {
    return (
      <div>
        <AppBarDetail1 judul="Tukar Poin" onKembali={() => router.push('/app')} />
        <div className="px-5 pb-8 pt-2">
          <KeadaanKosong1
            ikon={<Gift className="h-6 w-6 text-daun-600" />}
            judul="Gabung komunitas dulu"
            keterangan="Hadiah ditawarkan oleh komunitas Anda. Gabung ke sebuah komunitas untuk mengumpulkan poin dan menukarnya."
            aksi={
              <Link href="/app/gabung-komunitas" className="inline-flex h-[52px] w-full items-center justify-center rounded-full bg-daun-600 px-6 text-[15px] font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2">
                Cari & Gabung Komunitas
              </Link>
            }
          />
        </div>
      </div>
    );
  }
  if (membership?.role !== 'ANGGOTA' && membership?.role !== 'PETUGAS') return null;
  return (
    <Suspense fallback={null}>
      <HadiahAnggota1 lihatSaja={membership?.role === 'PETUGAS' || bacaSaja} />
    </Suspense>
  );
}
