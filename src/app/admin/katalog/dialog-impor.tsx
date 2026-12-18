'use client';

import { useId, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApi, useApiBerkas } from '@/hooks/use-api';
import { AreaIsian, DialogFormulir, Isian, KotakDampak, Tombol, tampilkanToastBerhasil } from '@/components/admin-1';
import { unduhBlob } from '@/lib/csv';
import { formatNumber } from '@/lib/format';
import { labelKategori, labelSatuan, pesanGalat, rupiah, type HasilImpor } from './data';
import { muatUlangKatalog } from './dialog-item';

/** Batas karakter CSV di BE (ImportCatalogDto). */
const MAKS_KARAKTER = 90_000;

/**
 * Impor CSV katalog acuan (frame 175276), khusus Super Admin: unduh templat, pilih berkas atau tempel isi, Pratinjau
 * (POST /waste-catalog/import mode pratinjau), lalu Terapkan impor (mode terapkan). SKU ganda dilewati, baris rusak jadi galat
 * dan menahan penerapan. Pratinjau harus diulang bila isi CSV diubah.
 */
export function DialogImporCsv({ buka, onBukaBerubah }: { buka: boolean; onBukaBerubah: (b: boolean) => void }) {
  if (!buka) return null;
  return <IsiImpor onBukaBerubah={onBukaBerubah} />;
}

function IsiImpor({ onBukaBerubah }: { onBukaBerubah: (b: boolean) => void }) {
  const api = useApi();
  const apiBerkas = useApiBerkas();
  const queryClient = useQueryClient();
  const idCsv = useId();
  const inputBerkas = useRef<HTMLInputElement>(null);
  const [csv, setCsv] = useState('');
  const [hasil, setHasil] = useState<HasilImpor | null>(null);
  const [galat, setGalat] = useState<string | undefined>();

  const terlalu = csv.length > MAKS_KARAKTER;
  const jalan = useMutation({
    mutationFn: (mode: 'pratinjau' | 'terapkan') => api<HasilImpor>('/waste-catalog/import', { method: 'POST', body: { csv, mode } }),
    onSuccess: (h) => {
      setHasil(h);
      if (h.mode === 'terapkan') {
        muatUlangKatalog(queryClient);
        tampilkanToastBerhasil(`${formatNumber(h.dibuat ?? h.valid.length)} item acuan ditambahkan`, h.dilewati.length > 0 ? `${formatNumber(h.dilewati.length)} baris dilewati. Tercatat di Jejak audit.` : 'Tercatat di Jejak audit.');
        onBukaBerubah(false);
      }
    },
    onError: (err) => setGalat(pesanGalat(err, 'Impor gagal. Coba lagi.'))
  });

  const unduhTemplat = useMutation({
    mutationFn: () => apiBerkas('/waste-catalog/import/template'),
    onSuccess: (t) => unduhBlob(t.blob, t.namaBerkas ?? 'templat-katalog-acuan.csv'),
    onError: (err) => setGalat(pesanGalat(err, 'Templat gagal diunduh.'))
  });

  const sudahPratinjau = hasil?.mode === 'pratinjau';
  const bisaTerapkan = sudahPratinjau && hasil.galat.length === 0 && hasil.valid.length > 0;

  return (
    <DialogFormulir
      buka
      onBukaBerubah={(b) => !jalan.isPending && onBukaBerubah(b)}
      lebar
      judul="Impor katalog acuan dari CSV"
      objek="Katalog acuan platform, khusus Super Admin"
      labelSimpan={jalan.isPending ? 'Memproses…' : bisaTerapkan ? `Terapkan impor (${formatNumber(hasil.valid.length)})` : 'Pratinjau'}
      onSimpan={() => {
        setGalat(undefined);
        jalan.mutate(bisaTerapkan ? 'terapkan' : 'pratinjau');
      }}
      simpanNonaktif={csv.trim() === '' || terlalu || (sudahPratinjau && !bisaTerapkan && hasil.valid.length === 0 && hasil.galat.length > 0)}
      sedangMemproses={jalan.isPending}
      galat={galat}
    >
      <div className="flex flex-wrap items-center gap-3">
        <Tombol varian="sekunder" disabled={unduhTemplat.isPending} onClick={() => unduhTemplat.mutate()}>
          {unduhTemplat.isPending ? 'Menyiapkan…' : 'Unduh templat'}
        </Tombol>
        <Tombol varian="sekunder" onClick={() => inputBerkas.current?.click()}>
          Pilih berkas CSV
        </Tombol>
        <input
          ref={inputBerkas}
          type="file"
          accept=".csv,text/csv"
          className="sr-only"
          aria-label="Berkas CSV katalog"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            setCsv(await f.text());
            setHasil(null);
            setGalat(undefined);
          }}
        />
      </div>
      <Isian
        id={idCsv}
        label="Isi CSV"
        bantuan={terlalu ? `Terlalu besar: ${formatNumber(csv.length)} dari ${formatNumber(MAKS_KARAKTER)} karakter.` : `Kolom: sku, nama, kategori, satuan, harga, petunjuk. ${formatNumber(csv.length)}/${formatNumber(MAKS_KARAKTER)} karakter. Maksimal 1.000 baris.`}
      >
        <AreaIsian
          id={idCsv}
          value={csv}
          aria-invalid={terlalu}
          placeholder="Tempel isi CSV di sini atau pilih berkas"
          className="min-h-32 font-mono text-xs"
          onChange={(e) => {
            setCsv(e.target.value);
            setHasil(null);
          }}
        />
      </Isian>

      {sudahPratinjau ? (
        <section aria-label="Hasil pratinjau" className="flex flex-col gap-3">
          <KotakDampak nada={hasil.galat.length > 0 ? 'kuning' : 'daun'} judul={`${formatNumber(hasil.valid.length)} item akan dibuat`}>
            {formatNumber(hasil.dilewati.length)} baris dilewati, {formatNumber(hasil.galat.length)} galat.
            {hasil.galat.length > 0 ? ' Perbaiki galat lebih dulu; impor tidak dapat diterapkan selama masih ada galat.' : ' Pengimporan menambah item baru di katalog acuan; harga komunitas tidak berubah.'}
          </KotakDampak>
          {hasil.galat.length > 0 ? (
            <ul aria-label="Galat" className="flex max-h-32 flex-col gap-1 overflow-y-auto rounded-r1-12 bg-bahaya-100 p-3">
              {hasil.galat.map((g) => (
                <li key={`g${g.baris}${g.alasan}`} className="text-xs text-bahaya-600">
                  <span className="font-semibold">Baris {g.baris}:</span> {g.alasan}
                </li>
              ))}
            </ul>
          ) : null}
          {hasil.dilewati.length > 0 ? (
            <ul aria-label="Dilewati" className="flex max-h-32 flex-col gap-1 overflow-y-auto rounded-r1-12 bg-kuning-100 p-3">
              {hasil.dilewati.map((g) => (
                <li key={`d${g.baris}${g.alasan}`} className="text-xs text-kuning-900">
                  <span className="font-semibold">Baris {g.baris}:</span> {g.alasan}
                </li>
              ))}
            </ul>
          ) : null}
          {hasil.valid.length > 0 ? (
            <ul aria-label="Item yang akan dibuat" className="flex max-h-48 flex-col gap-1 overflow-y-auto rounded-r1-12 bg-krem-50 p-3">
              {hasil.valid.map((v) => (
                <li key={v.sku} className="flex items-start justify-between gap-3 text-xs text-tinta-900">
                  <span>
                    <span className="font-semibold">{v.name}</span> · {v.sku} · {labelKategori(v.category)} · {labelSatuan(v.uom)}
                  </span>
                  <span className="shrink-0 font-semibold">{v.price === null ? 'Menunggu harga' : rupiah(v.price)}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}
    </DialogFormulir>
  );
}
