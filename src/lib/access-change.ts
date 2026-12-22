/**
 * Logika murni (tanpa React/next-auth) untuk perubahan akses tanpa logout, supaya bisa diuji sendiri (access-change.spec.ts).
 *
 * Perubahan peran/keanggotaan (dinaikkan, diturunkan, dikeluarkan, dinonaktifkan, peran admin dicabut) tidak lagi memaksa keluar.
 * BE sudah menolak akses yang dicabut di request berikutnya; FE membandingkan sesi lama dan baru, memberi tahu pengguna apa yang
 * berubah, dan memindahkannya ke halaman yang masih boleh ia buka.
 */
import { GLOBAL_ROLE_LABEL, KOMUNITAS_ROLE_SHORT_LABEL } from '@/lib/labels';

export interface AccessMembership {
  komunitasId: string;
  komunitasName: string;
  role: string;
}

export interface AccessSnapshot {
  userId: string;
  globalRole: string | null;
  memberships: AccessMembership[];
  /** Id komunitas yang keanggotaannya dinonaktifkan Pengurus (mode baca-saja); kosong/tidak ada bila tidak ada. */
  komunitasNonaktif?: string[];
}

export interface AccessChange {
  messages: string[];
  /** Ada akses yang hilang (keanggotaan/peran dicabut). */
  lost: boolean;
}

const key = (m: AccessMembership) => `${m.komunitasId}:${m.role}`;
const roleLabel = (role: string) => KOMUNITAS_ROLE_SHORT_LABEL[role] ?? role;

/** Perbedaan akses antara dua sesi pengguna yang sama. `null` bila tidak ada perubahan atau penggunanya berbeda. */
export function describeAccessChange(prev: AccessSnapshot, next: AccessSnapshot): AccessChange | null {
  if (prev.userId !== next.userId) return null;

  const prevKeys = new Set(prev.memberships.map(key));
  const nextKeys = new Set(next.memberships.map(key));
  const added = next.memberships.filter((m) => !prevKeys.has(key(m)));
  const removed = prev.memberships.filter((m) => !nextKeys.has(key(m)));

  const messages: string[] = [];
  for (const m of added) messages.push(`Anda sekarang ${roleLabel(m.role)} di ${m.komunitasName}.`);
  for (const m of removed) {
    const stillInKomunitas = next.memberships.some((n) => n.komunitasId === m.komunitasId);
    const dinonaktifkan = (next.komunitasNonaktif ?? []).includes(m.komunitasId);
    messages.push(
      stillInKomunitas
        ? `Peran ${roleLabel(m.role)} Anda di ${m.komunitasName} dicabut.`
        : dinonaktifkan
          ? `Akun Anda di ${m.komunitasName} dinonaktifkan Pengurus. Saldo tetap aman; hubungi Pengurus.`
          : `Anda tidak lagi tercatat di ${m.komunitasName}.`
    );
  }

  if (prev.globalRole !== next.globalRole) {
    if (next.globalRole) messages.push(`Anda sekarang ${GLOBAL_ROLE_LABEL[next.globalRole] ?? next.globalRole}.`);
    else messages.push('Akses admin Anda dicabut.');
  }

  if (messages.length === 0) return null;
  const lost = removed.length > 0 || (!!prev.globalRole && !next.globalRole);
  return { messages, lost };
}

/** Bagian sesi / jawaban GET /auth/me yang menentukan akses. */
export interface SumberAkses {
  globalRole?: string | null;
  memberships?: { membershipId: string; role: string }[];
  inactiveMemberships?: { membershipId: string }[];
}

/** Tanda pembanding akses (urutan tidak berpengaruh): beda tanda = peran atau keanggotaan sudah berubah di server. */
export function tandaAkses(u: SumberAkses): string {
  const aktif = (u.memberships ?? []).map((m) => `${m.membershipId}:${m.role}`).sort((a, b) => a.localeCompare(b));
  const nonaktif = (u.inactiveMemberships ?? []).map((m) => m.membershipId).sort((a, b) => a.localeCompare(b));
  return JSON.stringify([u.globalRole ?? null, aktif, nonaktif]);
}

/**
 * Permintaan bergabung yang masih berlaku. Permintaan APPROVED tetap tersimpan setelah orangnya dikeluarkan dari komunitas; tanpa
 * keanggotaan (aktif atau nonaktif) di komunitas itu, status "Diterima" sudah basi dan tidak boleh menutup tombol ajukan bergabung.
 */
export function permintaanBerlaku<T extends { status: string; komunitas: { id: string } }>(
  permintaan: T[],
  akses: { memberships?: { komunitasId: string }[]; inactiveMemberships?: { komunitasId: string }[] } | null | undefined
): T[] {
  const milik = new Set([...(akses?.memberships ?? []), ...(akses?.inactiveMemberships ?? [])].map((m) => m.komunitasId));
  return permintaan.filter((r) => r.status !== 'APPROVED' || milik.has(r.komunitas.id));
}

/**
 * Halaman tujuan sesudah akses berubah, atau `null` bila halaman sekarang tetap boleh dibuka. Aturannya sama dengan middleware
 * (admin tanpa keanggotaan ke konsol admin, bukan admin keluar dari /admin); halaman /app selain Beranda dipindah ke Beranda bila ada
 * akses yang hilang, karena halaman itu mungkin khusus peran yang baru dicabut.
 */
export function pathAfterAccessChange(next: AccessSnapshot, change: AccessChange, pathname: string): string | null {
  if (pathname.startsWith('/admin')) return next.globalRole ? null : '/app';
  if (pathname.startsWith('/app')) {
    if (next.globalRole && next.memberships.length === 0) return '/admin/dashboard';
    if (change.lost && pathname !== '/app') return '/app';
  }
  return null;
}
