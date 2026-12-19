/**
 * PERBAIKAN-4 (B34, UI06): logika 401 -> perbarui sesi sekali -> ulangi; keluar hanya bila pembaruan gagal, dengan alasan.
 * FE belum punya pelari tes; jalankan dari repo BE (yang punya tsx):
 *   pnpm exec tsx --test ../yanto-friends-rumah-pilah-fe/src/lib/session-retry.spec.ts
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  callWithSessionRetry,
  sesiDitolak,
  isTokenStale,
  sessionEndedPath,
  sessionEndMessageFromSearch,
  singleFlight,
  type RefreshedSession,
  type SessionEndReason
} from './session-retry';

class Http401 extends Error {
  status = 401;
}
const isUnauthorized = (err: unknown) => err instanceof Http401;

/** BE palsu: hanya token yang ada di `valid` yang diterima. */
function harness(opts: { token: string | null; valid: string[]; refreshed: RefreshedSession | null }) {
  const calls: (string | null)[] = [];
  const ended: (SessionEndReason | null)[] = [];
  let refreshes = 0;
  const deps = {
    token: opts.token,
    call: async (t: string | null) => {
      calls.push(t);
      if (!t || !opts.valid.includes(t)) throw new Http401('Unauthorized');
      return `ok:${t}`;
    },
    isUnauthorized,
    refreshSession: async () => {
      refreshes += 1;
      return opts.refreshed;
    },
    endSession: (r: SessionEndReason | null) => {
      ended.push(r);
    }
  };
  return { deps, calls, ended, refreshes: () => refreshes };
}

describe('B34: 401 karena token akses kedaluwarsa', () => {
  it('token_lama_ditolak_sesi_diperbarui_sekali_lalu_permintaan_diulang_tanpa_keluar', async () => {
    const h = harness({ token: 'lama', valid: ['baru'], refreshed: { accessToken: 'baru' } });
    assert.equal(await callWithSessionRetry(h.deps), 'ok:baru');
    assert.deepEqual(h.calls, ['lama', 'baru']);
    assert.equal(h.refreshes(), 1);
    assert.deepEqual(h.ended, [], 'tidak keluar');
  });

  it('permintaan_yang_berhasil_tidak_memicu_pembaruan', async () => {
    const h = harness({ token: 't', valid: ['t'], refreshed: { accessToken: 'lain' } });
    assert.equal(await callWithSessionRetry(h.deps), 'ok:t');
    assert.equal(h.refreshes(), 0);
  });

  it('galat_selain_401_diteruskan_tanpa_pembaruan', async () => {
    const h = harness({ token: 't', valid: ['t'], refreshed: null });
    h.deps.call = async () => {
      throw new Error('500');
    };
    await assert.rejects(callWithSessionRetry(h.deps), /500/);
    assert.equal(h.refreshes(), 0);
    assert.deepEqual(h.ended, []);
  });
});

describe('UI06: keluar paksa hanya bila pembaruan gagal, dengan alasan', () => {
  it('refresh_ditolak_karena_akses_dicabut_keluar_dengan_alasan_dicabut', async () => {
    const h = harness({ token: 'lama', valid: [], refreshed: { accessToken: 'lama', error: 'RefreshFailed', endReason: 'dicabut' } });
    await assert.rejects(callWithSessionRetry(h.deps), Http401);
    assert.deepEqual(h.ended, ['dicabut']);
    assert.deepEqual(h.calls, ['lama'], 'tidak diulang');
  });

  it('refresh_gagal_tanpa_alasan_jatuh_ke_berakhir', async () => {
    const h = harness({ token: 'lama', valid: [], refreshed: { accessToken: 'lama', error: 'RefreshFailed' } });
    await assert.rejects(callWithSessionRetry(h.deps), Http401);
    assert.deepEqual(h.ended, ['berakhir']);
  });

  it('sesi_sudah_hilang_misal_keluar_di_tab_lain_keluar_tanpa_pesan', async () => {
    const h = harness({ token: 'lama', valid: [], refreshed: null });
    await assert.rejects(callWithSessionRetry(h.deps), Http401);
    assert.deepEqual(h.ended, [null]);
  });

  it('tanpa_token_sama_sekali_keluar_tanpa_pesan_dan_tanpa_pembaruan', async () => {
    const h = harness({ token: null, valid: [], refreshed: { accessToken: 'x' } });
    await assert.rejects(callWithSessionRetry(h.deps), Http401);
    assert.equal(h.refreshes(), 0);
    assert.deepEqual(h.ended, [null]);
  });

  it('401_galat_domain_dengan_sesi_sah_tidak_mengeluarkan_pengguna', async () => {
    // Mis. DELETE /auth/me dengan kata sandi salah membalas 401; sesi tetap sah dan token tidak berubah.
    const h = harness({ token: 't', valid: [], refreshed: { accessToken: 't' } });
    await assert.rejects(callWithSessionRetry(h.deps), Http401);
    assert.deepEqual(h.ended, []);
    assert.deepEqual(h.calls, ['t'], 'tidak diulang dengan token yang sama');
  });

  it('401_lagi_setelah_token_baru_tidak_mengeluarkan_dan_tidak_berulang_tanpa_batas', async () => {
    const h = harness({ token: 'lama', valid: [], refreshed: { accessToken: 'baru' } });
    await assert.rejects(callWithSessionRetry(h.deps), Http401);
    assert.deepEqual(h.calls, ['lama', 'baru']);
    assert.equal(h.refreshes(), 1);
    assert.deepEqual(h.ended, []);
  });
});

describe('401 isian salah', () => {
  it('kode_2fa_atau_sandi_salah_bukan_sesi_mati', () => {
    assert.equal(sesiDitolak(401, 'MFA_CODE_INVALID'), false);
    assert.equal(sesiDitolak(401, 'INVALID_CREDENTIALS'), false);
    assert.equal(sesiDitolak(401, 'MFA_SESSION_INVALID'), true);
    assert.equal(sesiDitolak(401), true);
    assert.equal(sesiDitolak(403), false);
  });
});

describe('pembaruan bersamaan dan pesan login', () => {
  it('singleFlight_menggabungkan_pembaruan_bersamaan', async () => {
    let n = 0;
    const refresh = singleFlight(async () => {
      n += 1;
      await new Promise((r) => setTimeout(r, 10));
      return n;
    });
    const results = await Promise.all([refresh(), refresh(), refresh()]);
    assert.deepEqual(results, [1, 1, 1]);
    assert.equal(await refresh(), 2, 'setelah selesai, panggilan berikutnya memperbarui lagi');
  });

  it('jalur_dan_pesan_login_tanpa_data_pribadi_dan_nilai_asing_diabaikan', () => {
    assert.equal(sessionEndedPath(null), '/login');
    assert.equal(sessionEndedPath('dicabut'), '/login?sesi=dicabut');
    assert.match(sessionEndMessageFromSearch('?sesi=dicabut') ?? '', /perubahan akun, kata sandi/);
    assert.match(sessionEndMessageFromSearch('?callbackUrl=%2Fapp&sesi=kedaluwarsa') ?? '', /kedaluwarsa/);
    assert.equal(sessionEndMessageFromSearch('?sesi=<script>'), null);
    assert.equal(sessionEndMessageFromSearch('?sesi=toString'), null);
    assert.equal(sessionEndMessageFromSearch(''), null);
  });
});

/** JWT tak bertanda tangan untuk uji: hanya payload `exp` yang dibaca klien. */
function jwtWithExp(expSeconds: number | undefined): string {
  const enc = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  return `${enc({ alg: 'none' })}.${enc(expSeconds === undefined ? { sub: 'u' } : { sub: 'u', exp: expSeconds })}.sig`;
}

describe('RGS04: token yang hampir kedaluwarsa diperbarui sebelum dikirim', () => {
  const now = Date.UTC(2026, 10, 21, 10, 0, 0);

  it('isTokenStale_membaca_exp_dengan_margin', () => {
    assert.equal(isTokenStale(jwtWithExp(now / 1000 + 60), now), false, 'sisa 60 detik masih segar');
    assert.equal(isTokenStale(jwtWithExp(now / 1000 + 5), now), true, 'sisa 5 detik dianggap basi');
    assert.equal(isTokenStale(jwtWithExp(now / 1000 - 1), now), true, 'sudah lewat');
  });

  it('token_tanpa_exp_atau_rusak_tidak_dianggap_basi', () => {
    assert.equal(isTokenStale(jwtWithExp(undefined), now), false);
    assert.equal(isTokenStale('bukan-jwt', now), false);
    assert.equal(isTokenStale('a.%%%.c', now), false);
  });

  it('token_basi_diperbarui_dulu_sehingga_tidak_ada_401', async () => {
    const h = harness({ token: 'lama', valid: ['baru'], refreshed: { accessToken: 'baru' } });
    const result = await callWithSessionRetry({ ...h.deps, isStale: (t: string) => t === 'lama' });
    assert.equal(result, 'ok:baru');
    assert.deepEqual(h.calls, ['baru'], 'permintaan pertama langsung memakai token baru');
    assert.equal(h.refreshes(), 1);
    assert.deepEqual(h.ended, []);
  });

  it('pembaruan_awal_gagal_tetap_lewat_jalur_401_dan_keluar_dengan_alasan', async () => {
    const h = harness({ token: 'lama', valid: [], refreshed: { error: 'RefreshAccessTokenError', endReason: 'dicabut' } });
    await assert.rejects(callWithSessionRetry({ ...h.deps, isStale: () => true }));
    assert.deepEqual(h.ended, ['dicabut']);
  });

  it('token_segar_tidak_memicu_pembaruan_awal', async () => {
    const h = harness({ token: 't', valid: ['t'], refreshed: { accessToken: 'lain' } });
    assert.equal(await callWithSessionRetry({ ...h.deps, isStale: () => false }), 'ok:t');
    assert.equal(h.refreshes(), 0);
  });
});
