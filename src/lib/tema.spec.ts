/**
 * Pilihan tema (mode gelap 1.0): nilai tersimpan, keputusan gelap/terang, dan skrip awal di <head>.
 * FE belum punya pelari tes; jalankan dari repo BE (yang punya tsx):
 *   pnpm exec tsx --tsconfig ../yanto-friends-rumah-pilah-fe/tsconfig.json --test ../yanto-friends-rumah-pilah-fe/src/lib/tema.spec.ts
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { KUNCI_TEMA, SKRIP_TEMA_AWAL, bacaPilihanTema, perluGelap } from './tema';

describe('bacaPilihanTema', () => {
  it('menerima tiga nilai sah', () => {
    assert.equal(bacaPilihanTema('gelap'), 'gelap');
    assert.equal(bacaPilihanTema('terang'), 'terang');
    assert.equal(bacaPilihanTema('sistem'), 'sistem');
  });
  it('nilai kosong atau tak dikenal jatuh ke sistem', () => {
    assert.equal(bacaPilihanTema(null), 'sistem');
    assert.equal(bacaPilihanTema(undefined), 'sistem');
    assert.equal(bacaPilihanTema(''), 'sistem');
    assert.equal(bacaPilihanTema('dark'), 'sistem');
  });
});

describe('perluGelap', () => {
  it('sistem mengikuti HP', () => {
    assert.equal(perluGelap('sistem', true, '/app/beranda'), true);
    assert.equal(perluGelap('sistem', false, '/app'), false);
  });
  it('pilihan manual menang atas HP', () => {
    assert.equal(perluGelap('gelap', false, '/login'), true);
    assert.equal(perluGelap('terang', true, '/app'), false);
  });
  it('Admin selalu terang', () => {
    assert.equal(perluGelap('gelap', true, '/admin'), false);
    assert.equal(perluGelap('gelap', true, '/admin/anggota'), false);
    assert.equal(perluGelap('gelap', true, '/administrasi'), true);
  });
});

function jalankanSkrip(opsi: { simpan?: string | null; lemparSimpan?: boolean; hpGelap: boolean; path: string }): boolean {
  const kelas = new Set<string>();
  const localStorage = {
    getItem(k: string) {
      if (opsi.lemparSimpan) throw new Error('SecurityError');
      return k === KUNCI_TEMA ? (opsi.simpan ?? null) : null;
    }
  };
  const matchMedia = (q: string) => ({ matches: q === '(prefers-color-scheme: dark)' && opsi.hpGelap });
  const location = { pathname: opsi.path };
  const document = {
    documentElement: {
      classList: {
        toggle(nama: string, nyala: boolean) {
          if (nyala) kelas.add(nama);
          else kelas.delete(nama);
        }
      }
    }
  };
  new Function('localStorage', 'matchMedia', 'location', 'document', SKRIP_TEMA_AWAL)(localStorage, matchMedia, location, document);
  return kelas.has('dark');
}

describe('SKRIP_TEMA_AWAL', () => {
  it('memasang dark untuk pilihan gelap', () => {
    assert.equal(jalankanSkrip({ simpan: 'gelap', hpGelap: false, path: '/app' }), true);
  });
  it('tidak memasang dark di Admin', () => {
    assert.equal(jalankanSkrip({ simpan: 'gelap', hpGelap: true, path: '/admin/x' }), false);
  });
  it('sistem mengikuti HP gelap', () => {
    assert.equal(jalankanSkrip({ simpan: null, hpGelap: true, path: '/login' }), true);
    assert.equal(jalankanSkrip({ simpan: 'sistem', hpGelap: false, path: '/login' }), false);
  });
  it('localStorage melempar galat: tidak melempar, ikut HP', () => {
    assert.equal(jalankanSkrip({ lemparSimpan: true, hpGelap: true, path: '/app' }), true);
  });
});
