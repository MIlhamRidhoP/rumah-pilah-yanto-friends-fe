import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { pesanRentang } from './rentang';

describe('pesanRentang', () => {
  it('menerima nilai di dalam rentang termasuk batasnya', () => {
    for (const v of ['1', '50', '365']) assert.equal(pesanRentang(v, { min: 1, max: 365, bulat: true }), undefined);
    assert.equal(pesanRentang('0.5', { min: 0, max: 1 }), undefined);
  });
  it('menolak nilai di luar rentang, pecahan pada isian bulat, dan bukan angka', () => {
    for (const v of ['0', '-1', '366', 'abc']) assert.match(pesanRentang(v, { min: 1, max: 365, bulat: true }) ?? '', /Di luar rentang/);
    assert.match(pesanRentang('1.5', { min: 1, max: 365, bulat: true }) ?? '', /bilangan bulat/);
  });
  it('kosong hanya sah bila diizinkan', () => {
    assert.match(pesanRentang('', { min: 1, max: 5 }) ?? '', /Wajib diisi/);
    assert.equal(pesanRentang('', { min: 1, max: 5, bolehKosong: true }), undefined);
  });
});
