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
  // Bawaan next-pwa memuat ulang seluruh halaman setiap koneksi kembali, sehingga isian form yang belum tersimpan hilang di lapangan
  // (sinyal putus-nyambung). React Query sudah mengambil ulang data saat online; halaman /~offline memuat ulang dirinya sendiri.
  reloadOnOnline: false,
  // Offline 1.0 (frame 71039): navigasi dokumen yang gagal karena tidak ada jaringan dijawab halaman /~offline.
  fallbacks: { document: '/~offline' },
  workboxOptions: {
    skipWaiting: true,
    // runtimeCaching kustom MENGGANTIKAN seluruh aturan bawaan next-pwa (bukan menambah), dan Workbox memakai aturan pertama yang cocok.
    // Karena itu aset statis ditulis eksplisit di bawah. Bawaan next-pwa sengaja tidak dipakai (extendDefaultRuntimeCaching): aturan
    // penangkap-semua bawaannya men-cache jawaban RSC/data /app dan GET lintas-origin (termasuk API) yang memuat data akun.
    // Urutan penting: aturan NetworkOnly (data akun/pengguna) harus di atas aturan aset.
    runtimeCaching: [
      // API (same-origin /api/ dan origin API dari NEXT_PUBLIC_API_URL): membawa token/data akun.
      // PENTING: fungsi urlPattern disalin sebagai TEKS ke sw.js, jadi tidak boleh memakai variabel dari berkas ini
      // (dulu `apiOrigin` di sini menjadi ReferenceError di service worker: router berhenti, semua aturan di bawah
      // dan fallback /~offline tidak pernah jalan; audit N2). Origin API lintas-origin ditulis sebagai RegExp di bawah.
      {
        urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/api/'),
        ...networkOnly
      },
      ...(apiOrigin !== null
        ? [{ urlPattern: new RegExp('^' + apiOrigin.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '/'), ...networkOnly }]
        : []),
      // Permintaan RSC/data Next.js (`?_rsc=` atau header RSC) berisi data halaman akun: tidak di-cache.
      {
        urlPattern: ({ request, url }) => url.searchParams.has('_rsc') || request.headers.get('RSC') === '1',
        ...networkOnly
      },
      // Unggahan pengguna (foto produk, bukti setoran, avatar) adalah data pengguna: tidak di-cache.
      {
        urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/uploads/'),
        ...networkOnly
      },
      // Unggahan pengguna yang lewat pengoptimal gambar (/_next/image?url=.../uploads/...) sama saja: tidak di-cache.
      {
        urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/_next/image') && (url.searchParams.get('url') ?? '').includes('/uploads/'),
        ...networkOnly
      },
      // Navigasi dokumen ke /app/* dan /admin/*: tanpa aturan ini tidak ada rute yang cocok, sehingga penangkap galat
      // `fallbacks.document` tidak pernah dipanggil dan peramban menampilkan galat jaringan. NetworkOnly (tanpa cache halaman:
      // halaman berisi data akun); bila gagal karena offline, penangkap galat menjawab /~offline (audit N2).
      // Halaman /~offline dan chunk JS-nya sudah di-precache oleh next-pwa (ada di daftar precache sw.js), jadi tampil tanpa jaringan.
      {
        urlPattern: ({ request, url, sameOrigin }) => sameOrigin && request.mode === 'navigate' && (url.pathname.startsWith('/app') || url.pathname.startsWith('/admin')),
        ...networkOnly,
        // Akar masalah N2: next-pwa (buildWorkers/resolveWorkboxPlugin) hanya memasang penangkap galat `fallbacks.document` (handlerDidError) pada aturan
        // yang PUNYA `options`; aturan tanpa `options` dilewati, sehingga navigasi offline tidak pernah jatuh ke /~offline. `options: {}` memicu pemasangannya.
        options: {}
      },
      // Aset build ber-hash (JS, CSS, font bawaan next/font di /_next/static/media): tidak berubah per URL, aman CacheFirst.
      {
        urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/_next/static/'),
        handler: 'CacheFirst',
        options: { cacheName: 'next-static-assets', expiration: { maxEntries: 256, maxAgeSeconds: 365 * 24 * 60 * 60 } }
      },
      // Font statis.
      {
        urlPattern: ({ url, sameOrigin }) => sameOrigin && /\.(?:woff2?|ttf|otf|eot)$/i.test(url.pathname),
        handler: 'CacheFirst',
        options: { cacheName: 'static-fonts', expiration: { maxEntries: 16, maxAgeSeconds: 365 * 24 * 60 * 60 } }
      },
      // Gambar hasil optimasi Next dan gambar statis aplikasi (bukan unggahan pengguna; /uploads sudah ditangani di atas).
      {
        urlPattern: ({ url, sameOrigin }) => sameOrigin && (url.pathname.startsWith('/_next/image') || /\.(?:png|jpe?g|gif|svg|webp|avif|ico)$/i.test(url.pathname)),
        handler: 'StaleWhileRevalidate',
        options: { cacheName: 'static-images', expiration: { maxEntries: 96, maxAgeSeconds: 30 * 24 * 60 * 60 } }
      },
      // Ikon aplikasi dan manifest PWA.
      {
        urlPattern: ({ url, sameOrigin }) => sameOrigin && (url.pathname.startsWith('/icons/') || url.pathname === '/manifest.json'),
        handler: 'StaleWhileRevalidate',
        options: { cacheName: 'pwa-meta', expiration: { maxEntries: 32, maxAgeSeconds: 7 * 24 * 60 * 60 } }
      }
    ]
  }
});

// Header keamanan untuk semua jawaban FE.
const headerKeamanan = [
  // Situs lain tidak boleh menampilkan aplikasi ini di dalam bingkai (clickjacking). X-Frame-Options untuk peramban lama.
  // script-src, style-src, img-src, dan connect-src belum dibatasi: skrip sebaris Next.js memerlukan nonce per permintaan.
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'" },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  // Jangan diganti 'no-referrer': server ubin OpenStreetMap (peta komunitas) mewajibkan Referer.
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // Kamera dipakai pindai QR, lokasi dipakai profil komunitas.
  { key: 'Permissions-Policy', value: 'camera=(self), geolocation=(self), microphone=(), payment=(), usb=()' },
  // Peramban hanya mematuhi HSTS lewat HTTPS, jadi pengembangan di http://localhost tidak terpengaruh.
  { key: 'Strict-Transport-Security', value: 'max-age=15552000' }
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: headerKeamanan }];
  },
  transpilePackages: ['@green-community/types'],
  // Halaman lama /app/profil sudah dihapus; tautan atau bookmark lama dialihkan ke Pengaturan komunitas 1.0.
  async redirects() {
    // Rute lama Saldo dan Hub juga dialihkan di tingkat HTTP (bukan redirect() di komponen server): pada build produksi, redirect() dari halaman statis
    // membuat App Router gagal dihidrasi (React #310 di useMemo createInitialRouterState) untuk akun tanpa komunitas. Redirect HTTP tidak merender apa pun.
    return [
      { source: '/app/profil', destination: '/app/kelola/pengaturan', permanent: false },
      { source: '/app/saldo', destination: '/app/tabungan?tab=poin', permanent: false },
      { source: '/app/hub', destination: '/app/pengetahuan', permanent: false },
      { source: '/app/hub/:slug', destination: '/app/pengetahuan/:slug', permanent: false }
    ];
  },
  images: {
    remotePatterns: [
      { protocol: 'http', hostname: 'localhost' },
      { protocol: 'https', hostname: '**' }
    ]
  }
};

module.exports = withPWA(nextConfig);
