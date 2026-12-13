'use client';

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { KOMUNITAS_ROLE_LABEL } from '@/lib/labels';
import { DialogAlasanAdmin, tampilkanToastBerhasil } from '@/components/admin-1';
import type { KomunitasRole, UserSummary } from '@green-community/types';
import { pesanGalat, teksJenjang, type KeanggotaanKomunitas } from './data';
import { PilihPeran, useSegarkan } from './dialog-formulir';

const teksPeran = (r: KomunitasRole) => {
  const jenjang = teksJenjang(r);
  return `${KOMUNITAS_ROLE_LABEL[r] ?? r}${jenjang ? ` · ${jenjang}` : ''}`;
};

/**
 * Ubah peran per komunitas (frame 271114, perbandingan lama menjadi baru): PATCH /komunitas/:id/members/:membershipId/role {role, reason}.
 * Alasan wajib 5..300 lewat DialogAlasanAdmin; BE memberi tahu Pengurus dan mencatat di Jejak audit.
 */
export function DialogPeranKomunitas({ user, keanggotaan, onTutup }: { user: UserSummary | null; keanggotaan: KeanggotaanKomunitas | null; onTutup: () => void }) {
  if (!user || !keanggotaan) return null;
  return <Isi key={keanggotaan.membershipId} user={user} k={keanggotaan} onTutup={onTutup} />;
}

function Isi({ user, k, onTutup }: { user: UserSummary; k: KeanggotaanKomunitas; onTutup: () => void }) {
  const api = useApi();
  const segarkan = useSegarkan();
  const [baru, setBaru] = useState<KomunitasRole>(k.role);
  const [galat, setGalat] = useState<string | undefined>();
  const simpan = useMutation({
    mutationFn: (reason: string) => api(`/komunitas/${k.komunitasId}/members/${k.membershipId}/role`, { method: 'PATCH', body: { role: baru, reason } }),
    onSuccess: () => {
      segarkan();
      tampilkanToastBerhasil('Peran disimpan', `${user.name} kini ${KOMUNITAS_ROLE_LABEL[baru] ?? baru} di ${k.komunitasName}. Tercatat di Jejak audit.`);
      onTutup();
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal menyimpan peran.'))
  });
  return (
    <DialogAlasanAdmin
      buka
      onBukaBerubah={(b) => !b && onTutup()}
      judul={`Ubah peran ${user.name}?`}
      objek={`${k.komunitasName} · ${KOMUNITAS_ROLE_LABEL[k.role] ?? k.role} menjadi ${KOMUNITAS_ROLE_LABEL[baru] ?? baru}`}
      ringkasan={[
        { label: 'Lama', nilai: teksPeran(k.role) },
        {
          label: 'Baru',
          nilai: (
            <div className="flex flex-col gap-2">
              <PilihPeran nilai={baru} onUbah={(r) => { setBaru(r); setGalat(undefined); }} />
              <span>{teksPeran(baru)}</span>
            </div>
          )
        }
      ]}
      labelAksi="Simpan peran"
      onKonfirmasi={(alasan) => {
        if (baru === k.role) {
          setGalat('Pilih peran yang berbeda dari peran saat ini.');
          return;
        }
        setGalat(undefined);
        simpan.mutate(alasan);
      }}
      sedangMemproses={simpan.isPending}
      galat={galat}
    />
  );
}
