// Permintaan API membawa token/data akun: jangan pernah disimpan di Cache Storage (data akun bisa bocor ke akun berikutnya di perangkat yang sama).
// Origin API diambil saat build dari NEXT_PUBLIC_API_URL; bila kosong, hanya rute same-origin /api/ yang dicakup.
const apiUrl = process.env.NEXT_PUBLIC_API_URL;
let apiOrigin = null;
try {
  if (apiUrl) apiOrigin = new URL(apiUrl).origin;
} catch {
  apiOrigin = null;
}
const networkOnly = { handler: 'NetworkOnly' };

const withPWA = require('@ducanh2912/next-pwa').default({
  dest: 'public',
  disable: process.env.NODE_ENV === 'development',
  register: true,
  // Offline 1.0 (frame 71039): navigasi dokumen yang gagal karena tidak ada jaringan dijawab halaman /~offline.
  fallbacks: { document: '/~offline' },
  workboxOptions: {
    skipWaiting: true,
    // Aturan ini dicocokkan lebih dulu daripada aturan bawaan next-pwa (yang men-cache GET lintas-origin, termasuk API).
    // Aset statis, font, gambar, dan halaman offline tetap memakai strategi bawaan.
    runtimeCaching: [
      {
        urlPattern: ({ url, sameOrigin }) => (sameOrigin && url.pathname.startsWith('/api/')) || (apiOrigin !== null && url.origin === apiOrigin),
        ...networkOnly
      }
    ]
  }
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@green-community/types'],
  // Halaman lama /app/profil sudah dihapus; tautan atau bookmark lama dialihkan ke Pengaturan komunitas 1.0.
  async redirects() {
    return [{ source: '/app/profil', destination: '/app/kelola/pengaturan', permanent: false }];
  },
  images: {
    remotePatterns: [
      { protocol: 'http', hostname: 'localhost' },
      { protocol: 'https', hostname: '**' }
    ]
  }
};

module.exports = withPWA(nextConfig);
