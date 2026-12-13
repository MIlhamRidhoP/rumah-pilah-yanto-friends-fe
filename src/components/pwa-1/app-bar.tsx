import Link from 'next/link';
import { Bell } from 'lucide-react';

/** AppBar / Tab utama (node 34022, 38034, 41333): tinggi 76, krem/50, padding 16/20/12/20, judul 22/700 (tinggi 27), subjudul 12/400 (tinggi 15), jarak 2. */
export function AppBarTabUtama1({ judul, subjudul }: { judul: string; subjudul?: string }) {
  return (
    <header className="flex h-[76px] items-center justify-between bg-krem-50 px-5 pb-3 pt-4">
      <div className="flex min-w-0 flex-col gap-0.5">
        <h1 className="text-[22px] font-bold leading-[27px] text-tinta-900">{judul}</h1>
        {subjudul ? <p className="truncate text-xs leading-[15px] text-tinta-500">{subjudul}</p> : null}
      </div>
    </header>
  );
}

/** AppBar / Antrean (node 93263): tinggi 76, judul 24/700, lonceng 44 putih bergaris pasir/200. */
export function AppBarAntrean1({ judul }: { judul: string }) {
  return (
    <header className="flex items-center justify-between bg-krem-50 px-5 pb-3 pt-4">
      <h1 className="text-2xl font-bold leading-[29px] text-tinta-900">{judul}</h1>
      <Link
        href="/app/notifikasi"
        aria-label="Notifikasi"
        className="flex h-11 w-11 items-center justify-center rounded-full border border-pasir-200 bg-kartu text-tinta-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
      >
        <Bell className="h-6 w-6" aria-hidden="true" />
      </Link>
    </header>
  );
}
