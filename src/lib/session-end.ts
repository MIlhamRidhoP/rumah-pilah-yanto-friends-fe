'use client';

import { getSession, signOut } from 'next-auth/react';
import type { QueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api-client';
import { sessionEndedPath, type SessionEndReason } from '@/lib/session-retry';

// Satu kali per halaman: banyak query 401 bersamaan (atau SessionErrorGate) hanya memicu satu pengalihan.
let ending = false;

// QueryClient dipasang oleh Providers supaya util ini (di luar pohon React) bisa membuang cache data ber-autentikasi saat keluar.
let queryClientAktif: QueryClient | null = null;
export function daftarkanQueryClient(qc: QueryClient): void {
  queryClientAktif = qc;
}

/** Keluar akun: buang cache react-query dan Cache Storage (service worker) supaya data akun lama tidak terlihat oleh akun berikutnya di perangkat yang sama. */
export async function bersihkanDataLokal(): Promise<void> {
  try {
    queryClientAktif?.clear();
  } catch {
    // Abaikan: pembersihan terbaik-usaha.
  }
  try {
    if (typeof window !== 'undefined' && 'caches' in window) {
      for (const k of await caches.keys()) await caches.delete(k);
    }
  } catch {
    // Abaikan: Cache Storage bisa tidak tersedia (mode privat).
  }
}

/** Sesi diakhiri paksa (dicabut/kedaluwarsa): ke /login dengan alasan di `?sesi=` supaya halaman login bisa menjelaskan (UI06). */
export function endSession(reason: SessionEndReason | null): void {
  if (ending) return;
  ending = true;
  void bersihkanDataLokal().finally(() => signOut({ callbackUrl: sessionEndedPath(reason) }));
}

/**
 * Keputusan tim No. 30 (memperbarui A13): "Keluar" mencabut sesi di server sebelum signOut di FE.
 * - `scope = 'device'` (bawaan): hanya mencabut sesi perangkat ini, perangkat lain tetap masuk.
 * - `scope = 'all'`: mencabut semua sesi di semua perangkat (menaikkan tokenVersion).
 * Kegagalan BE (jaringan, token sudah mati) tidak menghalangi keluar.
 */
export async function logout(callbackUrl = '/', scope: 'device' | 'all' = 'device'): Promise<void> {
  // Dipasang lebih dulu: query yang 401 setelah sesi dicabut tidak boleh mengalihkan ke /login dengan pesan "akses berubah".
  ending = true;
  try {
    // getSession menjalankan callback jwt di server, jadi token akses yang hampir kedaluwarsa diperbarui dulu.
    const session = await getSession();
    if (session?.accessToken && !session.error) {
      await apiFetch<void>('/auth/logout', { method: 'POST', token: session.accessToken, body: { scope } });
    }
  } catch {
    // Abaikan: tetap keluar di FE.
  }
  await bersihkanDataLokal();
  await signOut({ callbackUrl });
}
