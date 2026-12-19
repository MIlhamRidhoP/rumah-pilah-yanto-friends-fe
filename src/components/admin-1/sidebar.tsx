import * as React from 'react';
import Link from 'next/link';
import { ChevronDown, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ItemNavigasi {
  href: string;
  label: string;
  ikon: LucideIcon;
  /** Hitungan antrean; tidak tampil bila kosong atau 0. */
  hitungan?: number;
  aktif?: boolean;
}

export interface KelompokNavigasi {
  judul?: string;
  item: ItemNavigasi[];
}

/** Item menu (node 249156 Aktif, 249170 Biasa): 256x44, radius 12, padding x 12, gap 12, ikon 24. */
export function ItemMenu({ href, label, ikon: Ikon, hitungan, aktif }: ItemNavigasi) {
  return (
    <Link
      href={href}
      aria-current={aktif ? 'page' : undefined}
      className={cn(
        'flex h-11 w-full items-center gap-3 rounded-r1-12 px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-limau-400',
        aktif ? 'bg-limau-400 font-semibold text-limau-900' : 'font-medium text-white hover:bg-white/10'
      )}
    >
      <Ikon className="h-6 w-6 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {hitungan ? (
        <span
          className="flex h-6 min-w-6 items-center justify-center rounded-r1-12 bg-kuning-300 px-2 text-xs font-bold text-hutan-900"
          aria-label={`${hitungan} menunggu`}
        >
          {hitungan}
        </span>
      ) : null}
    </Link>
  );
}

export interface SidebarProps {
  /** Nama merek dan peran di kepala sidebar (node 248592). */
  merek: { nama: string; peran: string };
  kelompok: KelompokNavigasi[];
  /** Pemilih wilayah (node 248601), opsional: berisi nama dan keterangan dari data. */
  wilayah?: { judul: string; keterangan?: string; onKlik?: () => void };
  /** Slot kredit "Didukung oleh" (node 248749); isi logo diberikan pemanggil. */
  kredit?: React.ReactNode;
  labelNavigasi?: string;
  className?: string;
}

function TeksWilayah({ judul, keterangan }: { judul: string; keterangan?: string }) {
  return (
    <span className="min-w-0">
      <span className="block truncate text-sm font-semibold text-white">{judul}</span>
      {keterangan ? <span className="block truncate text-xs text-white">{keterangan}</span> : null}
    </span>
  );
}

/** Sidebar Admin 1.0 (node 248589): lebar 280, gradasi hutan/900 ke hutan/700, radius 28, padding 24/12, gap 14. */
export function Sidebar({ merek, kelompok, wilayah, kredit, labelNavigasi = 'Navigasi utama', className }: SidebarProps) {
  return (
    <aside
      className={cn(
        'flex w-[280px] shrink-0 flex-col gap-[14px] overflow-y-auto [scrollbar-color:rgba(255,255,255,0.35)_transparent] [scrollbar-width:thin] [&>*]:shrink-0 rounded-r1-28 bg-gradient-to-b from-hutan-900 to-hutan-700 px-3 py-6 text-white',
        className
      )}
    >
      <div className="flex h-11 items-center gap-3 px-2">
        {/* 14 Des (temuan pemilik): logo sama dengan kepala halaman auth (rumahpilah-ubin-krem.svg), bukan ikon daun. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/rumahpilah-ubin-krem.svg" alt="" width={36} height={36} className="h-9 w-9 shrink-0" />
        <div className="min-w-0">
          <p className="text-lg font-bold leading-[22px] text-white">{merek.nama}</p>
          <p className="text-xs font-medium text-hutan-100">{merek.peran}</p>
        </div>
      </div>
      <div className="h-px bg-white/10" aria-hidden="true" />
      {wilayah ? (
        wilayah.onKlik ? (
          <button
            type="button"
            onClick={wilayah.onKlik}
            className="flex h-[52px] w-full items-center justify-between gap-2 rounded-r1-12 bg-hutan-700 px-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-limau-400"
          >
            <TeksWilayah {...wilayah} />
            <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        ) : (
          // Tanpa aksi pemilih: tampil sebagai info saja (tanpa panah) agar tidak tampak bisa diklik.
          <div className="flex h-[52px] w-full items-center rounded-r1-12 bg-hutan-700 px-3">
            <TeksWilayah {...wilayah} />
          </div>
        )
      ) : null}
      <nav aria-label={labelNavigasi} className="flex flex-col gap-[14px]">
        {kelompok.map((k, i) => (
          <React.Fragment key={k.judul ?? i}>
            {i > 0 ? <div className="h-px bg-white/10" aria-hidden="true" /> : null}
            <div className="flex flex-col gap-0.5">
              {k.judul ? <p className="px-3 pb-1 text-xs font-semibold uppercase text-hutan-100">{k.judul}</p> : null}
              {k.item.map((it) => (
                <ItemMenu key={it.href} {...it} />
              ))}
            </div>
          </React.Fragment>
        ))}
      </nav>
      {kredit ? (
        <div className="mt-auto flex flex-col gap-[10px] px-4 pb-2 pt-4">
          <div className="h-px bg-white/10" aria-hidden="true" />
          <p className="text-xs font-medium text-white">Didukung oleh</p>
          {kredit}
        </div>
      ) : null}
    </aside>
  );
}

/** Satu ikon di rel (node "Rel Dasbor" dst.): 48x48, radius 12, ikon 24. Titik kuning bila ada hitungan. */
function ItemRel({ href, label, ikon: Ikon, hitungan, aktif }: ItemNavigasi) {
  return (
    <Link
      href={href}
      aria-current={aktif ? 'page' : undefined}
      aria-label={hitungan ? `${label}, ${hitungan} menunggu` : label}
      title={label}
      className={cn(
        'relative flex h-12 w-12 shrink-0 items-center justify-center rounded-r1-12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-limau-400',
        aktif ? 'bg-limau-400 text-limau-900' : 'text-white hover:bg-white/10'
      )}
    >
      <Ikon className="h-6 w-6" aria-hidden="true" />
      {hitungan ? <span className="absolute right-[8px] top-[8px] h-[9px] w-[9px] rounded-full bg-kuning-300" aria-hidden="true" /> : null}
    </Link>
  );
}

/**
 * Rel ikon tablet (komponen 261777, "Admin / Rel ikon 72"): lebar 72, hutan/900, radius 28, padding 16/12, gap 8. Tombol menu 48
 * (hutan/700, tiga garis) membuka laci; pemisah 40 antar kelompok; ikon dibuat dari kelompok yang sama dengan Sidebar (label lewat
 * aria-label dan title). Pengaturan di dasar.
 */
export function RelIkon({ kelompok, onBukaLaci, labelNavigasi = 'Navigasi ringkas', className }: { kelompok: KelompokNavigasi[]; onBukaLaci: () => void; labelNavigasi?: string; className?: string }) {
  const terakhir = kelompok[kelompok.length - 1];
  const tengah = kelompok.slice(0, -1);
  return (
    <aside className={cn('no-scrollbar flex w-[72px] shrink-0 flex-col items-center gap-2 overflow-y-auto rounded-r1-28 bg-hutan-900 px-3 py-4 text-white', className)}>
      <button
        type="button"
        onClick={onBukaLaci}
        aria-label="Buka menu"
        aria-haspopup="dialog"
        className="flex h-12 w-12 shrink-0 flex-col items-center justify-center gap-[5px] rounded-r1-12 bg-hutan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-limau-400"
      >
        {[0, 1, 2].map((i) => (
          <span key={i} className="h-0.5 w-5 bg-white" aria-hidden="true" />
        ))}
      </button>
      <nav aria-label={labelNavigasi} className="flex min-h-0 flex-1 flex-col items-center gap-2">
        <div className="h-px w-10 bg-hutan-700" aria-hidden="true" />
        {tengah.map((k, i) => (
          <React.Fragment key={k.judul ?? i}>
            {i > 0 ? <div className="h-px w-10 bg-hutan-700" aria-hidden="true" /> : null}
            {k.item.map((it) => (
              <ItemRel key={it.href} {...it} />
            ))}
          </React.Fragment>
        ))}
        <div className="flex-1" />
        {terakhir ? terakhir.item.map((it) => <ItemRel key={it.href} {...it} />) : null}
      </nav>
    </aside>
  );
}
