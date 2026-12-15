import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import { Providers } from './providers';
import { WarnaBilahSistem } from '@/components/sistem-1/warna-bilah-sistem';
import { SinkronTema } from '@/hooks/use-tema';
import { SKRIP_TEMA_AWAL } from '@/lib/tema';
import './globals.css';

// Inter untuk tema 1.0: hanya menyediakan variabel CSS; font bawaan halaman lama tidak berubah.
const interR1 = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-r1-inter'
});

export const metadata: Metadata = {
  title: 'RumahPilah',
  description: 'Kelola sampah, kelola komunitas, kelola dampak dari komunitas Anda untuk semua.',
  manifest: '/manifest.json',
  // Ikon PWA 1.0 (HANDOFF 02 bagian 6): favicon 32/16 dan apple-touch-icon 180 dari backup-desain/aset.
  icons: {
    icon: [
      { url: '/icons/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icons/favicon-16.png', sizes: '16x16', type: 'image/png' }
    ],
    apple: [{ url: '/icons/apple-touch-icon-180.png', sizes: '180x180', type: 'image/png' }]
  }
};

export const viewport: Viewport = {
  // Awal hutan/900 (warna atas Splash dan hero Auth); sesudah tampil, WarnaBilahSistem menyesuaikan dengan layar.
  themeColor: '#0A4029',
  width: 'device-width',
  // A26 (WCAG 1.4.4): zoom tidak dimatikan; pengguna boleh memperbesar halaman.
  initialScale: 1,
  // Edge-to-edge: halaman digambar sampai belakang bilah gestur HP; bilah bawah memberi ruang lewat env(safe-area-inset-bottom).
  viewportFit: 'cover'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: skrip tema awal menambah kelas `dark` sebelum React menghidrasi.
    <html lang="id" className={interR1.variable} suppressHydrationWarning>
      <head>
        {/* Mode gelap 1.0: pasang kelas `dark` sebelum halaman dilukis agar tidak berkedip terang. */}
        <script dangerouslySetInnerHTML={{ __html: SKRIP_TEMA_AWAL }} />
      </head>
      <body>
        <Providers>{children}</Providers>
        <WarnaBilahSistem />
        <SinkronTema />
      </body>
    </html>
  );
}
