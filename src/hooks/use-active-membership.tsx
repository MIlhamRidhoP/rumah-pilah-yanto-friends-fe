'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useSession } from 'next-auth/react';
import type { KomunitasRole, MembershipSummary } from '@green-community/types';
import { getPrimaryMembership } from '@/lib/primary-role';

const STORAGE_PREFIX = 'active-membership:';
/** Tampilan Petugas untuk pemegang PENGURUS (keputusan 12 Des: peran berjenjang). Hanya preferensi tampilan di perangkat; tidak ada keanggotaan baru dan BE tetap memeriksa peran asli (pemisahan tugas memakai peran asli). */
const STORAGE_TAMPILAN_PREFIX = 'active-view:';

interface ActiveMembershipContextValue {
  membership: MembershipSummary | undefined;
  memberships: MembershipSummary[];
  /** `tampilan: 'PETUGAS'` hanya berlaku untuk keanggotaan PENGURUS: membership efektif berperan PETUGAS dengan membershipId Pengurus yang sama. */
  setActiveMembershipId: (membershipId: string, tampilan?: 'PETUGAS') => void;
  /** True bila membership aktif adalah tampilan Petugas milik pemegang PENGURUS. */
  tampilanPetugas: boolean;
}

const ActiveMembershipContext = createContext<ActiveMembershipContextValue | undefined>(undefined);

export function ActiveMembershipProvider({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession();
  const userId = session?.user?.id;
  const memberships = useMemo(() => session?.user?.memberships ?? [], [session?.user?.memberships]);
  const [activeId, setActiveId] = useState<string | undefined>(undefined);
  const [tampilan, setTampilan] = useState<'PETUGAS' | undefined>(undefined);

  useEffect(() => {
    if (!userId) {
      setActiveId(undefined);
      setTampilan(undefined);
      return;
    }
    setActiveId(window.localStorage.getItem(STORAGE_PREFIX + userId) ?? undefined);
    setTampilan(window.localStorage.getItem(STORAGE_TAMPILAN_PREFIX + userId) === 'PETUGAS' ? 'PETUGAS' : undefined);
  }, [userId]);

  const membership = useMemo(() => {
    const selected = activeId ? memberships.find((m) => m.membershipId === activeId) : undefined;
    // Tampilan Petugas hanya sah bila keanggotaan terpilih adalah PENGURUS.
    if (selected && tampilan === 'PETUGAS' && selected.role === 'PENGURUS') return { ...selected, role: 'PETUGAS' as KomunitasRole };
    return selected ?? getPrimaryMembership(memberships);
  }, [memberships, activeId, tampilan]);

  const tampilanPetugas = !!membership && membership.role === 'PETUGAS' && !!activeId && memberships.some((m) => m.membershipId === membership.membershipId && m.role === 'PENGURUS');

  const setActiveMembershipId = useCallback(
    (membershipId: string, tampilanBaru?: 'PETUGAS') => {
      setActiveId(membershipId);
      setTampilan(tampilanBaru);
      if (userId) {
        window.localStorage.setItem(STORAGE_PREFIX + userId, membershipId);
        if (tampilanBaru) window.localStorage.setItem(STORAGE_TAMPILAN_PREFIX + userId, tampilanBaru);
        else window.localStorage.removeItem(STORAGE_TAMPILAN_PREFIX + userId);
      }
    },
    [userId]
  );

  const value = useMemo(
    () => ({ membership, memberships, setActiveMembershipId, tampilanPetugas }),
    [membership, memberships, setActiveMembershipId, tampilanPetugas]
  );

  return <ActiveMembershipContext.Provider value={value}>{children}</ActiveMembershipContext.Provider>;
}

/** Current membership the mobile shell should act as, honoring a manual role switch when the user holds more than one membership. */
export function useActiveMembership(): ActiveMembershipContextValue {
  const ctx = useContext(ActiveMembershipContext);
  if (!ctx) throw new Error('useActiveMembership must be used within ActiveMembershipProvider');
  return ctx;
}

/** Akun sudah masuk tetapi belum punya keanggotaan komunitas: memakai tampilan Anggota 1.0 (Beranda frame 22474 dan layar turunannya). */
export function useTanpaKomunitas(): boolean {
  const { status } = useSession();
  const { memberships } = useActiveMembership();
  return status === 'authenticated' && memberships.length === 0;
}
