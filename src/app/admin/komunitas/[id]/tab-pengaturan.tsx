'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { formatRupiah } from '@/lib/format';
import {
  ALASAN_ADMIN_MAKS,
  ALASAN_ADMIN_MIN,
  AreaIsian,
  DialogFormulir,
  Isian,
  KolomIsian,
  KotakDampak,
  PilihanIsian,
  RingkasanDialog,
  Tombol,
  tampilkanToastBerhasil
} from '@/components/admin-1';
import type { ExchangeRateEntry, ExchangeRateSuggestion } from '@green-community/types';
import { pesanGalat } from '../data';
import { kunciDetailAdmin, type DetailAdmin } from './data';
import { DAFTAR_FASILITAS, GRUP_PENGATURAN, normal, teksNilai, type Field, type GrupPengaturan } from './grup-pengaturan';
import { WASTE_FACILITY_LABEL } from '@/lib/labels';

// Ambang anomali: kolom kosong berarti memakai bawaan global; yang ditampilkan adalah nilai efektif dari BE.
const KUNCI_EFEKTIF: Record<string, keyof NonNullable<DetailAdmin['anomalyEffective']>> = {
  unusualWeightKg: 'unusualWeightKg',
  anomalyPendingDays: 'pendingDays',
  anomalyCorrectionsPerDeposit: 'correctionsPerDeposit',
  anomalyCorrectionsPerRecorder: 'correctionsPerRecorder',
  anomalyPaperDiffTolerance: 'paperDiffTolerance'
};

function nilaiSaatIni(d: DetailAdmin, f: Field): unknown {
  const mentah = (d as Record<string, unknown>)[f.k];
  if (mentah !== null && mentah !== undefined) return mentah;
  const ef = KUNCI_EFEKTIF[f.k];
  if (ef && d.anomalyEffective) return d.anomalyEffective[ef];
  return f.bawaan ?? null;
}

const bulanWib = () => new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 7);

/**
 * Tab Pengaturan (frame 267285): 12 grup, tiap grup dengan tombol Ubah. Menyimpan = dialog isian, lalu tinjau lama ke baru + alasan wajib
 * (frame 267872). Kurs dan usulan kurs di grup sendiri. eventPointsMax hanya bisa diubah Admin (Pengurus melihat saja).
 */
export function TabPengaturan({ d, superAdmin }: { d: DetailAdmin; superAdmin: boolean }) {
  const [grup, setGrup] = useState<GrupPengaturan | null>(null);
  const [kurs, setKurs] = useState(false);
  const api = useApi();
  const kursQ = useQuery({ queryKey: ['komunitas-exchange-rates', d.id], queryFn: () => api<ExchangeRateEntry[]>(`/komunitas/${d.id}/exchange-rates`) });
  const kursTerbaru = kursQ.data?.[0] ?? null;

  // Urutan sesuai Pengaturan Pengurus: Profil, Imbalan, Kurs, Syarat tarik, Batas pencairan, ...
  const kartu = (g: GrupPengaturan) => (
    <section key={g.id} aria-label={g.judul} className="flex flex-col gap-3 rounded-r1-20 bg-kartu p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 className="text-base font-bold text-hutan-900">{g.judul}</h2>
          <p className="text-sm text-tinta-700">{g.keterangan}</p>
        </div>
        <Tombol varian="sekunder" aria-label={`Ubah ${g.judul}`} onClick={() => setGrup(g)}>
          Ubah
        </Tombol>
      </div>
      <dl className="flex flex-col gap-2">
        {g.fields
          .filter((f) => !f.tampilJika)
          .map((f) => (
            <div key={f.k} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
              <dt className="text-sm text-tinta-700">{f.label}</dt>
              <dd className="text-sm font-semibold text-tinta-900">{teksNilai(f, nilaiSaatIni(d, f))}</dd>
            </div>
          ))}
      </dl>
    </section>
  );
  const kartuKurs = (
    <section key="kurs" aria-label="Kurs rupiah ke poin" className="flex flex-col gap-3 rounded-r1-20 bg-kartu p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 className="text-base font-bold text-hutan-900">Kurs rupiah ke poin</h2>
          <p className="text-sm text-tinta-700">Kurs hanya dipakai mengubah saldo Rupiah warga menjadi poin saat mode imbalan komunitas berganti. Kurs TIDAK mengubah poin dari setoran.</p>
        </div>
        <Tombol varian="sekunder" aria-label="Ubah Kurs rupiah ke poin" onClick={() => setKurs(true)}>
          Ubah
        </Tombol>
      </div>
      <p className="text-sm font-semibold text-tinta-900">{kursQ.isPending ? 'Memuat…' : kursTerbaru ? `Rp ${formatRupiah(kursTerbaru.rupiahPerPoint)} per poin` : 'Belum diatur'}</p>
    </section>
  );

  const [g1, g2, g3, g4, ...sisa] = GRUP_PENGATURAN;
  return (
    <>
      <p className="text-sm text-tinta-700">
        {superAdmin ? 'Setiap grup disimpan sendiri.' : 'Setiap grup disimpan sendiri.'} Setelah mengisi, Anda meninjau perubahan lama ke baru dan menulis alasan. Pengurus komunitas diberi tahu dan perubahan tercatat di Jejak audit.
      </p>
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
        {kartu(g1)}
        {kartu(g2)}
        {kartuKurs}
        {kartu(g3)}
        {kartu(g4)}
        {sisa.map(kartu)}
      </div>
      {grup ? <DialogGrup key={grup.id} d={d} grup={grup} onTutup={() => setGrup(null)} /> : null}
      {kurs ? <DialogKurs d={d} terbaru={kursTerbaru} onTutup={() => setKurs(false)} /> : null}
    </>
  );
}

/* ---------------------------------------------------------------- dialog grup */

function DialogGrup({ d, grup, onTutup }: { d: DetailAdmin; grup: GrupPengaturan; onTutup: () => void }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const lama = useMemo(() => Object.fromEntries(grup.fields.map((f) => [f.k, nilaiSaatIni(d, f)])), [d, grup]);
  const [draft, setDraft] = useState<Record<string, unknown>>(() =>
    Object.fromEntries(grup.fields.map((f) => [f.k, f.tipe === 'fasilitas' ? [...((lama[f.k] as string[] | undefined) ?? [])] : f.tipe === 'sakelar' && f.tampilJika ? false : (lama[f.k] ?? (f.tipe === 'sakelar' ? false : ''))]))
  );
  const [tahap, setTahap] = useState<'isi' | 'tinjau'>('isi');
  const [alasan, setAlasan] = useState('');
  const [galat, setGalat] = useState<string | undefined>();

  const tampil = (f: Field) => !f.tampilJika || f.tampilJika(draft, lama);
  const salah = (f: Field): string | null => {
    const v = draft[f.k];
    if (f.tipe === 'teks') {
      const t = String(v ?? '').trim();
      if (!t && !f.boleh_kosong) return 'Wajib diisi.';
      return t.length > f.maks ? `Maksimal ${f.maks} karakter.` : null;
    }
    if (f.tipe === 'angka') {
      if (v === '' || v === null || v === undefined) return f.boleh_kosong ? null : 'Wajib diisi.';
      const n = Number(String(v).replace(',', '.'));
      if (!Number.isFinite(n)) return 'Harus berupa angka.';
      if (!f.desimal && !Number.isInteger(n)) return 'Harus bilangan bulat.';
      if (n < f.min || n > f.maks) return `Antara ${new Intl.NumberFormat('id-ID').format(f.min)} dan ${new Intl.NumberFormat('id-ID').format(f.maks)}.`;
    }
    return null;
  };
  const perubahan = grup.fields.filter((f) => tampil(f) && JSON.stringify(normal(f, draft[f.k])) !== JSON.stringify(normal(f, lama[f.k])));
  const adaSalah = grup.fields.some((f) => tampil(f) && salah(f));

  const simpan = useMutation({
    mutationFn: () => {
      const body: Record<string, unknown> = { reason: alasan.trim() };
      for (const f of perubahan) {
        const v = draft[f.k];
        body[f.k] = f.tipe === 'angka' ? (v === '' || v === null ? null : Number(String(v).replace(',', '.'))) : f.tipe === 'pilih' && f.k === 'cashSettlementRounding' ? Number(v) : f.tipe === 'teks' ? String(v ?? '').trim() : v;
      }
      if (grup.endpoint === 'withdraw-rule') return api(`/komunitas/${d.id}/withdraw-rule`, { method: 'PATCH', body: { withdrawMinDeposits: body.withdrawMinDeposits, reason: body.reason } });
      return api(`/komunitas/${d.id}`, { method: 'PATCH', body });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: kunciDetailAdmin(d.id) });
      void queryClient.invalidateQueries({ queryKey: ['komunitas-detail', d.id] });
      void queryClient.invalidateQueries({ queryKey: ['komunitas-list'] });
      tampilkanToastBerhasil(`${grup.judul} disimpan`, 'Pengurus diberi tahu. Tercatat di Jejak audit.');
      onTutup();
    },
    onError: (e) => setGalat(pesanGalat(e, 'Perubahan belum bisa disimpan.'))
  });

  const ubah = (k: string, v: unknown) => {
    setDraft((s) => ({ ...s, [k]: v }));
    setGalat(undefined);
  };

  if (tahap === 'tinjau') {
    return (
      <DialogFormulir
        buka
        onBukaBerubah={(b) => !b && onTutup()}
        judul="Tinjau perubahan"
        objek={`${d.name} · ${grup.judul}`}
        labelBatal="Kembali"
        labelSimpan="Simpan perubahan"
        simpanNonaktif={alasan.trim().length < ALASAN_ADMIN_MIN}
        sedangMemproses={simpan.isPending}
        galat={galat}
        onSimpan={() => simpan.mutate()}
        aksiKiri={undefined}
      >
        <RingkasanDialog baris={perubahan.map((f) => ({ label: f.label, nilai: `${teksNilai(f, lama[f.k])} → ${teksNilai(f, draft[f.k])}` }))} />
        <KotakDampak nada="kuning" judul="Pengurus akan diberi tahu">
          Perubahan berlaku segera dan tercatat di Jejak audit atas nama Anda.
        </KotakDampak>
        <Isian id="grup-alasan" label={`Alasan (wajib, ${ALASAN_ADMIN_MIN}–${ALASAN_ADMIN_MAKS} karakter)`} bantuan={`${alasan.length}/${ALASAN_ADMIN_MAKS} karakter.`}>
          <AreaIsian id="grup-alasan" value={alasan} maxLength={ALASAN_ADMIN_MAKS} placeholder="Tulis alasan perubahan" onChange={(e) => setAlasan(e.target.value)} />
        </Isian>
        <button type="button" onClick={() => setTahap('isi')} className="h-11 w-fit rounded-r1-12 px-2 text-sm font-semibold text-hutan-700 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
          Kembali ke isian
        </button>
      </DialogFormulir>
    );
  }

  return (
    <DialogFormulir
      buka
      onBukaBerubah={(b) => !b && onTutup()}
      judul={`Ubah ${grup.judul.toLowerCase()}`}
      objek={d.name}
      labelSimpan="Tinjau perubahan"
      simpanNonaktif={perubahan.length === 0 || adaSalah}
      onSimpan={() => {
        setGalat(undefined);
        setTahap('tinjau');
      }}
      lebar={grup.fields.length > 4}
    >
      {grup.fields.filter(tampil).map((f) => {
        const id = `fld-${f.k}`;
        const pesan = salah(f);
        const bantuan = pesan ?? f.bantuan;
        if (f.tipe === 'sakelar') {
          return (
            <label key={f.k} htmlFor={id} className="flex min-h-11 cursor-pointer items-start gap-3 py-1">
              <input id={id} type="checkbox" checked={Boolean(draft[f.k])} onChange={(e) => ubah(f.k, e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-hutan-900" />
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-semibold text-tinta-900">{f.label}</span>
                {f.bantuan ? <span className="text-xs text-tinta-700">{f.bantuan}</span> : null}
              </span>
            </label>
          );
        }
        if (f.tipe === 'fasilitas') {
          const dipilih = new Set((draft[f.k] as string[]) ?? []);
          return (
            <fieldset key={f.k} className="flex flex-col gap-1">
              <legend className="mb-1 text-xs font-semibold text-tinta-700">{f.label}</legend>
              {DAFTAR_FASILITAS.map((fas) => (
                <label key={fas} className="flex min-h-11 cursor-pointer items-center gap-3 py-1">
                  <input
                    type="checkbox"
                    checked={dipilih.has(fas)}
                    onChange={(e) => {
                      const baru = new Set(dipilih);
                      if (e.target.checked) baru.add(fas);
                      else baru.delete(fas);
                      ubah(f.k, [...baru]);
                    }}
                    className="h-5 w-5 shrink-0 accent-hutan-900"
                  />
                  <span className="text-sm text-tinta-900">{WASTE_FACILITY_LABEL[fas] ?? fas}</span>
                </label>
              ))}
            </fieldset>
          );
        }
        if (f.tipe === 'pilih') {
          return (
            <Isian key={f.k} id={id} label={f.label} bantuan={bantuan}>
              <PilihanIsian id={id} value={String(draft[f.k] ?? '')} onChange={(e) => ubah(f.k, e.target.value)}>
                {f.opsi.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </PilihanIsian>
            </Isian>
          );
        }
        if (f.tipe === 'teks' && f.area) {
          return (
            <Isian key={f.k} id={id} label={f.label} bantuan={bantuan ?? `${String(draft[f.k] ?? '').length}/${f.maks} karakter.`}>
              <AreaIsian id={id} value={String(draft[f.k] ?? '')} maxLength={f.maks} onChange={(e) => ubah(f.k, e.target.value)} />
            </Isian>
          );
        }
        return (
          <Isian key={f.k} id={id} label={f.tipe === 'angka' && f.satuan ? `${f.label} (${f.satuan})` : f.label} bantuan={bantuan}>
            <KolomIsian
              id={id}
              value={String(draft[f.k] ?? '')}
              inputMode={f.tipe === 'angka' ? (f.desimal ? 'decimal' : 'numeric') : undefined}
              maxLength={f.tipe === 'teks' ? f.maks : undefined}
              aria-invalid={pesan ? true : undefined}
              placeholder={f.tipe === 'angka' && f.boleh_kosong ? 'Kosong = tanpa batas' : undefined}
              onChange={(e) => ubah(f.k, e.target.value)}
            />
          </Isian>
        );
      })}
    </DialogFormulir>
  );
}

/* ---------------------------------------------------------------- dialog kurs */

function DialogKurs({ d, terbaru, onTutup }: { d: DetailAdmin; terbaru: ExchangeRateEntry | null; onTutup: () => void }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const usulanQ = useQuery({ queryKey: ['komunitas-exchange-rates', d.id, 'suggestion'], queryFn: () => api<ExchangeRateSuggestion>(`/komunitas/${d.id}/exchange-rates/suggestion`) });
  const usulan = usulanQ.data?.rupiahPerPoint ?? null;
  const [teks, setTeks] = useState(terbaru ? String(terbaru.rupiahPerPoint).replace('.', ',') : '');
  const [tahap, setTahap] = useState<'isi' | 'tinjau'>('isi');
  const [alasan, setAlasan] = useState('');
  const [galat, setGalat] = useState<string | undefined>();
  const bersih = teks.trim().replace(/\./g, '').replace(',', '.');
  const nilai = /^\d+(\.\d{1,2})?$/.test(bersih) ? Number(bersih) : null;
  const sah = nilai !== null && nilai > 0 && nilai <= 1_000_000;
  const berubah = sah && nilai !== (terbaru?.rupiahPerPoint ?? null);

  const simpan = useMutation({
    mutationFn: () => api(`/komunitas/${d.id}/exchange-rates/${bulanWib()}`, { method: 'PUT', body: { rupiahPerPoint: nilai, reason: alasan.trim() } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['komunitas-exchange-rates', d.id] });
      tampilkanToastBerhasil('Kurs disimpan', 'Pengurus diberi tahu. Tercatat di Jejak audit.');
      onTutup();
    },
    onError: (e) => setGalat(pesanGalat(e, 'Kurs belum bisa disimpan.'))
  });

  if (tahap === 'tinjau') {
    return (
      <DialogFormulir
        buka
        onBukaBerubah={(b) => !b && onTutup()}
        judul="Tinjau perubahan"
        objek={`${d.name} · Kurs rupiah ke poin`}
        labelBatal="Kembali"
        labelSimpan="Simpan perubahan"
        simpanNonaktif={alasan.trim().length < ALASAN_ADMIN_MIN}
        sedangMemproses={simpan.isPending}
        galat={galat}
        onSimpan={() => simpan.mutate()}
      >
        <RingkasanDialog baris={[{ label: 'Kurs per poin', nilai: `${terbaru ? `Rp ${formatRupiah(terbaru.rupiahPerPoint)}` : 'Belum diatur'} → Rp ${formatRupiah(nilai ?? 0)}` }, { label: 'Bulan berlaku', nilai: bulanWib() }]} />
        <Isian id="kurs-alasan" label={`Alasan (wajib, ${ALASAN_ADMIN_MIN}–${ALASAN_ADMIN_MAKS} karakter)`} bantuan={`${alasan.length}/${ALASAN_ADMIN_MAKS} karakter.`}>
          <AreaIsian id="kurs-alasan" value={alasan} maxLength={ALASAN_ADMIN_MAKS} placeholder="Tulis alasan perubahan" onChange={(e) => setAlasan(e.target.value)} />
        </Isian>
        <button type="button" onClick={() => setTahap('isi')} className="h-11 w-fit rounded-r1-12 px-2 text-sm font-semibold text-hutan-700 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
          Kembali ke isian
        </button>
      </DialogFormulir>
    );
  }
  return (
    <DialogFormulir
      buka
      onBukaBerubah={(b) => !b && onTutup()}
      judul="Ubah kurs rupiah ke poin"
      objek={d.name}
      labelSimpan="Tinjau perubahan"
      simpanNonaktif={!berubah}
      onSimpan={() => setTahap('tinjau')}
    >
      <Isian id="kurs-nilai" label="Rupiah per 1 poin" bantuan={/[-\u2212]/.test(teks) ? 'Angka tidak boleh negatif.' : teks && !sah ? 'Kurs harus lebih dari 0 dan paling banyak Rp 1.000.000.' : 'Berlaku untuk konversi saat mode imbalan berganti (bukan poin setoran). Bulan berjalan (WIB).'}>
        <KolomIsian id="kurs-nilai" inputMode="decimal" value={teks} onChange={(e) => setTeks(e.target.value)} placeholder="Contoh: 1000" aria-invalid={teks && !sah ? true : undefined} />
      </Isian>
      {usulan !== null ? (
        <p className="flex flex-wrap items-center gap-2 text-sm text-tinta-900">
          Saran dari rata-rata setoran: Rp {formatRupiah(usulan)}
          <button type="button" onClick={() => setTeks(String(usulan).replace('.', ','))} className="h-11 rounded-r1-12 px-2 text-sm font-semibold text-hutan-700 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
            Pakai saran
          </button>
        </p>
      ) : (
        <p className="text-xs text-tinta-700">{usulanQ.isPending ? 'Memuat saran kurs…' : 'Belum ada saran: belum cukup setoran terverifikasi.'}</p>
      )}
    </DialogFormulir>
  );
}
