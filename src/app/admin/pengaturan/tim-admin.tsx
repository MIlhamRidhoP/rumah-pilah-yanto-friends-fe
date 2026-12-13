'use client';

import * as React from 'react';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isSuperAdminUser, type PaginatedData, type UserSummary } from '@green-community/types';
import { useApi } from '@/hooks/use-api';
import { ADMIN_PASSWORD_HINT, adminPasswordProblem, isAdminPasswordValid } from '@/lib/admin-password';
import { DialogFormulir, DialogKonfirmasiBerisiko, Isian, KeadaanGagal, KolomIsian, Tombol, tampilkanToastBerhasil } from '@/components/admin-1';
import { Segmen } from '../hadiah/segmen';
import { KolomSandi } from '../pengguna/dialog-aksi';
import { pesanGalat } from './data';

const SEGARKAN = ['admin-team', 'users', 'users-stats', 'users-team'];

function useSegarkanTim() {
  const queryClient = useQueryClient();
  return () => {
    for (const k of SEGARKAN) void queryClient.invalidateQueries({ queryKey: [k] });
  };
}

function DialogTambahAdmin({ onTutup }: { onTutup: () => void }) {
  const api = useApi();
  const segarkan = useSegarkanTim();
  const [mode, setMode] = React.useState<'baru' | 'ada'>('baru');
  const [nama, setNama] = React.useState('');
  const [surel, setSurel] = React.useState('');
  const [sandi, setSandi] = React.useState('');
  const [lihat, setLihat] = React.useState(false);
  const [wilayah, setWilayah] = React.useState('');
  const [galat, setGalat] = React.useState<string | undefined>();

  const simpan = useMutation({
    // POST /users membuat akun Admin Wilayah; wilayah (opsional) lewat POST /users/:id/global-role. Mode "ada": cari lewat email lalu beri peran.
    mutationFn: async () => {
      const region = wilayah.trim();
      if (mode === 'baru') {
        const dibuat = await api<{ id: string }>('/users', { method: 'POST', body: { name: nama.trim(), email: surel.trim(), password: sandi } });
        if (region) await api(`/users/${dibuat.id}/global-role`, { method: 'POST', body: { role: 'REGIONAL_ADMIN', regionScope: region } });
        return;
      }
      const pengguna = await api<UserSummary>(`/users/by-email/${encodeURIComponent(surel.trim())}`);
      await api(`/users/${pengguna.id}/global-role`, { method: 'POST', body: { role: 'REGIONAL_ADMIN', regionScope: region || undefined } });
    },
    onSuccess: () => {
      segarkan();
      tampilkanToastBerhasil(mode === 'baru' ? 'Akun admin dibuat' : 'Admin ditambahkan ke tim', 'Tercatat di jejak audit.');
      onTutup();
    },
    onError: (err) => setGalat(pesanGalat(err, mode === 'baru' ? 'Gagal membuat akun admin.' : 'Pengguna dengan email tersebut belum terdaftar di platform.'))
  });

  const lengkap = mode === 'baru' ? nama.trim() !== '' && surel.trim() !== '' && isAdminPasswordValid(sandi) : surel.trim() !== '';
  return (
    <DialogFormulir
      buka
      onBukaBerubah={(b) => !b && onTutup()}
      judul={mode === 'baru' ? 'Buat akun admin' : 'Beri akses admin'}
      objek="Khusus Super Admin"
      labelSimpan={mode === 'baru' ? 'Buat akun admin' : 'Beri akses admin'}
      onSimpan={() => simpan.mutate()}
      simpanNonaktif={!lengkap}
      sedangMemproses={simpan.isPending}
      galat={galat}
    >
      <Segmen
        label="Cara menambah admin"
        peran="radio"
        opsi={[
          { id: 'baru', label: 'Buat akun baru' },
          { id: 'ada', label: 'Dari pengguna terdaftar' }
        ]}
        nilai={mode}
        onUbah={(id) => {
          setMode(id as 'baru' | 'ada');
          setGalat(undefined);
        }}
      />
      {mode === 'baru' ? (
        <Isian id="admin-nama" label="Nama (wajib)" bantuan="Maksimal 120 karakter.">
          <KolomIsian id="admin-nama" maxLength={120} value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Nama lengkap" />
        </Isian>
      ) : null}
      <Isian id="admin-surel" label="Email (wajib)" bantuan={mode === 'baru' ? 'Belum dipakai akun lain.' : 'Email pengguna yang sudah terdaftar di platform.'}>
        <KolomIsian id="admin-surel" type="email" value={surel} onChange={(e) => setSurel(e.target.value)} placeholder="nama@contoh.id" />
      </Isian>
      {mode === 'baru' ? (
        <Isian
          id="admin-sandi"
          label="Kata sandi (wajib)"
          bantuan={adminPasswordProblem(sandi) ?? `${ADMIN_PASSWORD_HINT}. Sampaikan lewat jalur yang aman.`}
        >
          <KolomSandi id="admin-sandi" value={sandi} onChange={setSandi} placeholder={ADMIN_PASSWORD_HINT} lihat={lihat} onLihat={() => setLihat((v) => !v)} />
        </Isian>
      ) : null}
      <div className="flex flex-col gap-0.5">
        <p className="text-xs text-tinta-700">Peran</p>
        <p className="text-sm font-semibold text-tinta-900">Admin Wilayah</p>
      </div>
      <Isian id="admin-wilayah" label="Cakupan wilayah (opsional)" bantuan="Wilayah yang diurus Admin Wilayah ini.">
        <KolomIsian id="admin-wilayah" value={wilayah} onChange={(e) => setWilayah(e.target.value)} placeholder="Contoh: Antapani" />
      </Isian>
      <p className="text-xs text-tinta-700">Hanya Super Admin yang dapat menambah admin. Perubahan tercatat di Jejak audit.</p>
    </DialogFormulir>
  );
}

function DialogCabutAdmin({ admin, onTutup }: { admin: UserSummary; onTutup: () => void }) {
  const api = useApi();
  const segarkan = useSegarkanTim();
  const [galat, setGalat] = React.useState<string | undefined>();
  const cabut = useMutation({
    mutationFn: () => api(`/users/${admin.id}/global-role/${admin.globalRole}`, { method: 'DELETE' }),
    onSuccess: () => {
      segarkan();
      tampilkanToastBerhasil('Akses admin dicabut', 'Tercatat di jejak audit.');
      onTutup();
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal mencabut akses admin.'))
  });
  const pendek = admin.name.split(' ')[0];
  return (
    <DialogKonfirmasiBerisiko
      buka
      onBukaBerubah={(b) => !b && onTutup()}
      judul={`Cabut akses admin ${admin.name}?`}
      objek={`${admin.name} · Admin Wilayah${admin.regionScope ? ` ${admin.regionScope}` : ''} · ${admin.email}`}
      ringkasan={[
        { label: 'Akses', nilai: 'Konsol Admin langsung ditolak pada permintaan berikutnya' },
        { label: 'Akun', nilai: `Tidak dihapus dan tidak dikeluarkan; ${pendek} dialihkan ke aplikasi biasa` },
        { label: 'Pemulihan', nilai: 'Super Admin dapat memberikan peran lagi' },
        { label: 'Pencatatan', nilai: 'Tercatat di Jejak audit atas nama Anda' }
      ]}
      info={{ label: 'Hanya Super Admin', isi: 'Admin Wilayah dapat melihat tim admin, tetapi tidak dapat mencabut akses.' }}
      labelBahaya="Cabut akses admin"
      onKonfirmasi={() => cabut.mutate()}
      sedangMemproses={cabut.isPending}
      galat={galat}
    />
  );
}

/** Kartu Tim admin (node 163653): GET /users?roleFilter=ADMIN. Tambah dan cabut hanya Super Admin (BE menolak yang lain). */
export function KartuTimAdmin() {
  const api = useApi();
  const { data: session, status } = useSession();
  const superAdmin = isSuperAdminUser(session?.user);
  const [tambah, setTambah] = React.useState(false);
  const [cabut, setCabut] = React.useState<UserSummary | null>(null);
  const tim = useQuery({
    queryKey: ['admin-team'],
    queryFn: () => api<PaginatedData<UserSummary>>('/users', { query: { roleFilter: 'ADMIN', pageSize: 100 } }),
    enabled: status === 'authenticated'
  });
  const anggota = tim.data?.items ?? [];
  const jumlahSuper = anggota.filter((u) => isSuperAdminUser(u)).length;
  const jumlahWilayah = anggota.length - jumlahSuper;

  return (
    <section aria-label="Tim admin" className="flex flex-col gap-3 rounded-r1-20 bg-kartu p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-hutan-900">Tim admin</h2>
        {superAdmin ? <Tombol onClick={() => setTambah(true)}>Buat akun admin</Tombol> : null}
      </div>
      {tim.isPending ? (
        <p role="status" className="py-4 text-sm text-tinta-700">
          Memuat tim admin…
        </p>
      ) : tim.isError ? (
        <KeadaanGagal className="p-6" keterangan={pesanGalat(tim.error, 'Tim admin belum bisa dimuat. Periksa koneksi lalu coba lagi.')} onCobaLagi={() => void tim.refetch()} />
      ) : anggota.length === 0 ? (
        <p className="py-4 text-sm text-tinta-700">Belum ada admin terdaftar.</p>
      ) : (
        <>
          <p className="text-xs text-tinta-700">
            {jumlahSuper} Super Admin, {jumlahWilayah} Admin Wilayah. Hanya Super Admin dapat menambah atau mencabut admin.
          </p>
          <ul className="flex flex-col gap-2">
            {anggota.map((u) => {
              const adalahSuper = isSuperAdminUser(u);
              const saya = u.id === session?.user?.id;
              return (
                <li key={u.id} className="flex min-h-[52px] items-center gap-3 rounded-r1-12 border border-krem-200 px-3 py-1">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-tinta-900">{u.name}</p>
                    <p className="truncate text-xs text-tinta-700">
                      {adalahSuper ? 'Super Admin' : ['Admin Wilayah', u.regionScope, u.email].filter(Boolean).join(' · ')}
                      {saya ? ' · Anda' : ''}
                    </p>
                  </div>
                  {superAdmin && saya ? (
                    // BE menjawab 400 bila admin mencabut perannya sendiri, jadi tombol nonaktif dengan penjelasan (frame 302454).
                    <Tombol varian="bahayaGaris" disabled title="Anda tidak dapat mencabut akses admin Anda sendiri." aria-label="Cabut akses admin sendiri, tidak tersedia">
                      Cabut
                    </Tombol>
                  ) : superAdmin && !adalahSuper ? (
                    <Tombol varian="bahayaGaris" aria-label={`Cabut akses admin ${u.name}`} onClick={() => setCabut(u)}>
                      Cabut
                    </Tombol>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </>
      )}
      {tambah ? <DialogTambahAdmin onTutup={() => setTambah(false)} /> : null}
      {cabut ? <DialogCabutAdmin admin={cabut} onTutup={() => setCabut(null)} /> : null}
    </section>
  );
}
