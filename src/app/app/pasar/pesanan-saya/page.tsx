'use client';

import { PesananSaya1 } from '@/components/anggota-1/pesanan-saya';

/** Pesanan produk saya untuk anggota pemilik produk (BE 7719615: GET /market/me/owner-orders). Tanpa useSearchParams, jadi tidak perlu Suspense. */
export default function PesananSayaPage() {
  return <PesananSaya1 />;
}
