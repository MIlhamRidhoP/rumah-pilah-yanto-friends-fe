const withPWA = require('@ducanh2912/next-pwa').default({
  dest: 'public',
  disable: process.env.NODE_ENV === 'development',
  register: true,
  // Offline 1.0 (frame 71039): navigasi dokumen yang gagal karena tidak ada jaringan dijawab halaman /~offline.
  fallbacks: { document: '/~offline' },
  workboxOptions: {
    skipWaiting: true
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
