import type { Metadata } from 'next';
import Link from 'next/link';
import { Compass } from 'lucide-react';

export const metadata: Metadata = { title: 'Halaman tidak ditemukan · RumahPilah' };

/** A14: halaman 404 bergaya aplikasi (sebelumnya bawaan Next.js: hitam, berbahasa Inggris, tanpa tautan kembali). */
export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-brand-gradient-soft px-4 py-10">
      <div className="w-full max-w-[420px] overflow-hidden rounded-[28px] border border-border bg-card shadow-r1-halaman">
        <div className="relative overflow-hidden rounded-b-[40px] bg-brand-gradient px-6 pb-10 pt-8 text-white">
          <div className="flex h-12 w-12 items-center justify-center rounded-full border border-white/30 bg-white/15">
            <Compass className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="mt-5 text-[12px] font-bold uppercase tracking-[0.6px] text-white/80">Galat 404</p>
          <h1 className="mt-1 font-display text-[26px] font-extrabold leading-tight">Halaman tidak ditemukan</h1>
          <p className="mt-2 text-[14px] text-white/90">Alamat yang Anda buka tidak ada, sudah dipindahkan, atau salah ketik.</p>
        </div>
        <div className="flex flex-col gap-3 px-6 py-6">
          <Link
            href="/"
            className="inline-flex h-[50px] w-full items-center justify-center rounded-[16px] bg-brand-gradient text-[15px] font-bold text-white transition-opacity hover:opacity-95"
          >
            Kembali ke beranda
          </Link>
          <Link
            href="/pengetahuan"
            className="inline-flex h-[48px] w-full items-center justify-center rounded-[16px] border-[1.5px] border-primary/20 bg-primary-50 text-[14.5px] font-bold text-primary transition-colors hover:bg-primary-50/70"
          >
            Lihat Pengetahuan
          </Link>
        </div>
      </div>
    </main>
  );
}
