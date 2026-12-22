'use client';

import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp } from 'lucide-react';
import type { UseQueryResult } from '@tanstack/react-query';
import type { PaginatedData } from '@green-community/types';
import { useApi } from '@/hooks/use-api';
import { Lencana, Tombol, tampilkanToastBerhasil } from '@/components/admin-1';
import type { AdminArticle } from '@/components/pengetahuan/article-editor';
import { LABEL_AKSES, LABEL_STATUS, muatUlangKonten, pesanGalat } from './data';

/**
 * Kartu FAQ pusat (frame 157535 dan Mode ubah urutan 289113): daftar berurut dengan tombol Ubah. "Ubah urutan" membuka mode ubah urutan
 * (Naik / Turun per baris); "Simpan urutan" mengirim PATCH /knowledge-hub/faq/order [{ id, sortOrder }] (hanya Super Admin, tercatat di audit).
 */
export function KartuFaq({ query, faq, bolehKelola, onTambah, onUbah }: { query: UseQueryResult<PaginatedData<AdminArticle>>; faq: AdminArticle[]; /** Hanya Super Admin; Admin Wilayah membaca saja. */ bolehKelola: boolean; onTambah: () => void; onUbah: (a: AdminArticle) => void }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const [mode, setMode] = React.useState(false);
  const [urutan, setUrutan] = React.useState<AdminArticle[]>([]);
  const [galat, setGalat] = React.useState<string | undefined>();

  const awal = faq.map((a) => a.id).join('|');
  const berubah = mode && urutan.map((a) => a.id).join('|') !== awal;

  const simpan = useMutation({
    mutationFn: () => api('/knowledge-hub/faq/order', { method: 'PATCH', body: urutan.map((a, i) => ({ id: a.id, sortOrder: i + 1 })) }),
    onSuccess: () => {
      muatUlangKonten(queryClient);
      tampilkanToastBerhasil('Urutan FAQ disimpan', 'Tercatat di jejak audit.');
      setMode(false);
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal menyimpan urutan FAQ.'))
  });

  const mulai = () => {
    setUrutan(faq);
    setGalat(undefined);
    setMode(true);
  };
  const pindah = (i: number, arah: -1 | 1) =>
    setUrutan((lama) => {
      const j = i + arah;
      if (j < 0 || j >= lama.length) return lama;
      const baru = [...lama];
      [baru[i], baru[j]] = [baru[j], baru[i]];
      return baru;
    });

  const tampil = mode ? urutan : faq;

  return (
    <section aria-label="FAQ pusat" className="flex min-w-[320px] flex-[2] flex-col gap-3 rounded-r1-20 bg-kartu p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-hutan-900">FAQ pusat</h2>
        <div className="flex flex-wrap items-center gap-2">
          {!bolehKelola ? null : mode ? (
            <>
              <Tombol varian="sekunder" disabled={simpan.isPending} onClick={() => setMode(false)}>
                Batal
              </Tombol>
              <Tombol disabled={!berubah || simpan.isPending} onClick={() => simpan.mutate()}>
                {simpan.isPending ? 'Menyimpan…' : 'Simpan urutan'}
              </Tombol>
            </>
          ) : (
            <>
              <Tombol varian="sekunder" disabled={faq.length < 2} onClick={mulai}>
                Ubah urutan
              </Tombol>
              <Tombol onClick={onTambah}>Tambah FAQ</Tombol>
            </>
          )}
        </div>
      </div>
      <p className="text-xs text-tinta-700">
        {mode ? 'Pakai tombol naik atau turun. Urutan baru berlaku di aplikasi Anggota setelah disimpan.' : 'Hanya Super Admin yang mengelola FAQ. Nomor urut menentukan urutan tampil.'}
      </p>
      {mode ? (
        <div>
          <Lencana varian="peringatan">{berubah ? 'Mode ubah urutan: belum disimpan' : 'Mode ubah urutan'}</Lencana>
        </div>
      ) : null}
      {galat ? (
        <p role="alert" className="rounded-r1-12 bg-bahaya-100 p-3 text-sm font-semibold text-bahaya-600">
          {galat}
        </p>
      ) : null}
      {query.isPending ? (
        <p role="status" className="py-4 text-sm text-tinta-700">
          Memuat FAQ…
        </p>
      ) : query.isError ? (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-r1-12 bg-bahaya-100 p-3">
          <p className="text-sm font-semibold text-bahaya-600">{pesanGalat(query.error, 'FAQ belum bisa dimuat.')}</p>
          <Tombol varian="sekunder" onClick={() => void query.refetch()}>
            Coba lagi
          </Tombol>
        </div>
      ) : tampil.length === 0 ? (
        <p className="py-4 text-sm text-tinta-700">Belum ada FAQ pusat.</p>
      ) : (
        <ul className="flex flex-col">
          {tampil.map((a, i) => (
            <li key={a.id} className={`flex min-h-[52px] items-center gap-3 py-1 ${i > 0 ? 'border-t border-krem-200' : ''}`}>
              <span className="w-6 shrink-0 text-sm font-bold text-hutan-900" aria-hidden="true">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-tinta-900">{a.title}</p>
                <p className="text-xs text-tinta-700">
                  {LABEL_STATUS[a.status]} · {LABEL_AKSES[a.visibility]}
                </p>
              </div>
              {mode ? (
                <>
                  <Tombol varian="sekunder" className="w-11 px-0" aria-label={`Naikkan FAQ ${a.title}`} disabled={i === 0 || simpan.isPending} onClick={() => pindah(i, -1)}>
                    <ArrowUp className="h-4 w-4" aria-hidden="true" />
                  </Tombol>
                  <Tombol varian="sekunder" className="w-11 px-0" aria-label={`Turunkan FAQ ${a.title}`} disabled={i === tampil.length - 1 || simpan.isPending} onClick={() => pindah(i, 1)}>
                    <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  </Tombol>
                </>
              ) : null}
              {bolehKelola ? (
                <Tombol varian="sekunder" aria-label={`Ubah FAQ ${a.title}`} disabled={mode} onClick={() => onUbah(a)}>
                  Ubah
                </Tombol>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
