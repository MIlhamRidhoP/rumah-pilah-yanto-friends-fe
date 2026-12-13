import { LayarOffline1 } from '@/components/pwa-1/offline';

export const metadata = { title: 'Tidak ada koneksi · RumahPilah' };

/** Halaman cadangan service worker (next-pwa `fallbacks.document`): tampil saat membuka halaman tanpa jaringan. */
export default function OfflinePage() {
  return <LayarOffline1 />;
}
