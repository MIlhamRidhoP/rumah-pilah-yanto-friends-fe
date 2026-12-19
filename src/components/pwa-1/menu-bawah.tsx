'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChartColumn, Check, History, Home, Inbox, LayoutDashboard, Recycle, ShoppingBag, SquarePen, Users } from 'lucide-react';
import { cn } from '@/lib/utils';

export type PeranMenu1 = 'PETUGAS' | 'PENGURUS' | 'ANGGOTA';

interface ItemMenu {
  label: string;
  href: string;
  ikon: typeof Home;
  /** Hitungan lencana merah (Antrean): hanya tampil bila > 0. */
  lencana?: number;
  /** Awalan rute lain yang juga menyalakan tab ini (mis. Komunitas = Feed dan Event). */
  cocok?: string[];
  /** Awalan rute yang tidak menyalakan tab ini walau cocok dengan `cocok` (layar "Lihat semua" Antrean Pengurus berada di bawah /app/kelola). */
  kecuali?: string[];
}

/*
 * Menu bawah 1.0. PETUGAS = "Menu staf" (Home, Verifikasi, Catat, Rekap, Lainnya); PENGURUS = "Menu bawah / Pengurus" (Home, Antrean, Catat, Rekap, Lainnya).
 * Rute: Home /app; Verifikasi (Petugas) /app/verifikasi, Antrean (Pengurus) /app/antrean; Catat = FAB sama dengan menu lama (PETUGAS /app/scan-qr, PENGURUS /app/pendataan);
 * Rekap /app/rekap; Lainnya: PETUGAS /app/lainnya (frame 147709), PENGURUS /app/lainnya (frame 79903).
 */
function itemMenu(peran: PeranMenu1, hitungan: number): { kiri: ItemMenu[]; kanan: ItemMenu[]; fab: { href: string; label: string; ikon: typeof Home } } {
  // Menu bawah / Anggota (BottomNav / Notch FAB, node 18867): Home, Riwayat, FAB Setor, Pasar, Komunitas.
  if (peran === 'ANGGOTA') {
    return {
      kiri: [
        { label: 'Home', href: '/app', ikon: Home, cocok: ['/app/pengetahuan', '/app/faq'] },
        { label: 'Riwayat', href: '/app/riwayat', ikon: History, cocok: ['/app/pasar/pesanan', '/app/rating'] }
      ],
      kanan: [
        { label: 'Pasar', href: '/app/pasar', ikon: ShoppingBag },
        { label: 'Komunitas', href: '/app/komunitas', ikon: Users, cocok: ['/app/feed', '/app/event', '/app/linkage'] }
      ],
      fab: { href: '/app/setor', label: 'Setor', ikon: Recycle }
    };
  }
  return {
    kiri: [
      { label: 'Home', href: '/app', ikon: Home },
      peran === 'PETUGAS'
        ? { label: 'Verifikasi', href: '/app/verifikasi', ikon: Check, lencana: hitungan }
        : {
            label: 'Antrean',
            href: '/app/antrean',
            ikon: Inbox,
            lencana: hitungan,
            // Layar lengkap tiap jenis yang dibuka dari "Lihat semua" Antrean (Pengurus 1.0 section 2).
            cocok: ['/app/verifikasi', '/app/kelola/pencairan', '/app/kelola/bergabung', '/app/pendataan/koreksi/pengajuan']
          }
    ],
    kanan: [
      { label: 'Rekap', href: '/app/rekap', ikon: ChartColumn },
      {
        label: 'Lainnya',
        href: '/app/lainnya',
        ikon: LayoutDashboard,
        kecuali: peran === 'PENGURUS' ? ['/app/kelola/pencairan', '/app/kelola/bergabung'] : undefined,
        // Petugas juga menyalakan Lainnya di rute lihat saja yang dibuka dari menu Lainnya (Feed, Event, Pasar, Hadiah, Pengetahuan, Peringkat, Jelajah).
        cocok: ['/app/anggota', '/app/kelola', '/app/notifikasi', '/app/riwayat', '/app/akun', '/app/pendataan/olahan', '/app/pendataan/statistik', '/app/pendataan/penarikan', ...(peran === 'PETUGAS' ? ['/app/feed', '/app/event', '/app/pasar', '/app/hadiah', '/app/pengetahuan', '/app/peringkat', '/app/linkage'] : [])]
      }
    ],
    fab: { href: peran === 'PETUGAS' ? '/app/scan-qr' : '/app/pendataan', label: 'Catat', ikon: SquarePen }
  };
}

function aktif(pathname: string, item: ItemMenu) {
  if (item.href === '/app') return pathname === '/app' || (item.cocok ?? []).some((h) => pathname === h || pathname.startsWith(`${h}/`));
  // Detail pesanan (frame 20396) menyalakan tab Riwayat, bukan Pasar.
  if (item.href === '/app/pasar' && pathname.startsWith('/app/pasar/pesanan')) return false;
  if ((item.kecuali ?? []).some((h) => pathname === h || pathname.startsWith(`${h}/`))) return false;
  return [item.href, ...(item.cocok ?? [])].some((h) => pathname === h || pathname.startsWith(`${h}/`));
}

/** Menu bawah 1.0 (node 34102 dan 80295): tinggi 84, bar putih radius atas 28, lekukan 84 untuk FAB 60, label 12/700. */
export function MenuBawah1({ peran, hitungan = 0, bacaSaja = false }: { peran: PeranMenu1; hitungan?: number; /** Anggota dinonaktifkan Pengurus: FAB Setor dimatikan (BE menolak tulis 403 MEMBERSHIP_INACTIVE). */ bacaSaja?: boolean }) {
  const pathname = usePathname();
  const { kiri, kanan, fab } = itemMenu(peran, hitungan);
  return (
    <nav aria-label="Menu utama" className="pointer-events-none fixed inset-x-0 bottom-0 z-40 mx-auto h-[calc(84px+env(safe-area-inset-bottom))] max-w-md">
      <div className="pointer-events-auto absolute inset-0">
        {/* Bar putih dengan lekukan krem di tengah (lingkaran 84 di y -34 dari sisi atas bar). */}
        {/* Lekukan tembus (lingkaran 84, pusat 8 px dari sisi atas bar): isi di belakang (mis. bilah aksi) tetap terlihat, seperti node Subtract 145866. */}
        <div aria-hidden="true" className="absolute inset-0" style={{ filter: 'drop-shadow(0 -6px 22px rgba(10, 64, 41, 0.15))' }}>
          <div
            className="h-full w-full rounded-t-r1-28 bg-kartu"
            style={{
              WebkitMaskImage: 'radial-gradient(circle 42px at 50% 8px, transparent 41.5px, #000 42px)',
              maskImage: 'radial-gradient(circle 42px at 50% 8px, transparent 41.5px, #000 42px)'
            }}
          />
        </div>
        <div className="absolute inset-x-0 top-3 flex h-14 items-center justify-between px-3">
          {kiri.map((i) => (
            <TabMenu key={i.label} item={i} aktif={aktif(pathname, i)} />
          ))}
          <div aria-hidden="true" className="h-14 w-[76px]" />
          {kanan.map((i) => (
            <TabMenu key={i.label} item={i} aktif={aktif(pathname, i)} />
          ))}
        </div>
        {bacaSaja ? (
          <span
            role="img"
            aria-label={`${fab.label} tidak tersedia: akun dinonaktifkan Pengurus`}
            className="absolute left-1/2 top-[-22px] flex h-[60px] w-[60px] -translate-x-1/2 items-center justify-center rounded-full bg-krem-200 text-tinta-500"
          >
            <fab.ikon className="h-6 w-6" aria-hidden="true" />
          </span>
        ) : (
          <Link
            href={fab.href}
            aria-label={fab.label}
            className="absolute left-1/2 top-[-22px] flex h-[60px] w-[60px] -translate-x-1/2 items-center justify-center rounded-full bg-gradient-to-b from-hutan-700 to-hutan-900 text-white shadow-r1-fab focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2"
          >
            <fab.ikon className="h-6 w-6" aria-hidden="true" />
          </Link>
        )}
        <span aria-hidden="true" className="absolute left-1/2 top-[62px] -translate-x-1/2 text-xs font-bold text-hutan-700">
          {fab.label}
        </span>
      </div>
    </nav>
  );
}

function TabMenu({ item, aktif: menyala }: { item: ItemMenu; aktif: boolean }) {
  const Ikon = item.ikon;
  const adaLencana = (item.lencana ?? 0) > 0;
  return (
    <Link
      href={item.href}
      aria-current={menyala ? 'page' : undefined}
      aria-label={adaLencana ? `${item.label}, ${item.lencana} menunggu` : item.label}
      className={cn(
        'relative flex h-14 w-[70px] flex-col items-center justify-center gap-1 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
        menyala ? 'font-bold text-hutan-700' : 'font-semibold text-tinta-500'
      )}
    >
      <Ikon className="h-6 w-6" strokeWidth={menyala ? 2.4 : 2} aria-hidden="true" />
      {item.label}
      {adaLencana ? (
        <span
          aria-hidden="true"
          className="absolute right-2 top-0 flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-bahaya-600 px-1 text-[13px] font-bold leading-none text-white"
        >
          {item.lencana! > 99 ? '99+' : item.lencana}
        </span>
      ) : null}
    </Link>
  );
}
