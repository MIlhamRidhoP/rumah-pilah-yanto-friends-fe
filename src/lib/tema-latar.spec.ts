import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

/*
 * Token warna lama (`bg-*-soft`) bernilai tetap, jadi selalu terang. Bila dipakai di layar aplikasi 1.0 yang punya mode gelap,
 * globals.css wajib memberi nilai gelapnya; tanpa itu ikon dan teks terang hilang di atasnya.
 */
const SRC = join(process.cwd(), 'src');
const FOLDER = ['app/app', 'components/anggota-1', 'components/staf-1', 'components/pwa-1', 'components/app-shell'];

const berkas = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? berkas(p) : p.endsWith('.tsx') ? [p] : [];
  });

describe('latar lama di layar bermode gelap', () => {
  it('setiap bg-*-soft yang dipakai punya nilai gelap di globals.css', () => {
    const css = readFileSync(join(SRC, 'app/globals.css'), 'utf8');
    const dipakai = new Set(FOLDER.flatMap((f) => berkas(join(SRC, f))).flatMap((f) => readFileSync(f, 'utf8').match(/\bbg-[a-z]+-soft\b/g) ?? []));
    const tanpaGelap = [...dipakai].filter((k) => !css.includes(`html.dark:has([data-tema='1.0'])) .${k} {`));
    assert.deepEqual(tanpaGelap, []);
  });
});
