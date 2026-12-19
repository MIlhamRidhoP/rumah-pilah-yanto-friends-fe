/**
 * Aturan nama di klien (K3, B-10); kasusnya mengikuti BE (`common/validation.ts`). Jalankan dari repo BE (yang punya tsx), mis.:
 *   pnpm exec tsx --test ../rumah-pilah-yanto-friends-fe/src/lib/nama.spec.ts
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { masalahTandaKurung, PESAN_NAMA_TAK_TAMPAK, PESAN_NAMA_TANDA_KURUNG } from './nama';

describe('masalahTandaKurung', () => {
  it('nama biasa dan emoji sah diterima', () => {
    for (const ok of ['Bank Sampah Melati', 'Budi Santoso', 'Hijau ❤️', '1️⃣ Satu']) {
      assert.equal(masalahTandaKurung(ok), null, ok);
    }
  });
  it('tanda kurung ditolak', () => assert.equal(masalahTandaKurung('a<b'), PESAN_NAMA_TANDA_KURUNG));
  it('karakter kendali, bidi, lebar-nol, dan pengisi tak terlihat ditolak', () => {
    for (const buruk of ['a\u0000b', 'a\u202Eb', 'a\u200Bb', 'a\u2060b', 'a\u3164b', 'a\u2800b', 'a\uFEFFb', 'a\u{E0041}b']) {
      assert.equal(masalahTandaKurung(buruk), PESAN_NAMA_TAK_TAMPAK, JSON.stringify(buruk));
    }
  });
  it('FE0F yang tidak menempel pada emoji ditolak (nama tampak kosong)', () => {
    assert.equal(masalahTandaKurung('️'), PESAN_NAMA_TAK_TAMPAK);
    assert.equal(masalahTandaKurung('ab️'), PESAN_NAMA_TAK_TAMPAK);
    assert.equal(masalahTandaKurung('a\uFE0Eb'), PESAN_NAMA_TAK_TAMPAK);
  });
});
