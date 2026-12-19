/**
 * Rincian poin setoran: poin = round(kg x pts/kg) + bonus keaktifan (bukan total poin dibagi berat). Jalankan dari repo BE (yang punya tsx):
 *   pnpm exec tsx --test ../rumah-pilah-yanto-friends-fe/src/lib/points.spec.ts
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { rincianPoinSetoran } from './points';

const id = (n: number) => n.toLocaleString('id-ID');

describe('rincianPoinSetoran', () => {
  it('2,5 kg x 3 pts/kg = 8 pts + bonus 1 = 9 pts (bukan 4 pts/kg)', () => {
    const r = rincianPoinSetoran(2.5, 3, 1, 9);
    assert.equal(r.beratPoints, 8);
    assert.equal(r.bonus, 1);
    assert.equal(r.teks('2,5', id), '2,5 kg × 3 pts/kg = 8 pts + bonus keaktifan 1 pts = 9 pts');
  });
  it('estimasi (tanpa total) memakai bonus aturan', () => {
    assert.equal(rincianPoinSetoran(2.5, 3, 1).total, 9);
  });
  it('tanpa bonus: bonus tidak ditampilkan', () => {
    assert.equal(rincianPoinSetoran(2, 3, 1, 6).teks('2', id), '2 kg × 3 pts/kg = 6 pts');
  });
});
