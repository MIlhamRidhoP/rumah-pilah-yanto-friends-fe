/**
 * Validasi callbackUrl login dan penerusan ke alur MFA (temuan QA A09).
 * FE belum punya pelari tes; jalankan dari repo BE (yang punya tsx):
 *   pnpm exec tsx --tsconfig ../yanto-friends-rumah-pilah-fe/tsconfig.json --test ../yanto-friends-rumah-pilah-fe/src/lib/callback-url.spec.ts
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mfaPathWithCallback, safeCallbackUrl, sanitizeCallbackUrl } from './callback-url';

describe('sanitizeCallbackUrl & safeCallbackUrl', () => {
  it('menerima jalur relatif internal sah, termasuk nilai dari middleware', () => {
    assert.equal(sanitizeCallbackUrl('/app/tabungan'), '/app/tabungan');
    assert.equal(sanitizeCallbackUrl('/admin/dashboard'), '/admin/dashboard');
    assert.equal(sanitizeCallbackUrl('/app/pasar/keranjang'), '/app/pasar/keranjang');
    assert.equal(sanitizeCallbackUrl('/app/tabungan?tab=poin'), '/app/tabungan?tab=poin');
    assert.equal(sanitizeCallbackUrl('/app/komunitas?tab=event#atas'), '/app/komunitas?tab=event#atas');
    assert.equal(sanitizeCallbackUrl('/app/login-info'), '/app/login-info');

    assert.equal(safeCallbackUrl('?callbackUrl=%2Fapp%2Ftabungan'), '/app/tabungan');
    assert.equal(safeCallbackUrl('?callbackUrl=%2Fadmin%2Fdashboard'), '/admin/dashboard');
  });

  it('menolak URL eksternal, protocol-relative, backslash, dan skema lain', () => {
    const blocked = [
      '//evil.com',
      '//evil.com/app',
      '/\\evil',
      '/\\evil.com',
      '/app\\evil',
      'http://evil.com',
      'https://evil.com/app',
      'javascript:alert(1)',
      'data:text/html,hi',
      'app/tabungan'
    ];
    for (const raw of blocked) {
      assert.equal(sanitizeCallbackUrl(raw), '/', `harus menolak ${JSON.stringify(raw)}`);
    }
  });

  it('menolak /login, /login/mfa*, serta traversal polos dan ter-encode', () => {
    const blocked = [
      '/login',
      '/login/',
      '/login?callbackUrl=/app',
      '/login#top',
      '/login/mfa',
      '/login/mfa/',
      '/login/mfa?callbackUrl=/app',
      '/login/mfa/enroll',
      '/login/mfa/enroll?x=1',
      '/app/../login',
      '/app/../login/mfa',
      '/app/%2e%2e/login',
      '/app/%2E%2E/login/mfa',
      '/app/%2e%2e/login/mfa/enroll'
    ];
    for (const raw of blocked) {
      assert.equal(sanitizeCallbackUrl(raw), '/', `harus menolak ${JSON.stringify(raw)}`);
    }
  });

  it('menolak input kosong, spasi di tepi, dan karakter kontrol', () => {
    assert.equal(sanitizeCallbackUrl(null), '/');
    assert.equal(sanitizeCallbackUrl(undefined), '/');
    assert.equal(sanitizeCallbackUrl(''), '/');
    assert.equal(sanitizeCallbackUrl('   '), '/');
    assert.equal(sanitizeCallbackUrl(' /app/tabungan'), '/');
    assert.equal(sanitizeCallbackUrl('/app/tabungan '), '/');
    assert.equal(sanitizeCallbackUrl('/app/tabungan\r\n'), '/');
    assert.equal(sanitizeCallbackUrl('/app/\t/evil'), '/');
    assert.equal(safeCallbackUrl(''), '/');
  });
});

describe('mfaPathWithCallback', () => {
  it('meneruskan callbackUrl sah ke /login/mfa dan /login/mfa/enroll', () => {
    const mfaUrl = mfaPathWithCallback('/login/mfa', '?callbackUrl=%2Fapp%2Ftabungan');
    assert.equal(mfaUrl, '/login/mfa?callbackUrl=%2Fapp%2Ftabungan');
    assert.equal(safeCallbackUrl(mfaUrl.slice(mfaUrl.indexOf('?'))), '/app/tabungan');

    const enrollUrl = mfaPathWithCallback('/login/mfa/enroll', '?callbackUrl=%2Fadmin%2Fdashboard');
    assert.equal(enrollUrl, '/login/mfa/enroll?callbackUrl=%2Fadmin%2Fdashboard');
    assert.equal(safeCallbackUrl(enrollUrl.slice(enrollUrl.indexOf('?'))), '/admin/dashboard');

    const withQuery = mfaPathWithCallback('/login/mfa', '?callbackUrl=%2Fapp%2Ftabungan%3Ftab%3Dpoin');
    assert.equal(safeCallbackUrl(withQuery.slice(withQuery.indexOf('?'))), '/app/tabungan?tab=poin');
  });

  it('tidak menyertakan callbackUrl bila kosong, akar, atau berbahaya', () => {
    assert.equal(mfaPathWithCallback('/login/mfa', ''), '/login/mfa');
    assert.equal(mfaPathWithCallback('/login/mfa', '?callbackUrl=%2F'), '/login/mfa');
    assert.equal(mfaPathWithCallback('/login/mfa', '?callbackUrl=%2F%2Fevil.com'), '/login/mfa');
    assert.equal(mfaPathWithCallback('/login/mfa', '?callbackUrl=%2F%5Cevil'), '/login/mfa');
    assert.equal(mfaPathWithCallback('/login/mfa/enroll', '?callbackUrl=%2Fapp%2F%252e%252e%2Flogin'), '/login/mfa/enroll');
    assert.equal(mfaPathWithCallback('/login/mfa/enroll', '?callbackUrl=%2Flogin%2Fmfa'), '/login/mfa/enroll');
  });
});
