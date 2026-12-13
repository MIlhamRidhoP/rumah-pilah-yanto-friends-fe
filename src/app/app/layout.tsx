import { CentangSuksesHost1 } from '@/components/pwa-1/centang-sukses';
import { KerangkaPwa } from '@/components/pwa-1/kerangka';
import { SpandukPasang1 } from '@/components/pwa-1/pasang';
import { SessionRefresher } from '@/components/app-shell/session-refresher';
import { ActiveMembershipProvider } from '@/hooks/use-active-membership';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <ActiveMembershipProvider>
      <SessionRefresher />
      <CentangSuksesHost1 />
      {/* UG19: ruang bawah melebihi bottom-nav (72px) + FAB yang menonjol 22px, agar tombol terbawah tidak tertutup FAB. */}
      {/* KerangkaPwa memilih shell per rute: shell 1.0 hanya untuk rute yang dimigrasi (components/pwa-1/rute-1.ts), sisanya markup lama. */}
      <KerangkaPwa>{children}</KerangkaPwa>
      {/* Spanduk pasang ke layar utama: hanya tampil di Beranda (/app), sekali (Auth 1.0 node 71782). */}
      <SpandukPasang1 />
    </ActiveMembershipProvider>
  );
}
