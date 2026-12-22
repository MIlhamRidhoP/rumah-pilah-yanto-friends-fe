/**
 * R-3: kunci dan enum mentah dipetakan ke label Indonesia.
 * Jalankan dari repo BE: pnpm exec tsx --tsconfig ../rumah-pilah-yanto-friends-fe/tsconfig.json --test ../rumah-pilah-yanto-friends-fe/src/lib/label-mentah.spec.ts
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { labelKunciData, labelNilaiData } from './label-mentah';

describe('labelKunciData', () => {
  it('kunci dikenal dipetakan, kunci tak dikenal dirapikan', () => {
    assert.equal(labelKunciData('contactName'), 'Nama narahubung');
    assert.equal(labelKunciData('title.memberName'), 'Anggota');
    assert.equal(labelKunciData('title.thresholdKg'), 'Batas (kg)');
    assert.equal(labelKunciData('title.thresholdDays'), 'Batas (hari)');
    assert.equal(labelKunciData('title.thresholdPercent'), 'Batas (%)');
    assert.equal(labelKunciData('pointsPerKgTotal'), 'Points per kg total');
  });
  it('id/kode (angka atau tanda hubung) dibiarkan', () => {
    assert.equal(labelKunciData('a1b2-c3'), 'a1b2-c3');
  });
});

describe('labelNilaiData', () => {
  it('enum umum dan kategori produk', () => {
    assert.equal(labelNilaiData('status', 'PENDING'), 'Menunggu');
    assert.equal(labelNilaiData('category', 'PILAHAN'), 'Pilahan');
    assert.equal(labelNilaiData('category', 'PLASTIK'), 'Plastik');
    assert.equal(labelNilaiData('method', 'AMBIL_DI_KOMUNITAS'), 'Diambil di komunitas');
    assert.equal(labelNilaiData('targetType', 'POST'), 'Postingan');
  });
  it('kode bergaris bawah tak dikenal dirapikan; teks bebas tidak disentuh', () => {
    assert.equal(labelNilaiData(undefined, 'SOME_NEW_STATE'), 'Some new state');
    assert.equal(labelNilaiData('name', 'Bank Sampah Melati'), 'Bank Sampah Melati');
  });
});
