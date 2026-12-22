'use client';

import { useParams } from 'next/navigation';
import { ProdukDetailStaf1, ProdukFormStaf1 } from '@/components/staf-1/pasar-produk';
import { useActiveMembership } from '@/hooks/use-active-membership';

/**
 * Pengurus 1.0 (section 25): `baru` = form Tambah produk (125419), selain itu Detail produk (126534); Ubah produk di `/ubah` (126023).
 * Tampilan lama dihapus; BE tetap hanya mengizinkan Pengurus (peran lain mendapat penolakan dari BE di layar 1.0).
 */
export default function ProdukPage() {
  const params = useParams<{ id: string }>();
  const { membership } = useActiveMembership();
  if (!membership) return null;
  return params.id === 'baru' ? <ProdukFormStaf1 /> : <ProdukDetailStaf1 id={params.id} />;
}
