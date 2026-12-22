'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { isSuperAdminUser } from '@green-community/types';
import { useApi } from '@/hooks/use-api';
import { pesanRentang } from '@/lib/rentang';
import { formatDateTime } from '@/lib/format';
import { AreaIsian, DialogFormulir, Isian, KeadaanGagal, KolomIsian, MemuatTabel, RingkasanDialog, Tombol, tampilkanToastBerhasil } from '@/components/admin-1';
import { pesanGalat } from './data';

export type KunciBawaan =
  | 'withdrawMinDeposits'
  | 'backdateLimitDays'
  | 'correctionLimitDays'
  | 'pengurusCorrectionLimitDays'
  | 'eventPointsMax'
  | 'maxPetugas'
  | 'maxPengurus'
  | 'cashSettlementReminderDays';

/** GET/PUT /admin/platform-defaults (admin-a5.service.ts getPlatformDefaults). null = tanpa batas (hanya kuota). */
interface BawaanPlatform {
  values: Record<KunciBawaan, number | null>;
  defaults: Record<KunciBawaan, number | null>;
  bounds: Record<KunciBawaan, { min: number; max: number; label: string; nullable?: boolean }>;
  updatedAt: string | null;
}

const URUT: KunciBawaan[] = [
  'withdrawMinDeposits',
  'backdateLimitDays',
  'correctionLimitDays',
  'pengurusCorrectionLimitDays',
  'eventPointsMax',
  'maxPetugas',
  'maxPengurus',
  'cashSettlementReminderDays'
];
const SATUAN: Record<KunciBawaan, string> = {
  withdrawMinDeposits: 'kali',
  backdateLimitDays: 'hari',
  correctionLimitDays: 'hari',
  pengurusCorrectionLimitDays: 'hari',
  eventPointsMax: 'poin',
  maxPetugas: 'orang',
  maxPengurus: 'orang',
  cashSettlementReminderDays: 'hari'
};

const teks = (v: number | null | undefined) => (v === null || v === undefined ? '' : String(v));
const tampil = (v: number | null | undefined, k: KunciBawaan) => (v === null || v === undefined ? 'Tanpa batas' : `${v} ${SATUAN[k]}`);

/**
 * Tab "Bawaan komunitas baru" (frame 301446) dan dialog simpan (171167). Bawaan hanya berlaku untuk komunitas yang didaftarkan SESUDAH
 * perubahan; komunitas yang sudah ada tidak berubah. Hanya Super Admin yang mengubah (PUT datar {kunci..., reason}); Admin Wilayah membaca saja.
 * Dialog menampilkan nilai lama ke baru dan alasan wajib 5-300. Hanya kunci yang berbeda dikirim (BE menolak bila tidak ada yang berubah).
 */
export function TabBawaan() {
  const api = useApi();
  const qc = useQueryClient();
  const { data: session, status } = useSession();
  const superAdmin = isSuperAdminUser(session?.user);
  const q = useQuery({ queryKey: ['admin-platform-defaults'], queryFn: () => api<BawaanPlatform>('/admin/platform-defaults'), enabled: status === 'authenticated' });
  const [nilai, setNilai] = React.useState<Record<KunciBawaan, string>>({} as Record<KunciBawaan, string>);
  const [dialog, setDialog] = React.useState(false);
  const [alasan, setAlasan] = React.useState('');
  const [galat, setGalat] = React.useState<string | undefined>();

  const d = q.data;
  const ke = (r: Record<KunciBawaan, number | null>) => Object.fromEntries(URUT.map((k) => [k, teks(r[k])])) as Record<KunciBawaan, string>;
  React.useEffect(() => {
    if (d) setNilai(ke(d.values));
  }, [d]);

  const baru = (k: KunciBawaan): number | null => (nilai[k] === '' || nilai[k] === undefined ? null : Number(nilai[k]));
  const galatKolom = (k: KunciBawaan): string | undefined => {
    if (!d || nilai[k] === undefined) return undefined;
    const { min, max, nullable } = d.bounds[k];
    return pesanRentang(nilai[k], { min, max, bulat: true, bolehKosong: nullable });
  };
  const berubah = d ? URUT.filter((k) => baru(k) !== d.values[k]) : [];
  const masalah = d
    ? URUT.find((k) => {
        const v = nilai[k];
        return v === undefined || galatKolom(k) !== undefined;
      })
    : undefined;

  const simpan = useMutation({
    mutationFn: () => {
      const body: Record<string, number | null | string> = { reason: alasan.trim() };
      for (const k of berubah) body[k] = baru(k);
      return api<BawaanPlatform>('/admin/platform-defaults', { method: 'PUT', body });
    },
    onSuccess: (hasil) => {
      qc.setQueryData(['admin-platform-defaults'], hasil);
      setDialog(false);
      setAlasan('');
      tampilkanToastBerhasil('Bawaan komunitas baru disimpan', 'Berlaku untuk komunitas baru. Tercatat di jejak audit.');
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal menyimpan bawaan.'))
  });

  return (
    <section aria-label="Bawaan komunitas baru" className="flex flex-col gap-4 rounded-r1-20 bg-kartu p-5">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-lg font-bold text-hutan-900">Bawaan komunitas baru</h2>
        <p className="text-xs text-tinta-700">
          Nilai awal aturan untuk komunitas yang didaftarkan sesudah perubahan. Komunitas yang sudah ada tidak berubah; Pengurus tetap bisa mengatur komunitasnya.
          {d?.updatedAt ? ` Terakhir diubah ${formatDateTime(d.updatedAt)}.` : ''}
        </p>
      </div>
      {q.isPending ? (
        <MemuatTabel baris={4} label="Memuat bawaan" />
      ) : q.isError || !d ? (
        <KeadaanGagal className="p-6" keterangan={pesanGalat(q.error, 'Bawaan belum bisa dimuat. Periksa koneksi lalu coba lagi.')} onCobaLagi={() => void q.refetch()} />
      ) : (
        <>
          {!superAdmin ? <p className="rounded-r1-12 bg-langit-100 p-3 text-sm text-tinta-900">Hanya Super Admin yang dapat mengubah bawaan. Anda melihat nilai saat ini.</p> : null}
          <div className="grid grid-cols-1 gap-4 min-[1400px]:grid-cols-2">
            {URUT.map((k) => {
              const b = d.bounds[k];
              const salah = galatKolom(k);
              return (
                <Isian
                  key={k}
                  id={`bawaan-${k}`}
                  label={`${b.label} (${SATUAN[k]})`}
                  galat={salah}
                  bantuan={`Rentang ${b.min}–${b.max}${b.nullable ? '; kosong = tanpa batas' : ''}. Bawaan awal ${tampil(d.defaults[k], k)}.`}
                >
                  <KolomIsian
                    id={`bawaan-${k}`}
                    type="number"
                    inputMode="numeric"
                    min={b.min}
                    max={b.max}
                    disabled={!superAdmin}
                    aria-invalid={salah ? true : undefined}
                    aria-describedby={salah ? `bawaan-${k}-galat` : undefined}
                    value={nilai[k] ?? ''}
                    onChange={(e) => setNilai((n) => ({ ...n, [k]: e.target.value }))}
                  />
                </Isian>
              );
            })}
          </div>
          {superAdmin ? (
            <div className="flex flex-wrap items-center justify-end gap-3">
              <Tombol varian="sekunder" className="mr-auto" onClick={() => setNilai(ke(d.defaults))}>
                Kembalikan bawaan awal
              </Tombol>
              <Tombol varian="sekunder" disabled={berubah.length === 0} onClick={() => setNilai(ke(d.values))}>
                Batalkan perubahan
              </Tombol>
              <Tombol
                disabled={berubah.length === 0 || masalah !== undefined}
                title={masalah ? `${d.bounds[masalah].label} di luar rentang.` : undefined}
                onClick={() => {
                  setGalat(undefined);
                  setAlasan('');
                  setDialog(true);
                }}
              >
                Simpan pengaturan
              </Tombol>
            </div>
          ) : null}
          {dialog ? (
            <DialogFormulir
              buka
              onBukaBerubah={(b) => !b && setDialog(false)}
              judul="Simpan bawaan komunitas baru?"
              objek="Berlaku untuk komunitas yang didaftarkan sesudah ini"
              labelSimpan="Simpan pengaturan"
              onSimpan={() => simpan.mutate()}
              simpanNonaktif={alasan.trim().length < 5}
              sedangMemproses={simpan.isPending}
              galat={galat}
            >
              <RingkasanDialog baris={berubah.map((k) => ({ label: d.bounds[k].label, nilai: `${tampil(d.values[k], k)} → ${tampil(baru(k), k)}` }))} />
              <Isian id="bawaan-alasan" label="Alasan (wajib, 5–300 karakter)" bantuan="Tercatat di jejak audit bersama nilai lama dan baru.">
                <AreaIsian id="bawaan-alasan" rows={3} maxLength={300} value={alasan} onChange={(e) => setAlasan(e.target.value)} />
              </Isian>
            </DialogFormulir>
          ) : null}
        </>
      )}
    </section>
  );
}
