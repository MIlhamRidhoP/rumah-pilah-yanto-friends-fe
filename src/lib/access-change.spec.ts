/**
 * Perubahan akses tanpa logout: pesan untuk pengguna dan halaman tujuan.
 * FE belum punya pelari tes; jalankan dari repo BE (yang punya tsx):
 *   pnpm exec tsx --tsconfig ../yanto-friends-rumah-pilah-fe/tsconfig.json --test ../yanto-friends-rumah-pilah-fe/src/lib/access-change.spec.ts
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { describeAccessChange, pathAfterAccessChange, permintaanBerlaku, tandaAkses, type AccessSnapshot } from './access-change';

const snap = (memberships: [string, string][], globalRole: string | null = null, userId = 'u1'): AccessSnapshot => ({
  userId,
  globalRole,
  memberships: memberships.map(([komunitasId, role]) => ({ komunitasId, komunitasName: `Komunitas ${komunitasId}`, role }))
});

describe('describeAccessChange', () => {
  it('tanpa perubahan atau pengguna lain: null', () => {
    assert.equal(describeAccessChange(snap([['A', 'ANGGOTA']]), snap([['A', 'ANGGOTA']])), null);
    assert.equal(describeAccessChange(snap([['A', 'ANGGOTA']]), snap([], null, 'u2')), null);
  });

  it('dinaikkan jadi Petugas atau Pengurus: pesan peran baru, tidak kehilangan akses', () => {
    const c = describeAccessChange(snap([['A', 'ANGGOTA']]), snap([['A', 'ANGGOTA'], ['A', 'PETUGAS']]));
    assert.deepEqual(c, { messages: ['Anda sekarang Petugas di Komunitas A.'], lost: false });
    const c2 = describeAccessChange(snap([['A', 'ANGGOTA']]), snap([['A', 'ANGGOTA'], ['A', 'PENGURUS']]));
    assert.deepEqual(c2, { messages: ['Anda sekarang Pengurus di Komunitas A.'], lost: false });
  });

  it('dinonaktifkan Pengurus: pesan khusus (saldo aman), bukan "tidak lagi tercatat"', () => {
    const sesudah = { ...snap([]), komunitasNonaktif: ['A'] };
    const c = describeAccessChange(snap([['A', 'ANGGOTA']]), sesudah);
    assert.deepEqual(c, { messages: ['Akun Anda di Komunitas A dinonaktifkan Pengurus. Saldo tetap aman; hubungi Pengurus.'], lost: true });
  });

  it('peran dicabut tapi masih anggota komunitas itu', () => {
    const c = describeAccessChange(snap([['A', 'ANGGOTA'], ['A', 'PETUGAS']]), snap([['A', 'ANGGOTA']]));
    assert.deepEqual(c, { messages: ['Peran Petugas Anda di Komunitas A dicabut.'], lost: true });
    const c2 = describeAccessChange(snap([['A', 'ANGGOTA'], ['A', 'PENGURUS']]), snap([['A', 'ANGGOTA']]));
    assert.deepEqual(c2, { messages: ['Peran Pengurus Anda di Komunitas A dicabut.'], lost: true });
  });

  it('dikeluarkan dari komunitas', () => {
    const c = describeAccessChange(snap([['A', 'ANGGOTA']]), snap([]));
    assert.deepEqual(c, { messages: ['Anda tidak lagi tercatat di Komunitas A.'], lost: true });
  });

  it('dipindah komunitas: keluar dari lama, masuk yang baru', () => {
    const c = describeAccessChange(snap([['A', 'ANGGOTA']]), snap([['B', 'ANGGOTA']]));
    assert.deepEqual(c?.messages, ['Anda sekarang Anggota di Komunitas B.', 'Anda tidak lagi tercatat di Komunitas A.']);
    assert.equal(c?.lost, true);
  });

  it('peran admin diberikan dan dicabut', () => {
    assert.deepEqual(describeAccessChange(snap([]), snap([], 'REGIONAL_ADMIN')), {
      messages: ['Anda sekarang Admin Wilayah.'],
      lost: false
    });
    assert.deepEqual(describeAccessChange(snap([], 'REGIONAL_ADMIN'), snap([])), { messages: ['Akses admin Anda dicabut.'], lost: true });
  });
});

describe('pathAfterAccessChange', () => {
  const lost = { messages: ['x'], lost: true };
  const gained = { messages: ['x'], lost: false };

  it('bukan admin lagi di /admin: ke /app', () => {
    assert.equal(pathAfterAccessChange(snap([]), lost, '/admin/pengguna'), '/app');
    assert.equal(pathAfterAccessChange(snap([], 'SUPER_ADMIN'), gained, '/admin/pengguna'), null);
  });

  it('akses hilang di halaman /app selain Beranda: ke Beranda', () => {
    assert.equal(pathAfterAccessChange(snap([['A', 'ANGGOTA']]), lost, '/app/anggota'), '/app');
    assert.equal(pathAfterAccessChange(snap([['A', 'ANGGOTA']]), lost, '/app'), null);
  });

  it('hanya bertambah akses: tetap di halaman', () => {
    assert.equal(pathAfterAccessChange(snap([['A', 'PETUGAS']]), gained, '/app/riwayat'), null);
  });

  it('admin tanpa keanggotaan di /app: ke konsol admin', () => {
    assert.equal(pathAfterAccessChange(snap([], 'REGIONAL_ADMIN'), lost, '/app/anggota'), '/admin/dashboard');
  });
});

describe('tandaAkses', () => {
  const m = (membershipId: string, role: string) => ({ membershipId, role });
  it('sama walau urutan berbeda dan kolom kosong', () => {
    assert.equal(tandaAkses({ memberships: [m('1', 'ANGGOTA'), m('2', 'PETUGAS')] }), tandaAkses({ globalRole: null, memberships: [m('2', 'PETUGAS'), m('1', 'ANGGOTA')], inactiveMemberships: [] }));
  });
  it('berbeda bila peran dicabut, dinonaktifkan, atau peran admin berubah', () => {
    const awal = tandaAkses({ memberships: [m('1', 'ANGGOTA'), m('2', 'PETUGAS')] });
    assert.notEqual(tandaAkses({ memberships: [m('1', 'ANGGOTA')] }), awal);
    assert.notEqual(tandaAkses({ memberships: [m('1', 'ANGGOTA')], inactiveMemberships: [{ membershipId: '2' }] }), tandaAkses({ memberships: [m('1', 'ANGGOTA')] }));
    assert.notEqual(tandaAkses({ globalRole: 'SUPER_ADMIN' }), tandaAkses({}));
  });
});

describe('permintaanBerlaku', () => {
  const r = (id: string, status: string) => ({ status, komunitas: { id } });
  it('APPROVED tanpa keanggotaan (sudah dikeluarkan) dibuang; PENDING dan REJECTED tetap', () => {
    const semua = [r('A', 'APPROVED'), r('B', 'PENDING'), r('C', 'REJECTED')];
    assert.deepEqual(permintaanBerlaku(semua, { memberships: [] }).map((x) => x.komunitas.id), ['B', 'C']);
  });
  it('APPROVED tetap berlaku untuk anggota aktif maupun nonaktif', () => {
    const semua = [r('A', 'APPROVED'), r('B', 'APPROVED')];
    assert.equal(permintaanBerlaku(semua, { memberships: [{ komunitasId: 'A' }], inactiveMemberships: [{ komunitasId: 'B' }] }).length, 2);
  });
});
