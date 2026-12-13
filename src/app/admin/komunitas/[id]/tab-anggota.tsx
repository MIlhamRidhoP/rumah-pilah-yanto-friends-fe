'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { formatDate, formatNumber } from '@/lib/format';
import { KOMUNITAS_ROLE_LABEL } from '@/lib/labels';
import {
  ALASAN_ADMIN_MAKS,
  ALASAN_ADMIN_MIN,
  AreaIsian,
  BarFilter,
  DialogAlasanAdmin,
  DialogFormulir,
  Isian,
  KeadaanGagal,
  KeadaanKosong,
  Lencana,
  MemuatTabel,
  PilihanIsian,
  SelUtama,
  Tabel,
  Tombol,
  tampilkanToastBerhasil,
  type KolomTabel
} from '@/components/admin-1';
import { pesanGalat, type AnggotaBaris } from '../data';
import { useAnggotaKomunitas, type DetailAdmin } from './data';

type Baris = AnggotaBaris & { joinedAt?: string };
const OPSI_PERAN = [
  { id: 'ALL', label: 'Semua' },
  { id: 'PENGURUS', label: KOMUNITAS_ROLE_LABEL.PENGURUS },
  { id: 'PETUGAS', label: KOMUNITAS_ROLE_LABEL.PETUGAS },
  { id: 'ANGGOTA', label: KOMUNITAS_ROLE_LABEL.ANGGOTA }
];

/**
 * Tab Anggota (frame 266236): GET /komunitas/:id/members (10 per halaman, filter peran). Admin boleh mengubah peran
 * (PATCH members/:mid/role) dan mengaktifkan atau menonaktifkan keanggotaan (PATCH members/:mid/status); keduanya wajib beralasan 5..300.
 */
export function TabAnggota({ d }: { d: DetailAdmin }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const [peran, setPeran] = useState('ALL');
  const [halaman, setHalaman] = useState(1);
  const [ubahPeran, setUbahPeran] = useState<Baris | null>(null);
  const [ubahStatus, setUbahStatus] = useState<Baris | null>(null);
  const q = useAnggotaKomunitas(d.id, halaman, peran === 'ALL' ? undefined : peran);
  const [galat, setGalat] = useState<string | undefined>();

  const segarkan = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-komunitas-members', d.id] });
    void queryClient.invalidateQueries({ queryKey: ['komunitas-members', d.id] });
    void queryClient.invalidateQueries({ queryKey: ['admin-komunitas-profile', d.id] });
  };

  const statusMut = useMutation({
    mutationFn: (v: { m: Baris; alasan: string }) =>
      api(`/komunitas/${d.id}/members/${v.m.id}/status`, { method: 'PATCH', body: { status: v.m.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE', reason: v.alasan } }),
    onSuccess: (_x, v) => {
      segarkan();
      tampilkanToastBerhasil(v.m.status === 'ACTIVE' ? 'Keanggotaan dinonaktifkan' : 'Keanggotaan diaktifkan', 'Pengurus diberi tahu. Tercatat di Jejak audit.');
      setUbahStatus(null);
      setGalat(undefined);
    },
    onError: (e) => setGalat(pesanGalat(e, 'Gagal mengubah status keanggotaan.'))
  });

  const total = q.data?.total ?? 0;
  const baris = q.data?.items ?? [];
  const dari = total === 0 ? 0 : (halaman - 1) * 10 + 1;
  const sampai = Math.min(total, halaman * 10);
  const totalHalaman = Math.max(1, Math.ceil(total / 10));

  const kolom: KolomTabel<Baris>[] = [
    { id: 'nama', judul: 'Anggota', lebar: 'flex-[2]', render: (m) => <SelUtama judul={m.user.name} keterangan={[m.user.email, m.memberCode ? `Kode ${m.memberCode}` : null].filter(Boolean).join(' · ')} /> },
    { id: 'peran', judul: 'Peran', lebar: 'w-[120px] shrink-0', render: (m) => <Lencana varian={m.role === 'PENGURUS' ? 'hutan' : m.role === 'PETUGAS' ? 'daun' : 'netral'}>{KOMUNITAS_ROLE_LABEL[m.role] ?? m.role}</Lencana> },
    { id: 'status', judul: 'Status', lebar: 'w-[112px] shrink-0', render: (m) => <Lencana varian={m.status === 'ACTIVE' ? 'sukses' : 'nonaktif'}>{m.status === 'ACTIVE' ? 'Aktif' : 'Nonaktif'}</Lencana> },
    { id: 'gabung', judul: 'Bergabung', lebar: 'w-[120px] shrink-0', render: (m) => <p className="text-sm text-tinta-900">{m.joinedAt ? formatDate(m.joinedAt) : '—'}</p> },
    {
      id: 'aksi',
      judul: 'Aksi',
      lebar: 'w-[300px] shrink-0',
      render: (m) => (
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/admin/anggota/${m.id}`}
            className="inline-flex h-11 items-center rounded-r1-12 px-3 text-sm font-semibold text-hutan-700 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
          >
            Profil
          </Link>
          <Tombol varian="sekunder" aria-label={`Ubah peran ${m.user.name}`} onClick={() => setUbahPeran(m)}>
            Ubah peran
          </Tombol>
          <Tombol
            varian="sekunder"
            aria-label={`${m.status === 'ACTIVE' ? 'Nonaktifkan' : 'Aktifkan'} ${m.user.name}`}
            onClick={() => {
              setGalat(undefined);
              setUbahStatus(m);
            }}
          >
            {m.status === 'ACTIVE' ? 'Nonaktifkan' : 'Aktifkan'}
          </Tombol>
        </div>
      )
    }
  ];

  return (
    <>
      <BarFilter segmen={OPSI_PERAN} segmenAktif={peran} onSegmen={(id) => { setPeran(id); setHalaman(1); }} labelSegmen="Filter peran" />
      {q.isPending ? (
        <MemuatTabel />
      ) : q.isError ? (
        <KeadaanGagal keterangan={pesanGalat(q.error, 'Anggota tidak dapat dimuat.')} onCobaLagi={() => void q.refetch()} />
      ) : baris.length === 0 ? (
        <KeadaanKosong judul="Belum ada anggota" keterangan="Anggota dan staf komunitas ini akan tampil di sini." />
      ) : (
        <Tabel
          labelTabel="Anggota komunitas"
          kolom={kolom}
          baris={baris}
          kunci={(m) => m.id}
          paginasi={{
            ringkasan: `${formatNumber(dari)}–${formatNumber(sampai)} dari ${formatNumber(total)} keanggotaan`,
            onSebelumnya: halaman > 1 ? () => setHalaman((p) => p - 1) : undefined,
            onBerikutnya: halaman < totalHalaman ? () => setHalaman((p) => p + 1) : undefined
          }}
        />
      )}
      {ubahPeran ? <DialogUbahPeranAnggota komunitasId={d.id} m={ubahPeran} onTutup={() => setUbahPeran(null)} onSelesai={segarkan} /> : null}
      {ubahStatus ? (
        <DialogAlasanAdmin
          buka
          onBukaBerubah={(b) => !b && setUbahStatus(null)}
          judul={ubahStatus.status === 'ACTIVE' ? `Nonaktifkan keanggotaan ${ubahStatus.user.name}?` : `Aktifkan keanggotaan ${ubahStatus.user.name}?`}
          objek={`${ubahStatus.user.name} · ${KOMUNITAS_ROLE_LABEL[ubahStatus.role] ?? ubahStatus.role} di ${d.name}`}
          labelAksi={ubahStatus.status === 'ACTIVE' ? 'Nonaktifkan' : 'Aktifkan'}
          onKonfirmasi={(alasan) => statusMut.mutate({ m: ubahStatus, alasan })}
          sedangMemproses={statusMut.isPending}
          galat={galat}
        />
      ) : null}
    </>
  );
}

function DialogUbahPeranAnggota({ komunitasId, m, onTutup, onSelesai }: { komunitasId: string; m: Baris; onTutup: () => void; onSelesai: () => void }) {
  const api = useApi();
  const [role, setRole] = useState(m.role);
  const [alasan, setAlasan] = useState('');
  const [galat, setGalat] = useState<string | undefined>();
  const simpan = useMutation({
    mutationFn: () => api(`/komunitas/${komunitasId}/members/${m.id}/role`, { method: 'PATCH', body: { role, reason: alasan.trim() } }),
    onSuccess: () => {
      onSelesai();
      tampilkanToastBerhasil('Peran diubah', 'Pengurus diberi tahu. Tercatat di Jejak audit.');
      onTutup();
    },
    onError: (e) => setGalat(pesanGalat(e, 'Gagal mengubah peran.'))
  });
  return (
    <DialogFormulir
      buka
      onBukaBerubah={(b) => !b && onTutup()}
      judul="Ubah peran anggota"
      objek={`${m.user.name} · ${KOMUNITAS_ROLE_LABEL[m.role] ?? m.role}`}
      labelSimpan="Simpan peran"
      simpanNonaktif={role === m.role || alasan.trim().length < ALASAN_ADMIN_MIN}
      sedangMemproses={simpan.isPending}
      galat={galat}
      onSimpan={() => simpan.mutate()}
    >
      <Isian id="ubah-peran" label="Peran baru" bantuan="Pengurus otomatis juga Petugas dan Anggota; Petugas juga Anggota.">
        <PilihanIsian id="ubah-peran" value={role} onChange={(e) => setRole(e.target.value as Baris['role'])}>
          {(['PENGURUS', 'PETUGAS', 'ANGGOTA'] as const).map((r) => (
            <option key={r} value={r}>
              {KOMUNITAS_ROLE_LABEL[r]}
            </option>
          ))}
        </PilihanIsian>
      </Isian>
      <Isian id="ubah-peran-alasan" label={`Alasan (wajib, ${ALASAN_ADMIN_MIN}–${ALASAN_ADMIN_MAKS} karakter)`} bantuan={`${alasan.length}/${ALASAN_ADMIN_MAKS} karakter. Tercatat di Jejak audit.`}>
        <AreaIsian id="ubah-peran-alasan" value={alasan} maxLength={ALASAN_ADMIN_MAKS} placeholder="Tulis alasan" onChange={(e) => setAlasan(e.target.value)} />
      </Isian>
    </DialogFormulir>
  );
}
