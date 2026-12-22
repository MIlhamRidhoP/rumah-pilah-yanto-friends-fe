'use client';

import { SessionProvider, useSession } from 'next-auth/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Toaster } from 'sonner';
import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { AccessChangeNotice } from '@/components/app-shell/access-change-notice';
import { BannerOffline } from '@/components/app-shell/banner-offline';
import { daftarkanQueryClient, endSession, isSessionEnding } from '@/lib/session-end';
import { pasangPagarToastGanda } from '@/lib/toast-dedupe';

pasangPagarToastGanda();

/**
 * When the backend refuses to refresh the session — token invalidated by a role
 * revocation, suspension, password change or plain expiry — NextAuth surfaces it as
 * `session.error`. Give the token one forced retry to ride out a transient network blip
 * (this is a PWA on mobile), then drop to /login instead of sitting on a dead session.
 * UI06: alasan (`endReason`) dibawa ke halaman login (`?sesi=`), jadi pengguna tahu sesinya dicabut atau kedaluwarsa.
 */
function SessionErrorGate() {
  const { data: session, update } = useSession();
  const handledRef = useRef(false);

  useEffect(() => {
    if (isSessionEnding() || session?.error !== 'RefreshFailed' || handledRef.current) return;
    handledRef.current = true;

    let cancelled = false;
    const timer = setTimeout(async () => {
      if (isSessionEnding()) return;
      const next = await update();
      if (cancelled || isSessionEnding()) return;
      if (next?.error === 'RefreshFailed') {
        endSession(next.endReason ?? 'berakhir');
      } else {
        handledRef.current = false; // recovered — re-arm for a future failure
      }
    }, 3000);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [session?.error, update]);

  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            // Satu kali coba ulang: keadaan Gagal muncul dalam ~1 detik, bukan ~7 detik (audit 8 Des).
            retry: 1,
            // UI02: data dari peran lain (notifikasi, status pesanan, antrean) diambil ulang saat aplikasi difokuskan lagi, bila
            // sudah lebih dari staleTime. Pengecekan rutin hanya di layar yang menunggu aksi orang lain (WAITING_POLL_MS).
            refetchOnWindowFocus: true
          }
        }
      })
  );

  daftarkanQueryClient(queryClient);

  return (
    // B34 (proaktif): sesi dibaca ulang tiap 4 menit (dan saat tab kembali difokuskan, bawaan), sehingga callback jwt memperbarui
    // token akses sebelum kedaluwarsa (REFRESH_MARGIN_MS 5 menit di src/server/auth/config.ts).
    <SessionProvider refetchInterval={4 * 60}>
      <SessionErrorGate />
      <QueryClientProvider client={queryClient}>
        <AccessChangeNotice />
        <BannerOffline />
        <ConfirmProvider>{children}</ConfirmProvider>
        <Toaster
          position="top-center"
          richColors
          // Toast 1.0: pil radius 20, krem/200, huruf Inter 1.0 14/600; warna lewat variabel sonner dari token 1.0 (sukses daun/100, galat bahaya/100, peringatan amber/100, info langit/100).
          toastOptions={{ className: 'font-r1 text-sm font-semibold' }}
          style={
            {
              '--border-radius': '20px',
              '--normal-bg': 'rgb(var(--r1-kartu))',
              '--normal-text': 'rgb(var(--r1-tinta-900))',
              '--normal-border': 'rgb(var(--r1-krem-200))',
              '--success-bg': 'rgb(var(--r1-daun-100))',
              '--success-text': 'rgb(var(--r1-hutan-900))',
              '--success-border': 'rgb(var(--r1-daun-100))',
              '--error-bg': 'rgb(var(--r1-bahaya-100))',
              '--error-text': 'rgb(var(--r1-bahaya-600))',
              '--error-border': 'rgb(var(--r1-bahaya-100))',
              '--warning-bg': 'rgb(var(--r1-amber-100))',
              '--warning-text': 'rgb(var(--r1-amber-900))',
              '--warning-border': 'rgb(var(--r1-amber-100))',
              '--info-bg': 'rgb(var(--r1-langit-100))',
              '--info-text': 'rgb(var(--r1-langit-700))',
              '--info-border': 'rgb(var(--r1-langit-100))'
            } as React.CSSProperties
          }
        />
      </QueryClientProvider>
    </SessionProvider>
  );
}
