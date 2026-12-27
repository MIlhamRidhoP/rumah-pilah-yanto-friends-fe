'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { isSuperAdminUser, type AdminAnomalyRules, type AdminAnomalyRulesResponse } from '@green-community/types';
import { useApi } from '@/hooks/use-api';
import { pesanRentang } from '@/lib/rentang';
import { ApiError } from '@/lib/api-client';
import { Isian, KeadaanGagal, KolomIsian, MemuatTabel, PanelSamping, Tombol, tampilkanToastBerhasil } from '@/components/admin-1';
import { KUNCI_DAFTAR_ANTREAN, pesanGalat } from './data';

type KunciAturan = keyof AdminAnomalyRules;
const URUT: KunciAturan[] = ['unusualWeightKg', 'duplicateWindowMinutes', 'paperDiffTolerance', 'pendingDays', 'correctionsPerDeposit', 'correctionsPerRecorder'];
const SATUAN: Record<KunciAturan, string> = {
  unusualWeightKg: 'kg',
  pendingDays: 'hari',
  correctionsPerDeposit: 'kali',
  correctionsPerRecorder: 'kali',
  paperDiffTolerance: 'Rp',
  duplicateWindowMinutes: 'menit'
};

/**
 * Keadaan dan aksi aturan anomali (GET/PUT /admin/anomaly-rules), dipakai Panel Aturan (frame 257694) di Antrean dan tab "Aturan anomali"
 * di Pengaturan (frame 301698). `aktif` menunda pengambilan sampai panel dibuka; `onSukses` dipanggil setelah simpan berhasil.
 */
export function useAturanAnomali(aktif: boolean, onSukses?: () => void) {
  const api = useApi();
  const qc = useQueryClient();
  const { data: session } = useSession();
  const superAdmin = isSuperAdminUser(session?.user);
  const q = useQuery({ queryKey: ['admin-anomaly-rules'], queryFn: () => api<AdminAnomalyRulesResponse>('/admin/anomaly-rules'), enabled: aktif });
  const [nilai, setNilai] = React.useState<Record<KunciAturan, string>>({} as Record<KunciAturan, string>);
  const [galat, setGalat] = React.useState<string | undefined>();

  const ke = (r: AdminAnomalyRules) => Object.fromEntries(URUT.map((k) => [k, r[k] === null ? '' : String(r[k])])) as Record<KunciAturan, string>;
  React.useEffect(() => {
    if (q.data) {
      setNilai(ke(q.data.rules));
      setGalat(undefined);
    }
  }, [q.data]);

  const simpan = useMutation({
    mutationFn: () => {
      const body: Record<string, number | null> = {};
      for (const k of URUT) body[k] = nilai[k] === '' ? null : Number(nilai[k]);
      return api<AdminAnomalyRulesResponse>('/admin/anomaly-rules', { method: 'PUT', body });
    },
    onSuccess: (d) => {
      qc.setQueryData(['admin-anomaly-rules'], d);
      void qc.invalidateQueries({ queryKey: KUNCI_DAFTAR_ANTREAN });
      tampilkanToastBerhasil('Aturan anomali disimpan', 'Berlaku untuk komunitas yang tidak punya timpaan sendiri.');
      onSukses?.();
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal menyimpan aturan anomali.'))
  });
  const galatKolom = (k: KunciAturan): string | undefined => {
    if (!q.data || nilai[k] === undefined) return undefined;
    const { min, max, int } = q.data.bounds[k];
    return pesanRentang(nilai[k], { min, max, bulat: int, bolehKosong: k === 'duplicateWindowMinutes' });
  };
  const tidakSah = URUT.some((k) => galatKolom(k) !== undefined);
  return { q, d: q.data, galatKolom, tidakSah, nilai, setNilai, galat, simpan, superAdmin, kembalikanBawaan: () => q.data && setNilai(ke(q.data.defaults)) };
}

/** Isi aturan anomali: memuat/gagal/isian per ambang. Hanya Super Admin yang bisa mengubah; Admin Wilayah membaca saja. */
export function IsiAturanAnomali({ ctl }: { ctl: ReturnType<typeof useAturanAnomali> }) {
  const { q, d, nilai, setNilai, galat, galatKolom, superAdmin } = ctl;
  if (q.isPending) return <MemuatTabel baris={5} label="Memuat aturan anomali" />;
  if (q.isError || !d) {
    return <KeadaanGagal keterangan={q.error instanceof ApiError && q.error.message ? q.error.message : 'Aturan anomali tidak bisa dimuat.'} onCobaLagi={() => void q.refetch()} />;
  }
  return (
    <div className="flex flex-col gap-4">
      <p className="rounded-r1-12 bg-langit-100 p-3 text-sm text-tinta-900">
        Pengurus boleh menimpa ambang ini per komunitas.
        {d.komunitasMenimpa > 0 ? ` Saat ini ${d.komunitasMenimpa} komunitas memakai ambang sendiri.` : ''} Komunitas yang menimpa tampil dengan ambang miliknya.
      </p>
      {!superAdmin ? <p className="text-xs text-tinta-700">Hanya Super Admin yang bisa mengubah aturan ini.</p> : null}
      {URUT.map((k) => {
        const b = d.bounds[k];
        const kosongBoleh = k === 'duplicateWindowMinutes';
        const salah = galatKolom(k);
        return (
          <Isian
            key={k}
            id={`aturan-${k}`}
            label={b.label.endsWith(')') ? b.label : `${b.label} (${SATUAN[k]})`}
            galat={salah}
            bantuan={`Rentang ${b.min}–${b.max}${kosongBoleh ? '. Kosong = satu hari WIB' : ''}. Bawaan ${d.defaults[k] ?? 'satu hari WIB'}.`}
          >
            <KolomIsian
              id={`aturan-${k}`}
              inputMode="numeric"
              type="number"
              min={b.min}
              max={b.max}
              step={b.int ? 1 : 'any'}
              disabled={!superAdmin}
              aria-invalid={salah ? true : undefined}
              aria-describedby={salah ? `aturan-${k}-galat` : undefined}
              value={nilai[k] ?? ''}
              onChange={(e) => setNilai((n) => ({ ...n, [k]: e.target.value }))}
            />
          </Isian>
        );
      })}
      {galat ? (
        <p role="alert" className="rounded-r1-12 bg-bahaya-100 p-3 text-sm font-semibold text-bahaya-600">
          {galat}
        </p>
      ) : null}
    </div>
  );
}

/**
 * Panel Aturan anomali (frame 257694): ambang bawaan global untuk semua komunitas (GET/PUT /admin/anomaly-rules). Hanya Super Admin yang
 * boleh menyimpan (BE menolak yang lain); Admin Wilayah melihat saja. Pengurus boleh menimpa ambang per komunitas (D4).
 * duplicateWindowMinutes kosong = satu hari WIB (aturan lama).
 */
export function PanelAturan({ buka, onBukaBerubah }: { buka: boolean; onBukaBerubah: (b: boolean) => void }) {
  const ctl = useAturanAnomali(buka, () => onBukaBerubah(false));
  const { d, simpan, superAdmin } = ctl;
  return (
    <PanelSamping
      buka={buka}
      onBukaBerubah={onBukaBerubah}
      judul="Aturan anomali"
      keterangan="Ambang bawaan global untuk semua komunitas"
      footer={
        d ? (
          <>
            {superAdmin ? (
              <Tombol varian="sekunder" className="mr-auto" onClick={ctl.kembalikanBawaan}>
                Kembalikan bawaan
              </Tombol>
            ) : null}
            <Tombol varian="sekunder" onClick={() => onBukaBerubah(false)}>
              {superAdmin ? 'Batal' : 'Tutup'}
            </Tombol>
            {superAdmin ? (
              <Tombol disabled={simpan.isPending || ctl.tidakSah} onClick={() => simpan.mutate()}>
                {simpan.isPending ? 'Menyimpan…' : 'Simpan aturan'}
              </Tombol>
            ) : null}
          </>
        ) : undefined
      }
    >
      <IsiAturanAnomali ctl={ctl} />
    </PanelSamping>
  );
}
