'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useQueryClient } from '@tanstack/react-query';
import type { InactiveMembershipSummary, KomunitasRole, MembershipSummary } from '@green-community/types';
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
  /**
   * Mode baca-saja (keputusan 3a): pengguna tidak punya keanggotaan aktif tetapi punya keanggotaan yang dinonaktifkan Pengurus.
   * `membership` lalu berisi keanggotaan nonaktif itu (peran ANGGOTA) supaya Beranda/Tabungan/Poin/Riwayat bisa MEMBACA datanya
   * lewat endpoint yang sama; semua aksi tulis harus disembunyikan (BE menolak 403 MEMBERSHIP_INACTIVE).
   */
  bacaSaja: boolean;
  /** Keanggotaan nonaktif yang sedang dibaca (alasan, tanggal); kosong bila bukan mode baca-saja. */
  nonaktif: InactiveMembershipSummary | undefined;
}

const ActiveMembershipContext = createContext<ActiveMembershipContextValue | undefined>(undefined);

export function ActiveMembershipProvider({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession();
  const userId = session?.user?.id;
  const memberships = useMemo(() => session?.user?.memberships ?? [], [session?.user?.memberships]);
  const nonaktifSemua = useMemo(() => session?.user?.inactiveMemberships ?? [], [session?.user?.inactiveMemberships]);
  const [activeId, setActiveId] = useState<string | undefined>(undefined);
  const [tampilan, setTampilan] = useState<'PETUGAS' | undefined>(undefined);
  const queryClient = useQueryClient();
  const tandaRef = useRef<string | null>(null);
  const membershipsRef = useRef(memberships);
  membershipsRef.current = memberships;

  // R-2: keanggotaan aktif yang tersimpan (localStorage) divalidasi terhadap /auth/me (lewat sesi). Bila baris lamanya sudah tidak ada
  // (peran/keanggotaan diubah, dikeluarkan, dibuat ulang), pilihan lama dibuang dan dipilih ulang otomatis (peran tertinggi), lalu semua
  // query yang membawa membershipId/komunitasId lama dimuat ulang. Tanpa ini sesi lama terus mengirim membershipId basi (403).
  useEffect(() => {
    if (!userId) {
      tandaRef.current = null;
      return;
    }
    const tanda = memberships.map((m) => `${m.membershipId}:${m.komunitasId}:${m.role}:${m.status ?? ''}`).sort().join('|');
    const sebelumnya = tandaRef.current;
    tandaRef.current = tanda;
    if (sebelumnya === null || sebelumnya === tanda) return;
    setActiveId((lama) => {
      if (lama && !memberships.some((m) => m.membershipId === lama)) {
        const baru = getPrimaryMembership(memberships)?.membershipId;
        if (baru) window.localStorage.setItem(STORAGE_PREFIX + userId, baru);
        else window.localStorage.removeItem(STORAGE_PREFIX + userId);
        window.localStorage.removeItem(STORAGE_TAMPILAN_PREFIX + userId);
        setTampilan(undefined);
        return baru;
      }
      return lama;
    });
    // Tampilan Petugas hanya sah untuk keanggotaan PENGURUS; bila peran Pengurusnya hilang, tampilan dibuang.
    setTampilan((lama) => {
      if (lama && !memberships.some((m) => m.role === 'PENGURUS')) {
        window.localStorage.removeItem(STORAGE_TAMPILAN_PREFIX + userId);
        return undefined;
      }
      return lama;
    });
    void queryClient.invalidateQueries();
  }, [userId, memberships, queryClient]);

  useEffect(() => {
    if (!userId) {
      setActiveId(undefined);
      setTampilan(undefined);
      return;
    }
    const tersimpan = window.localStorage.getItem(STORAGE_PREFIX + userId) ?? undefined;
    // R-2: pilihan tersimpan yang barisnya sudah tidak ada di sesi dibuang sejak awal.
    const sah = !tersimpan || membershipsRef.current.length === 0 || membershipsRef.current.some((m) => m.membershipId === tersimpan);
    if (!sah) window.localStorage.removeItem(STORAGE_PREFIX + userId);
    setActiveId(sah ? tersimpan : undefined);
    setTampilan(window.localStorage.getItem(STORAGE_TAMPILAN_PREFIX + userId) === 'PETUGAS' ? 'PETUGAS' : undefined);
  }, [userId]);

  // Baca-saja hanya bila TIDAK ada keanggotaan aktif; yang paling akhir dinonaktifkan dipakai.
  const nonaktif = useMemo(() => {
    if (memberships.length > 0 || nonaktifSemua.length === 0) return undefined;
    return [...nonaktifSemua].sort((a, b) => (b.deactivatedAt ?? '').localeCompare(a.deactivatedAt ?? ''))[0];
  }, [memberships, nonaktifSemua]);

  const membership = useMemo(() => {
    if (nonaktif) {
      return {
        membershipId: nonaktif.membershipId,
        komunitasId: nonaktif.komunitasId,
        komunitasName: nonaktif.komunitasName,
        role: 'ANGGOTA' as KomunitasRole,
        memberCode: nonaktif.memberCode
      } satisfies MembershipSummary;
    }
    const selected = activeId ? memberships.find((m) => m.membershipId === activeId) : undefined;
    // Tampilan Petugas hanya sah bila keanggotaan terpilih adalah PENGURUS.
    if (selected && tampilan === 'PETUGAS' && selected.role === 'PENGURUS') return { ...selected, role: 'PETUGAS' as KomunitasRole };
    return selected ?? getPrimaryMembership(memberships);
  }, [memberships, activeId, tampilan, nonaktif]);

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
    () => ({ membership, memberships, setActiveMembershipId, tampilanPetugas, bacaSaja: !!nonaktif, nonaktif }),
    [membership, memberships, setActiveMembershipId, tampilanPetugas, nonaktif]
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
  const { memberships, bacaSaja } = useActiveMembership();
  // Pemilik keanggotaan nonaktif bukan "tanpa komunitas": ia melihat mode baca-saja, bukan ajakan Gabung Komunitas.
  return status === 'authenticated' && memberships.length === 0 && !bacaSaja;
}

/**
 * Catat penarikan (uang keluar) hanya untuk Pengurus (keputusan 2a: pemisahan tugas memakai peran asli). True bila pengguna punya keanggotaan
 * PENGURUS di komunitas aktif, juga saat sedang memakai tampilan Petugas. Petugas murni tidak melihat menunya dan ditahan di gerbang layout.
 */
export function useBolehCatatPenarikan(): boolean {
  const { membership, memberships } = useActiveMembership();
  return !!membership && memberships.some((m) => m.komunitasId === membership.komunitasId && m.role === 'PENGURUS');
}
