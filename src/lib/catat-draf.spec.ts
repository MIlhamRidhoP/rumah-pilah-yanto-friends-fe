import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  UMUR_SALINAN_MS,
  bacaDrafKerja,
  daftarSalinan,
  hapusDrafKerja,
  hapusSalinan,
  pulihkanSalinan,
  simpanSalinan,
  tulisDrafKerja,
  type CatatDraft
} from './catat-draf';

class Penyimpanan {
  private m = new Map<string, string>();
  get length() {
    return this.m.size;
  }
  key(i: number) {
    return [...this.m.keys()][i] ?? null;
  }
  getItem(k: string) {
    return this.m.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
}

const draf = (membershipId: string, kg: number): CatatDraft => ({
  anggota: { membershipId, memberCode: 'A1', komunitasName: 'K', isGuest: false, name: `Anggota ${membershipId}` },
  qtyByItem: kg > 0 ? { item: kg } : {},
  notes: '',
  weighedDate: '2026-12-22',
  clientRequestId: `kunci-${membershipId}`
});

describe('Salinan draf catat setoran', () => {
  beforeEach(() => {
    (globalThis as { window?: unknown }).window = { localStorage: new Penyimpanan(), sessionStorage: new Penyimpanan() };
  });

  it('bertahan setelah tab ditutup dan kunci idempotennya tetap', () => {
    tulisDrafKerja(draf('m1', 2));
    simpanSalinan('u1', 'k1', draf('m1', 2));
    hapusDrafKerja(); // tab ditutup
    pulihkanSalinan('u1', 'k1', 'm1');
    assert.equal(bacaDrafKerja()?.clientRequestId, 'kunci-m1');
    assert.equal(bacaDrafKerja()?.dipulihkan, true);
  });

  it('dua anggota tidak saling menimpa; petugas dan komunitas lain tidak melihatnya', () => {
    simpanSalinan('u1', 'k1', draf('m1', 2));
    simpanSalinan('u1', 'k1', draf('m2', 3));
    assert.deepEqual(daftarSalinan('u1', 'k1').map((d) => d.anggota.membershipId).sort((a, b) => a.localeCompare(b)), ['m1', 'm2']);
    assert.equal(daftarSalinan('u2', 'k1').length, 0);
    assert.equal(daftarSalinan('u1', 'k2').length, 0);
    hapusSalinan('u1', 'm1');
    assert.equal(daftarSalinan('u1', 'k1').length, 1);
  });

  it('draf tanpa berat tidak disimpan dan salinan kedaluwarsa dibuang', () => {
    simpanSalinan('u1', 'k1', draf('m1', 2));
    simpanSalinan('u1', 'k1', draf('m1', 0));
    assert.equal(daftarSalinan('u1', 'k1').length, 0);
    simpanSalinan('u1', 'k1', draf('m2', 1));
    assert.equal(daftarSalinan('u1', 'k1', Date.now() + UMUR_SALINAN_MS + 1000).length, 0);
    assert.equal(daftarSalinan('u1', 'k1').length, 0, 'sudah dihapus dari penyimpanan');
  });

  it('draf kerja tab ini tidak ditimpa salinan lama', () => {
    simpanSalinan('u1', 'k1', draf('m1', 2));
    tulisDrafKerja(draf('m1', 5));
    pulihkanSalinan('u1', 'k1', 'm1');
    assert.equal(bacaDrafKerja()?.qtyByItem.item, 5);
  });
});
