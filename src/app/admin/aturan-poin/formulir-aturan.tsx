'use client';

import * as React from 'react';
import { useSession } from 'next-auth/react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { isSuperAdminUser, type PointRules } from '@green-community/types';
import { useApi } from '@/hooks/use-api';
import { usePointRules } from '@/hooks/use-point-rules';
import { ApiError } from '@/lib/api-client';
import { depositPointsEstimate } from '@/lib/points';
import { AreaIsian, DialogFormulir, Isian, KolomIsian, KotakDampak, RingkasanDialog, Tombol, tampilkanToastBerhasil } from '@/components/admin-1';
import { GalatKartu, KartuPutih, KepalaKartu } from '../dashboard/bagian';

type Aturan = Pick<PointRules, 'pointsPerKg' | 'keaktifanPoints' | 'eventPoints'>;
type Draf = { pointsPerKg: string; keaktifanPoints: string; eventPoints: string };

const MAKS = 100000;

/** Bilangan bulat 0-100000 (sama dengan UpdatePointRulesDto BE), atau null bila kosong/tidak valid. */
function bulat(mentah: string): number | null {
  if (mentah.trim() === '') return null;
  const n = Number(mentah);
  return Number.isInteger(n) && n >= 0 && n <= MAKS ? n : null;
}

const BARIS: { kunci: keyof Aturan; label: string; ringkas: string; bantuan: string }[] = [
  { kunci: 'pointsPerKg', label: 'Poin per kg', ringkas: 'Poin per kg', bantuan: 'Tiap kg sampah yang diverifikasi, berapa pun nilai atau jenisnya.' },
  { kunci: 'keaktifanPoints', label: 'Poin keaktifan', ringkas: 'Poin keaktifan', bantuan: 'Bonus tetap tiap setoran terverifikasi, di luar poin dari berat.' },
  { kunci: 'eventPoints', label: 'Poin event', ringkas: 'Poin event', bantuan: 'Nilai bawaan bila event dibuat tanpa nilai poin.' }
];

/**
 * Kartu "Aturan poin platform" (node 155354) dan dialog "Simpan aturan poin?" (node 169009).
 * Data: GET /point-rules; simpan: PUT /point-rules (BE menolak selain Super Admin dengan 403, jadi Admin Wilayah baca saja dan tanpa tombol simpan).
 * Nilai ditampilkan apa adanya dari server; tidak ada aturan baru. Dialog menampilkan sebelum dan sesudah dari nilai nyata.
 */
export function FormulirAturan() {
  const { data: session } = useSession();
  const api = useApi();
  const queryClient = useQueryClient();
  const aturan = usePointRules();
  const bisaUbah = isSuperAdminUser(session?.user);
  // Sebelum aturan server termuat, kolom berisi nilai bawaan lokal; menyimpan saat itu menimpa kolom lain, jadi formulir dikunci (C08).
  const terkunci = !aturan.isLoaded || !bisaUbah;
  const [draf, setDraf] = React.useState<Draf | null>(null);
  const [dialog, setDialog] = React.useState(false);
  // Alasan opsional (maks. 300) untuk jejak audit; dikirim sebagai `reason` hanya bila diisi.
  const [alasan, setAlasan] = React.useState('');
  const idAlasan = React.useId();

  const nilai: Draf = {
    pointsPerKg: draf?.pointsPerKg ?? String(aturan.pointsPerKg),
    keaktifanPoints: draf?.keaktifanPoints ?? String(aturan.keaktifanPoints),
    eventPoints: draf?.eventPoints ?? String(aturan.eventPoints)
  };
  const baru = { pointsPerKg: bulat(nilai.pointsPerKg), keaktifanPoints: bulat(nilai.keaktifanPoints), eventPoints: bulat(nilai.eventPoints) };
  const sah = baru.pointsPerKg !== null && baru.keaktifanPoints !== null && baru.eventPoints !== null;
  const lama: Aturan = { pointsPerKg: aturan.pointsPerKg, keaktifanPoints: aturan.keaktifanPoints, eventPoints: aturan.eventPoints };
  const berubah = BARIS.filter((b) => baru[b.kunci] !== null && baru[b.kunci] !== lama[b.kunci]);
  const adaPerubahan = !terkunci && sah && berubah.length > 0;

  const simpan = useMutation({
    mutationFn: (body: Aturan & { reason?: string }) => api('/point-rules', { method: 'PUT', body }),
    onSuccess: () => {
      setDialog(false);
      setDraf(null);
      setAlasan('');
      void queryClient.invalidateQueries({ queryKey: ['point-rules'] });
      tampilkanToastBerhasil('Aturan poin disimpan', 'Berlaku untuk setoran berikutnya.');
    }
  });

  const galat = simpan.error ? (simpan.error instanceof ApiError && simpan.error.message ? simpan.error.message : 'Aturan poin gagal disimpan. Coba lagi.') : undefined;

  function ubah(kunci: keyof Aturan, isi: string) {
    setDraf({ ...nilai, [kunci]: isi });
  }

  const sesudah = sah ? (baru as Aturan) : lama;
  const contoh = (a: Aturan) => depositPointsEstimate(10, a.pointsPerKg, a.keaktifanPoints);

  return (
    <KartuPutih aria-labelledby="judul-aturan-poin">
      <KepalaKartu id="judul-aturan-poin" judul="Aturan poin platform" keterangan="Berlaku untuk semua komunitas. Poin yang sudah diberikan tidak ditulis ulang." />
      {aturan.isError && !aturan.isLoaded ? (
        <GalatKartu pesan="Aturan poin tidak bisa dimuat. Formulir dikunci agar nilai bawaan tidak tersimpan." onCobaLagi={aturan.refetch} />
      ) : null}
      <div className="flex flex-wrap gap-4">
        {BARIS.map((b) => {
          const salah = !terkunci && bulat(nilai[b.kunci]) === null;
          const id = `aturan-${b.kunci}`;
          return (
            <div key={b.kunci} className="min-w-[200px] flex-1">
              <Isian id={id} label={b.label} bantuan={salah ? `Isi bilangan bulat 0 sampai ${MAKS.toLocaleString('id-ID')}.` : b.bantuan}>
                <KolomIsian
                  id={id}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={MAKS}
                  step={1}
                  value={aturan.isLoaded ? nilai[b.kunci] : ''}
                  readOnly={terkunci}
                  aria-invalid={salah || undefined}
                  onChange={(e) => ubah(b.kunci, e.target.value)}
                  className={terkunci ? 'border-krem-200 bg-krem-50' : undefined}
                />
              </Isian>
            </div>
          );
        })}
      </div>

      {!bisaUbah && aturan.isLoaded ? (
        <KotakDampak nada="kuning" judul="Hanya baca">
          Admin Wilayah melihat aturan poin platform tanpa dapat mengubahnya. Hanya Super Admin yang dapat mengubah.
        </KotakDampak>
      ) : null}

      {adaPerubahan ? (
        <KotakDampak nada="kuning" judul="Ada perubahan belum disimpan">
          {berubah.map((b) => `${b.ringkas} ${lama[b.kunci]} → ${baru[b.kunci]}`).join(' dan ')}. Belum berlaku sampai disimpan.
        </KotakDampak>
      ) : null}

      {bisaUbah ? (
        <>
          <KotakDampak nada="kuning" judul="Dampak perubahan">
            Hanya memengaruhi poin berikutnya, termasuk setoran yang belum diverifikasi. Perubahan tercatat di jejak audit.
          </KotakDampak>
          <div>
            <Tombol
              disabled={!adaPerubahan}
              aria-describedby="petunjuk-simpan-aturan"
              onClick={() => {
                simpan.reset();
                setAlasan('');
                setDialog(true);
              }}
            >
              Simpan aturan...
            </Tombol>
            <span id="petunjuk-simpan-aturan" className="sr-only">
              {adaPerubahan ? 'Membuka konfirmasi simpan aturan.' : 'Ubah salah satu nilai dengan bilangan bulat yang sah agar tombol ini aktif.'}
            </span>
          </div>
        </>
      ) : null}

      <DialogFormulir
        buka={dialog}
        onBukaBerubah={(b) => {
          if (!simpan.isPending) setDialog(b);
        }}
        judul="Simpan aturan poin?"
        objek="Semua komunitas · Sebelum → Sesudah"
        labelSimpan="Simpan aturan"
        onSimpan={() => {
          if (sah) simpan.mutate({ ...(baru as Aturan), ...(alasan.trim() ? { reason: alasan.trim() } : {}) });
        }}
        simpanNonaktif={!sah}
        sedangMemproses={simpan.isPending}
        galat={galat}
      >
        <RingkasanDialog
          baris={[
            { label: 'Poin per kg', nilai: `${lama.pointsPerKg} → ${sesudah.pointsPerKg} poin per kg setoran` },
            { label: 'Poin keaktifan', nilai: `${lama.keaktifanPoints} → ${sesudah.keaktifanPoints}${lama.keaktifanPoints === sesudah.keaktifanPoints ? ' (tidak berubah)' : ' (tambahan tiap setoran)'}` },
            { label: 'Poin event', nilai: `${lama.eventPoints} → ${sesudah.eventPoints}${lama.eventPoints === sesudah.eventPoints ? ' (tidak berubah)' : ''}` },
            { label: 'Setoran 10 kg', nilai: `${contoh(lama)} → ${contoh(sesudah)} poin` }
          ]}
        />
        <Isian id={idAlasan} label="Alasan (opsional)" bantuan={`${alasan.length}/300 karakter. Tercatat di jejak audit bersama nilai sebelum dan sesudah.`}>
          <AreaIsian id={idAlasan} value={alasan} maxLength={300} placeholder="Mis. Selaraskan dengan kebijakan baru" onChange={(e) => setAlasan(e.target.value)} />
        </Isian>
        <KotakDampak nada="kuning" judul="Berlaku untuk semua komunitas">
          Hanya memengaruhi poin berikutnya. Poin yang sudah diberikan dan poin pada event yang sudah dibuat tidak berubah. Perubahan tercatat di jejak audit.
        </KotakDampak>
      </DialogFormulir>
    </KartuPutih>
  );
}
