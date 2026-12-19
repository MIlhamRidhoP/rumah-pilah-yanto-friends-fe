'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { describeAccessChange, pathAfterAccessChange, type AccessSnapshot } from '@/lib/access-change';

/**
 * Perubahan peran/keanggotaan tidak lagi memaksa keluar. Saat sesi diperbarui (fokus, pindah halaman, 403, "Perbarui status") dan
 * aksesnya berbeda dari sebelumnya, pengguna diberi tahu apa yang berubah, data dimuat ulang, dan ia dipindah dari halaman yang
 * tidak lagi boleh dibuka.
 */
export function AccessChangeNotice() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const prevRef = useRef<AccessSnapshot | null>(null);

  const user = status === 'authenticated' && !session?.error ? session?.user : undefined;

  useEffect(() => {
    if (!user?.id) {
      // Saat sesi sedang diperbarui status sempat 'loading'; snapshot lama disimpan supaya bisa dibandingkan dengan hasilnya.
      if (status === 'unauthenticated') prevRef.current = null;
      return;
    }
    const next: AccessSnapshot = {
      userId: user.id,
      globalRole: user.globalRole ?? null,
      memberships: (user.memberships ?? []).map((m) => ({ komunitasId: m.komunitasId, komunitasName: m.komunitasName, role: m.role })),
      komunitasNonaktif: (user.inactiveMemberships ?? []).map((m) => m.komunitasId)
    };
    const prev = prevRef.current;
    prevRef.current = next;
    if (!prev) return;

    const change = describeAccessChange(prev, next);
    if (!change) return;

    for (const message of change.messages) toast.info(message, { duration: 8000 });
    void queryClient.invalidateQueries();
    const target = pathAfterAccessChange(next, change, pathname ?? '');
    if (target) router.replace(target);
    // pathname sengaja tidak jadi dependensi: perbandingan hanya dipicu oleh perubahan sesi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, status, queryClient, router]);

  return null;
}
