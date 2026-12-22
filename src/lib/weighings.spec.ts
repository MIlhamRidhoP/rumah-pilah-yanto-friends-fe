/**
 * Validasi berat total setoran di klien (BE B-3: tidak boleh 0, maksimal 5.000 kg, total klien = jumlah baris). Jalankan dari repo BE:
 *   pnpm exec tsx --test ../rumah-pilah-yanto-friends-fe/src/lib/weighings.spec.ts
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BATAS_BERAT_SETORAN_KG, bulatkanKg, galatBeratSetoran } from './weighings';

describe('galatBeratSetoran', () => {
  it('0 dan negatif ditolak', () => {
    assert.equal(galatBeratSetoran(0), 'Total berat setoran harus lebih dari 0 kg');
    assert.equal(galatBeratSetoran(-1), 'Total berat setoran harus lebih dari 0 kg');
    assert.equal(galatBeratSetoran(0.004), 'Total berat setoran harus lebih dari 0 kg');
  });
  it('batas 5.000 kg: tepat 5.000 sah, di atasnya ditolak', () => {
    assert.equal(BATAS_BERAT_SETORAN_KG, 5000);
    assert.equal(galatBeratSetoran(5000), null);
    assert.equal(galatBeratSetoran(5000.01), 'Berat setoran maksimal 5.000 kg per setoran');
    assert.equal(galatBeratSetoran(100000), 'Berat setoran maksimal 5.000 kg per setoran');
  });
  it('berat wajar diterima', () => assert.equal(galatBeratSetoran(12.5), null));
});

describe('bulatkanKg', () => {
  it('2 desimal, jumlah float tidak melenceng dari jumlah baris', () => {
    assert.equal(bulatkanKg(0.1 + 0.2), 0.3);
    assert.equal(bulatkanKg(1.005 + 2.115), 3.12);
  });
});
