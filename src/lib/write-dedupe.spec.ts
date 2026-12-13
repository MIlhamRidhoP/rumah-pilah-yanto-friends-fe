/**
 * Klik ganda tidak mengirim permintaan tulis yang sama dua kali (temuan QA RGS01, RGD01-RGD04, RGD06).
 * FE belum punya pelari tes; jalankan dari repo BE (yang punya tsx):
 *   pnpm exec tsx --tsconfig ../yanto-friends-rumah-pilah-fe/tsconfig.json --test ../yanto-friends-rumah-pilah-fe/src/lib/write-dedupe.spec.ts
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { dedupeWrite, writeRequestKey } from './write-dedupe';

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('writeRequestKey', () => {
  it('GET dan tanpa metode tidak didedup', () => {
    assert.equal(writeRequestKey('/rewards', undefined), null);
    assert.equal(writeRequestKey('/rewards', { method: 'GET' }), null);
  });

  it('FormData (unggah) tidak didedup', () => {
    assert.equal(writeRequestKey('/uploads', { method: 'POST', body: new FormData() }), null);
  });

  it('metode, path, query, dan isi menentukan kunci', () => {
    const a = writeRequestKey('/stock', { method: 'POST', body: { delta: 5 } });
    assert.equal(a, writeRequestKey('/stock', { method: 'POST', body: { delta: 5 } }));
    assert.notEqual(a, writeRequestKey('/stock', { method: 'POST', body: { delta: 6 } }));
    assert.notEqual(a, writeRequestKey('/stock', { method: 'PATCH', body: { delta: 5 } }));
    assert.notEqual(a, writeRequestKey('/stock/2', { method: 'POST', body: { delta: 5 } }));
    assert.notEqual(
      writeRequestKey('/x', { method: 'POST', query: { a: 1 } }),
      writeRequestKey('/x', { method: 'POST', query: { a: 2 } })
    );
  });
});

describe('dedupeWrite', () => {
  it('permintaan sama yang masih berjalan: dikirim sekali, kedua pemanggil dapat hasil yang sama', async () => {
    let calls = 0;
    const d = deferred<string>();
    const send = () => {
      calls += 1;
      return d.promise;
    };
    const first = dedupeWrite('POST /redeem {"rewardId":"r1"}', send);
    const second = dedupeWrite('POST /redeem {"rewardId":"r1"}', send);
    d.resolve('ok');
    assert.deepEqual(await Promise.all([first, second]), ['ok', 'ok']);
    assert.equal(calls, 1);
  });

  it('galat dibagi ke kedua pemanggil, dan sesudah selesai permintaan berikutnya dikirim lagi', async () => {
    let calls = 0;
    const send = () => {
      calls += 1;
      return Promise.reject(new Error('gagal'));
    };
    const key = 'POST /posts {"body":"halo"}';
    await Promise.all([
      assert.rejects(dedupeWrite(key, send), /gagal/),
      assert.rejects(dedupeWrite(key, send), /gagal/)
    ]);
    assert.equal(calls, 1);
    await assert.rejects(dedupeWrite(key, send), /gagal/);
    assert.equal(calls, 2, 'kirim ulang sesudah selesai tetap boleh');
  });

  it('kunci null atau berbeda tidak saling menahan', async () => {
    let calls = 0;
    const send = async () => {
      calls += 1;
      return calls;
    };
    await Promise.all([dedupeWrite(null, send), dedupeWrite(null, send)]);
    await Promise.all([dedupeWrite('POST /a {}', send), dedupeWrite('POST /b {}', send)]);
    assert.equal(calls, 4);
  });
});
