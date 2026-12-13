'use client';

import { useQuery } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import { KOMUNITAS_ROLE_LABEL, GLOBAL_ROLE_LABEL, VERIFICATION_STATUS_LABEL } from '@/lib/labels';
import { isSuperAdminUser, KomunitasRole, type KomunitasSummary, type PaginatedData, type UserSummary } from '@green-community/types';
import type { VarianLencana } from '@/components/admin-1';

export const pesanGalat = (err: unknown, cadangan: string) => (err instanceof ApiError && err.message ? err.message : cadangan);

export const UKURAN_HALAMAN = 10;
export const MAKS_ALASAN = 300;
export const MIN_ALASAN = 5;
export const URUTAN_PERAN: KomunitasRole[] = [KomunitasRole.PENGURUS, KomunitasRole.PETUGAS, KomunitasRole.ANGGOTA];

/** Label status akun mengikuti desain (Nonaktif); enum tetap dari BE. */
export const LABEL_STATUS: Record<string, string> = { ACTIVE: 'Aktif', INACTIVE: 'Nonaktif', SUSPENDED: 'Ditangguhkan' };
export const VARIAN_STATUS: Record<string, VarianLencana> = { ACTIVE: 'sukses', INACTIVE: 'nonaktif', SUSPENDED: 'bahaya' };

export type Segmen = 'ALL' | 'TEAM' | 'DELETED';

export interface AkunTerhapus {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  deletedAt: string;
  recoverableUntil: string;
  createdAt: string;
}
export interface DataTerhapus {
  items: AkunTerhapus[];
  total: number;
  recoveryWindowDays: number;
}

export type Keanggotaan = UserSummary['memberships'][number];

const aktif = (m: Keanggotaan) => m.status !== 'INACTIVE';
const peringkat = (r: KomunitasRole) => URUTAN_PERAN.indexOf(r);

/** Keanggotaan yang ditampilkan: ACTIVE dengan peran tertinggi (Pengurus, Petugas, Anggota); bila semua nonaktif, null. */
export function keanggotaanUtama(u: UserSummary): Keanggotaan | null {
  const a = u.memberships.filter(aktif).sort((x, y) => peringkat(x.role) - peringkat(y.role));
  return a[0] ?? null;
}

/** Keanggotaan untuk penempatan: yang tampil, atau yang pertama bila semua nonaktif. */
export const keanggotaanPenempatan = (u: UserSummary): Keanggotaan | null => keanggotaanUtama(u) ?? u.memberships[0] ?? null;

/** Peran lain yang aktif di komunitas yang sama (baris keanggotaan nyata, mis. bayangan Anggota). */
export function peranLain(u: UserSummary, utama: Keanggotaan | null): Keanggotaan[] {
  if (!utama) return [];
  return u.memberships.filter((m) => aktif(m) && m.komunitasId === utama.komunitasId && m.role !== utama.role).sort((x, y) => peringkat(x.role) - peringkat(y.role));
}

export const adalahSuperAdmin = (u: UserSummary) => isSuperAdminUser(u);

export function labelPeran(u: UserSummary): { label: string; varian: VarianLencana } | null {
  if (u.globalRole) {
    return adalahSuperAdmin(u) ? { label: GLOBAL_ROLE_LABEL.SUPER_ADMIN, varian: 'hutan' } : { label: GLOBAL_ROLE_LABEL[u.globalRole] ?? u.globalRole, varian: 'peringatan' };
  }
  const m = keanggotaanUtama(u);
  if (m) return { label: KOMUNITAS_ROLE_LABEL[m.role] ?? m.role, varian: m.role === KomunitasRole.PENGURUS ? 'hutan' : m.role === KomunitasRole.PETUGAS ? 'daun' : 'netral' };
  if (u.memberships.length > 0) return { label: 'Nonaktif', varian: 'nonaktif' };
  return null;
}

export function namaKomunitas(u: UserSummary): string | null {
  const m = keanggotaanUtama(u);
  if (m) return m.komunitasName;
  return u.memberships[0] ? `${u.memberships[0].komunitasName} (nonaktif)` : null;
}

/** Peran di komunitas, mis. "Petugas (juga Anggota)": hanya dari baris keanggotaan yang nyata. */
export function teksPeranKomunitas(u: UserSummary): string {
  const m = keanggotaanUtama(u);
  if (!m) return u.memberships.length > 0 ? 'Semua keanggotaan nonaktif' : 'Tidak ada';
  const lain = peranLain(u, m).map((x) => KOMUNITAS_ROLE_LABEL[x.role] ?? x.role);
  return `${KOMUNITAS_ROLE_LABEL[m.role] ?? m.role}${lain.length ? ` (juga ${lain.join(', ')})` : ''}`;
}

export const kodeAnggota = (u: UserSummary) => keanggotaanPenempatan(u)?.memberCode ?? null;

export const opsiKomunitas = (k: Pick<KomunitasSummary, 'name' | 'verificationStatus'>) =>
  k.verificationStatus === 'APPROVED' ? k.name : `${k.name} (${VERIFICATION_STATUS_LABEL[k.verificationStatus] ?? k.verificationStatus}, belum beroperasi)`;

/** Daftar komunitas (maks. 500) untuk pilihan penempatan dan kecamatan. */
export function useDaftarKomunitas(aktifkan: boolean) {
  const api = useApi();
  return useQuery({
    queryKey: ['komunitas-all'],
    queryFn: () => api<PaginatedData<KomunitasSummary>>('/komunitas', { query: { page: 1, pageSize: 500 } }),
    enabled: aktifkan
  });
}

interface BarisAnggota {
  id: string;
  status: string;
  user: { id: string; name: string; status: string };
}

/** Pengurus atau petugas aktif lain di sebuah komunitas (GET /komunitas/:id/members), untuk peringatan staf pengganti. */
export function useStafLain(komunitasId: string | null | undefined, role: KomunitasRole | null | undefined, userId: string) {
  const api = useApi();
  const perlu = Boolean(komunitasId && role && role !== KomunitasRole.ANGGOTA);
  const q = useQuery({
    queryKey: ['komunitas-members-staf', komunitasId, role],
    queryFn: () => api<{ items: BarisAnggota[] }>(`/komunitas/${komunitasId}/members`, { query: { role: role ?? undefined, pageSize: 100 } }),
    enabled: perlu,
    retry: false
  });
  const lain = (q.data?.items ?? []).filter((r) => r.status === 'ACTIVE' && r.user.status === 'ACTIVE' && r.user.id !== userId);
  return { perlu, memuat: perlu && q.isPending, gagal: perlu && q.isError, lain: lain.map((r) => r.user.name), jumlah: lain.length };
}

export function sisaHari(sampai: string): number {
  return Math.max(0, Math.ceil((new Date(sampai).getTime() - Date.now()) / 86_400_000));
}

/** Lencana berjenjang (keputusan pemilik): Pengurus otomatis juga Petugas dan Anggota; Petugas juga Anggota. */
export function teksJenjang(role: KomunitasRole): string | null {
  if (role === KomunitasRole.PENGURUS) return `juga ${KOMUNITAS_ROLE_LABEL.PETUGAS} & ${KOMUNITAS_ROLE_LABEL.ANGGOTA}`;
  if (role === KomunitasRole.PETUGAS) return `juga ${KOMUNITAS_ROLE_LABEL.ANGGOTA}`;
  return null;
}

export interface KeanggotaanKomunitas {
  komunitasId: string;
  komunitasName: string;
  role: KomunitasRole;
  memberCode: string | null;
  membershipId: string;
}

/** Keanggotaan aktif per komunitas, peran tertinggi lebih dulu (panel peran berjenjang). */
export function keanggotaanPerKomunitas(u: UserSummary): KeanggotaanKomunitas[] {
  const per = new Map<string, Keanggotaan>();
  for (const m of u.memberships.filter(aktif)) {
    const ada = per.get(m.komunitasId);
    if (!ada || peringkat(m.role) < peringkat(ada.role)) per.set(m.komunitasId, m);
  }
  return [...per.values()].map((m) => ({ komunitasId: m.komunitasId, komunitasName: m.komunitasName, role: m.role, memberCode: m.memberCode, membershipId: m.membershipId }));
}
