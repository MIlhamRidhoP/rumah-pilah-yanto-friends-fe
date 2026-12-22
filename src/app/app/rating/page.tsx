'use client';

import { useActiveMembership } from '@/hooks/use-active-membership';
import { RatingAnggota1 } from '@/components/anggota-1/profil-rating';
import { LayarTulisDimatikan1 } from '@/components/anggota-1/nonaktif';

/** Semua peran memakai Rating Anggota 1.0 (tampilan lama dihapus). */
export default function RatingPage() {
  const { bacaSaja } = useActiveMembership();
  // Akun nonaktif: memberi/menghapus penilaian adalah aksi tulis (BE 403 MEMBERSHIP_INACTIVE), jadi layar diganti penjelasan.
  if (bacaSaja) return <LayarTulisDimatikan1 judul="Beri Penilaian" />;
  return <RatingAnggota1 />;
}
