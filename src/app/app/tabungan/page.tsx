'use client';

import { Suspense } from 'react';
import { NoKomunitasNotice } from '@/components/app-shell/no-komunitas-notice';
import { TabunganAnggota1 } from '@/components/anggota-1/tabungan';
import { useTanpaKomunitas } from '@/hooks/use-active-membership';

/** Semua peran memakai Tabungan 1.0 (frame 20931 dan lainnya). Antrean pencairan dan penukaran hadiah staf ada di Antrean Pengurus 1.0 dan beranda Pengurus. */
function TabunganContent() {
  const tanpaKomunitas = useTanpaKomunitas();
  // Audit (React #310): akun tanpa keanggotaan aktif (mis. baru dikeluarkan, lewat /app/saldo atau tautan lama) langsung ke layar "belum tergabung",
  // sebelum komponen berstatus (tab, query tabungan) dipasang, agar jumlah hook tidak berubah di tengah transisi sesi.
  if (tanpaKomunitas) return <NoKomunitasNotice title="Tabungan" />;
  return <TabunganAnggota1 />;
}

export default function TabunganPage() {
  return (
    <Suspense fallback={null}>
      <TabunganContent />
    </Suspense>
  );
}
