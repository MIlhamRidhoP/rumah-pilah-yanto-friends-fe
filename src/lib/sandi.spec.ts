/**
 * Aturan sandi baru (K5) di klien; kasusnya sama dengan tes BE (`common/review-batch2.spec.ts`, B-4). Jalankan dari repo BE
 * (yang punya tsx), mis.:
 *   pnpm exec tsx --test ../rumah-pilah-yanto-friends-fe/src/lib/sandi.spec.ts
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { masalahSandiBaru, sandiBaruValid, sandiTerlaluUmum } from './sandi';

describe('masalahSandiBaru', () => {
  it('kosong dianggap belum diisi', () => assert.equal(masalahSandiBaru(''), null));
  it('kurang dari 8 karakter ditolak', () => assert.match(masalahSandiBaru('abc1234') ?? '', /minimal 8/));
  it('hanya spasi / kurang dari 8 setelah dipangkas ditolak', () => {
    assert.match(masalahSandiBaru('        ') ?? '', /minimal 8/);
    assert.match(masalahSandiBaru('  abc  ') ?? '', /spasi di awal\/akhir tidak dihitung/);
  });
  it('lebih dari 128 karakter ditolak', () => assert.match(masalahSandiBaru('a1'.repeat(65)) ?? '', /maksimal 128/));
  it('sandi umum ditolak dengan pesan yang sama dengan BE', () => {
    assert.equal(masalahSandiBaru('password123'), 'Kata sandi terlalu mudah ditebak. Pilih sandi lain yang lebih unik');
  });
  it('sandi unik 8 karakter diterima', () => assert.equal(masalahSandiBaru('hijau-7Daun'), null));
});

describe('aturan sandi baru (sama dengan BE B-4)', () => {
  it('lemah_ditolak', () => {
    for (const lemah of [
      '        ',
      '  abc  ',
      'aaaaaaaa',
      '12345678',
      '87654321',
      'abcdefgh',
      'ABCDEFGH',
      'Aaaa1111',
      'abababab',
      'qwertyui',
      'asdfghjk',
      'asdfghjk99',
      'zxcvbnm123',
      'Password1',
      'Password1!',
      'Qwerty123',
      'admin123',
      'Admin2026',
      'rumahpilah',
      'RumahPilah2026!',
      'banksampah',
      'BankSampah123',
      'p@ssw0rd'
    ]) {
      assert.equal(sandiBaruValid(lemah), false, JSON.stringify(lemah));
    }
    assert.equal(sandiTerlaluUmum('Password1'), true);
  });

  it('kuat_diterima', () => {
    for (const kuat of ['Jeruk#Manis42', 'Qwerty-Kuat-2026!', 'kopi-susu-gula-aren', 'Tr0pis!Bandung_7', 'seroja biru 9182']) {
      assert.equal(sandiBaruValid(kuat), true, kuat);
      assert.equal(masalahSandiBaru(kuat), null, kuat);
    }
  });

  it('deretan angka berputar dan menurun ditolak', () => {
    for (const s of ['89012345', '01234567', '98765432']) assert.equal(sandiTerlaluUmum(s), true, s);
  });
});
