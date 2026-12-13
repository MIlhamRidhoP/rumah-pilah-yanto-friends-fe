'use client';

import { LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { logout } from '@/lib/session-end';

/**
 * UR21: di bawah 1024px (lg) layar ini MENGGANTIKAN konsol (layout menyembunyikan konten admin dengan `hidden lg:flex`), jadi konten di
 * belakang tidak bisa difokus, tidak terbaca pembaca layar, dan tidak melebarkan halaman. Admin yang terlanjur masuk di ponsel bisa keluar.
 */
export function DesktopOnlyGuard() {
  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center gap-3 bg-card p-8 text-center lg:hidden">
      <h1 className="font-display text-lg font-extrabold text-ink">Konsol Admin untuk Desktop</h1>
      <p className="max-w-xs text-sm text-muted">
        Buka tautan ini di laptop atau desktop (lebar layar minimal 1024 px) untuk mengakses konsol admin RumahPilah secara penuh.
      </p>
      <Button variant="outline" className="mt-2" onClick={() => void logout('/')}>
        <LogOut className="mr-2 h-4 w-4" />
        Keluar
      </Button>
    </div>
  );
}
