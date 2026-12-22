'use client';

import { useParams, useRouter } from 'next/navigation';
import { AppBarDetail1 } from '@/components/anggota-1/umum';
import { KeadaanKosong1 } from '@/components/pwa-1/elemen';
import { useDaftarAnggota } from '@/components/staf-1/anggota';
import { ProfilAnggotaStaf1 } from '@/components/staf-1/profil-anggota';
import { useActiveMembership } from '@/hooks/use-active-membership';

function KosongProfil1({ judul, keterangan }: { judul: string; keterangan: string }) {
  const router = useRouter();
  return (
    <div>
      <AppBarDetail1 judul="Profil Anggota" onKembali={() => router.push('/app/anggota')} />
      <div className="px-5 pb-8 pt-1">
        <KeadaanKosong1 besar judul={judul} keterangan={keterangan} />
      </div>
    </div>
  );
}

/**
 * Profil anggota: PETUGAS dan PENGURUS yang membuka anggota komunitasnya memakai tampilan staf 1.0 (Petugas 1.0 Detail 42001, Pengurus 1.0 Profil 98270).
 * Tampilan lama (profil peringkat publik, tabungan baca-saja, Catat Penarikan) dihapus: tidak ada tautan dari layar 1.0 mana pun ke profil anggota
 * selain daftar Anggota staf, dan Catat Penarikan Pengurus ada di /app/pendataan/penarikan.
 */
export default function AnggotaProfilePage() {
  const params = useParams<{ id: string }>();
  const { membership } = useActiveMembership();
  const staf = membership?.role === 'PETUGAS' || membership?.role === 'PENGURUS';
  // T7: hanya staf yang membaca daftar anggota (Anggota biasa ditolak BE 403).
  const daftar = useDaftarAnggota(staf);
  if (!staf) return <KosongProfil1 judul="Khusus Petugas dan Pengurus" keterangan="Profil anggota hanya bisa dibuka oleh Petugas dan Pengurus komunitas." />;
  if (daftar.isLoading) return <p className="p-6 text-center text-sm text-tinta-500">Memuat profil anggota...</p>;
  const ada = (daftar.data?.items ?? []).some((b) => b.id === params.id);
  return ada ? <ProfilAnggotaStaf1 /> : <KosongProfil1 judul="Anggota tidak ditemukan" keterangan="Anggota ini tidak ada di komunitas Anda, atau sudah dikeluarkan." />;
}
