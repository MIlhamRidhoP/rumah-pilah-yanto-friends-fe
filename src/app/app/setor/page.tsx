'use client';

import { useActiveMembership } from '@/hooks/use-active-membership';
import { SetorAnggota1 } from '@/components/anggota-1/setor';
import { LayarTulisDimatikan1 } from '@/components/anggota-1/nonaktif';

/** Semua peran memakai Setor Anggota 1.0 (tampilan lama dihapus). */
function SetorSampahPageIsi() {
  return <SetorAnggota1 />;
}

/** Mode baca-saja (anggota nonaktif): halaman tulis diganti keterangan. Pembungkus ini menjaga jumlah hook komponen asli tetap. */
export default function SetorSampahPage() {
  const { bacaSaja } = useActiveMembership();
  return bacaSaja ? <LayarTulisDimatikan1 judul="Setor Sampah" /> : <SetorSampahPageIsi />;
}
