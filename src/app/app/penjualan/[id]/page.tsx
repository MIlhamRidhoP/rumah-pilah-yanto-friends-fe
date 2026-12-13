'use client';

import { useParams } from 'next/navigation';
import { DetailPenjualan1 } from '@/components/staf-1/penjualan-detail';

/** Detail penjualan dan Batal penjualan (Pengurus 1.0 frame 115625, 118011). */
export default function DetailPenjualanPage() {
  const params = useParams<{ id: string }>();
  return <DetailPenjualan1 saleId={params.id} />;
}
