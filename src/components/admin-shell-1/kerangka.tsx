'use client';

import { usePathname } from 'next/navigation';
import { AdminSidebar } from '@/components/admin-shell/sidebar';
import { AdminTopbar } from '@/components/admin-shell/topbar';
import { DesktopOnlyGuard } from '@/components/admin-shell/desktop-guard';
import { SessionRefresher } from '@/components/app-shell/session-refresher';
import { Shell1 } from './shell-1';
import { pakaiShell1 } from './rute-1';

/** Memilih shell berdasar rute: shell 1.0 untuk rute yang sudah dimigrasi (rute-1.ts), shell lama untuk sisanya (markup lama, tanpa perubahan). */
export function KerangkaAdmin({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  if (pakaiShell1(pathname)) {
    return (
      <div className="min-h-screen bg-hutan-900">
        <DesktopOnlyGuard />
        <SessionRefresher />
        {/* Sama seperti shell lama: di bawah lg konsol tidak dirender tampil, guard yang tampil. */}
        <Shell1>{children}</Shell1>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-surface">
      <DesktopOnlyGuard />
      <SessionRefresher />
      {/* UR21: di bawah lg konsol tidak dirender tampil (guard menggantikannya), jadi tidak fokusabel dan tidak melebarkan halaman. */}
      <div className="hidden min-w-0 flex-1 lg:flex">
        <AdminSidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <AdminTopbar />
          <main className="flex-1 overflow-y-auto p-6">{children}</main>
        </div>
      </div>
    </div>
  );
}
