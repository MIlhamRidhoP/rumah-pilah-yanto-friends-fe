'use client';

import { useParams } from 'next/navigation';
import { ProdukFormStaf1 } from '@/components/staf-1/pasar-produk';

/** Ubah produk Pengurus 1.0 (frame 126023). */
export default function UbahProdukPage() {
  const params = useParams<{ id: string }>();
  return <ProdukFormStaf1 id={params.id} />;
}
