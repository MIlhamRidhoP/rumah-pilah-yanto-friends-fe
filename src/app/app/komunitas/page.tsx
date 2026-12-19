'use client';

import { Suspense } from 'react';
import { KomunitasAnggota1 } from '@/components/anggota-1/komunitas';
import { KeadaanKosong1 } from '@/components/pwa-1/elemen';
import { useTanpaKomunitas } from '@/hooks/use-active-membership';

/** Semua peran memakai Komunitas 1.0 (frame 21452); Petugas lihat saja (tanpa Buat post). */
function KomunitasContent() {
  const tanpaKomunitas = useTanpaKomunitas();
  // Audit N12d: anggota yang sudah dikeluarkan: penjelasan, tanpa memanggil endpoint Feed/Event (403/404).
  if (tanpaKomunitas) {
    return (
      <div className="px-4 pt-4">
        <KeadaanKosong1
          judul="Anda belum tergabung di komunitas"
          keterangan="Feed dan Event hanya tampil untuk anggota komunitas. Bergabung ke komunitas lagi dari Beranda untuk melihat kabar terbaru."
        />
      </div>
    );
  }
  return <KomunitasAnggota1 />;
}

export default function KomunitasPage() {
  return (
    <Suspense fallback={null}>
      <KomunitasContent />
    </Suspense>
  );
}
