import Image from 'next/image';
import Link from 'next/link';
import { Tema1 } from '@/components/tema-1/tema-1';

/**
 * Halaman publik di luar /app: tanpa nav aplikasi dan tanpa login. Auth 1.0 / Pengetahuan publik: kepala hutan/900 tinggi 64
 * (logo Ubin 32 + tombol Limau "Masuk"), latar krem/50, satu kolom terpusat maksimum 448.
 */
export default function PublicKnowledgeLayout({ children }: { children: React.ReactNode }) {
  return (
    <Tema1 className="min-h-screen bg-krem-50">
      <div className="mx-auto min-h-screen w-full max-w-md">
        <header className="flex h-16 items-center justify-between bg-hutan-900 px-4 py-2.5">
          <Link href="/pengetahuan" className="flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-limau-400">
            <Image src="/images/rumahpilah-ubin-krem.svg" alt="" width={32} height={32} className="h-8 w-8 shrink-0" />
            <span className="text-base font-bold text-white">RumahPilah</span>
          </Link>
          <Link
            href="/login"
            className="inline-flex h-11 items-center justify-center rounded-full bg-limau-400 px-7 text-[15px] font-bold text-hutan-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            Masuk
          </Link>
        </header>
        <main>{children}</main>
      </div>
    </Tema1>
  );
}
