'use client';

import { useId, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { ADMIN_PASSWORD_HINT, adminPasswordProblem, isAdminPasswordValid } from '@/lib/admin-password';
import { WASTE_FACILITY_LABEL } from '@/lib/labels';
import { SELECTABLE_WASTE_FACILITY_TYPES } from '@/lib/waste-types';
import { invalidateNavCount } from '@/lib/query-keys';
import { DialogFormulir, Isian, KolomIsian, KotakDampak, tampilkanToastBerhasil } from '@/components/admin-1';
import type { WasteFacility } from '@green-community/types';
import { pesanGalat } from './data';

const KOSONG = {
  komunitasName: '',
  kecamatan: '',
  kelurahan: '',
  address: '',
  contactName: '',
  contactPhone: '',
  email: '',
  password: ''
};

/**
 * Dialog Tambah komunitas (frame 176883): POST /komunitas/register (sama dengan pendaftaran publik; BE membuat komunitas
 * Menunggu verifikasi dan akun Pengurusnya). Batas panjang dan kolom wajib mengikuti RegisterKomunitasDto.
 */
export function DialogTambahKomunitas({ buka, onBukaBerubah }: { buka: boolean; onBukaBerubah: (buka: boolean) => void }) {
  if (!buka) return null;
  return <Isi onBukaBerubah={onBukaBerubah} />;
}

function Isi({ onBukaBerubah }: { onBukaBerubah: (buka: boolean) => void }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const id = useId();
  const [f, setF] = useState(KOSONG);
  const [fasilitas, setFasilitas] = useState<WasteFacility[]>([]);
  const [galat, setGalat] = useState<string | undefined>();

  const ubah = (k: keyof typeof KOSONG) => (e: React.ChangeEvent<HTMLInputElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  const lengkap = Object.values(f).every((v) => v.trim().length > 0) && isAdminPasswordValid(f.password);

  const daftar = useMutation({
    mutationFn: () => api('/komunitas/register', { method: 'POST', body: { ...f, facilities: fasilitas } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['komunitas-list'] });
      queryClient.invalidateQueries({ queryKey: ['komunitas-all'] });
      void invalidateNavCount(queryClient, 'komunitas');
      tampilkanToastBerhasil('Komunitas didaftarkan', 'Masuk daftar Menunggu verifikasi.');
      onBukaBerubah(false);
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal mendaftarkan komunitas.'))
  });

  return (
    <DialogFormulir
      buka
      lebar
      onBukaBerubah={(b) => !daftar.isPending && onBukaBerubah(b)}
      judul="Tambah komunitas"
      objek="Daftarkan komunitas beserta akun Pengurusnya"
      labelSimpan="Daftarkan komunitas"
      onSimpan={() => {
        setGalat(undefined);
        daftar.mutate();
      }}
      simpanNonaktif={!lengkap}
      sedangMemproses={daftar.isPending}
      galat={galat}
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-4">
          <h3 className="text-sm font-semibold text-hutan-900">Komunitas</h3>
          <Isian id={`${id}-nama`} label="Nama komunitas (wajib)" bantuan="Maksimal 120 karakter.">
            <KolomIsian id={`${id}-nama`} value={f.komunitasName} maxLength={120} placeholder="Nama komunitas" onChange={ubah('komunitasName')} required />
          </Isian>
          <Isian id={`${id}-kec`} label="Kecamatan (wajib)">
            <KolomIsian id={`${id}-kec`} value={f.kecamatan} maxLength={100} placeholder="Kecamatan" onChange={ubah('kecamatan')} required />
          </Isian>
          <Isian id={`${id}-kel`} label="Kelurahan (wajib)">
            <KolomIsian id={`${id}-kel`} value={f.kelurahan} maxLength={100} placeholder="Kelurahan" onChange={ubah('kelurahan')} required />
          </Isian>
          <Isian id={`${id}-alamat`} label="Alamat (wajib)" bantuan="Maksimal 300 karakter.">
            <KolomIsian id={`${id}-alamat`} value={f.address} maxLength={300} placeholder="Jalan, nomor, RT/RW" onChange={ubah('address')} required />
          </Isian>
        </div>
        <div className="flex flex-col gap-4">
          <h3 className="text-sm font-semibold text-hutan-900">Narahubung dan akun Pengurus</h3>
          <Isian id={`${id}-kontak`} label="Nama narahubung (wajib)">
            <KolomIsian id={`${id}-kontak`} value={f.contactName} maxLength={100} placeholder="Nama lengkap" onChange={ubah('contactName')} required />
          </Isian>
          <Isian id={`${id}-telp`} label="Nomor kontak (wajib)" bantuan="Belum dipakai akun lain.">
            <KolomIsian id={`${id}-telp`} type="tel" inputMode="tel" value={f.contactPhone} placeholder="Contoh: 081234567890" onChange={ubah('contactPhone')} required />
          </Isian>
          <Isian id={`${id}-email`} label="Email (wajib)" bantuan="Dipakai Pengurus untuk masuk.">
            <KolomIsian id={`${id}-email`} type="email" autoComplete="off" value={f.email} placeholder="nama@contoh.id" onChange={ubah('email')} required />
          </Isian>
          <Isian id={`${id}-sandi`} label="Kata sandi (wajib)" bantuan={adminPasswordProblem(f.password) ?? ADMIN_PASSWORD_HINT}>
            <KolomIsian id={`${id}-sandi`} type="password" autoComplete="new-password" value={f.password} placeholder={ADMIN_PASSWORD_HINT} onChange={ubah('password')} required />
          </Isian>
        </div>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold text-hutan-900">Fasilitas pengolahan (opsional)</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {SELECTABLE_WASTE_FACILITY_TYPES.map((w) => {
            const aktif = fasilitas.includes(w);
            return (
              <label
                key={w}
                className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-r1-12 border px-3 text-sm text-tinta-900 ${aktif ? 'border-hutan-900 bg-limau-100' : 'border-krem-200'}`}
              >
                <input
                  type="checkbox"
                  checked={aktif}
                  onChange={() => setFasilitas((s) => (s.includes(w) ? s.filter((x) => x !== w) : [...s, w]))}
                  className="h-[18px] w-[18px] shrink-0 accent-hutan-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
                />
                {WASTE_FACILITY_LABEL[w] ?? w}
              </label>
            );
          })}
        </div>
        <p className="text-xs text-tinta-700">Pilih semua yang dijalankan komunitas.</p>
      </fieldset>

      <KotakDampak nada="daun" judul="Setelah didaftarkan">
        Komunitas masuk Menunggu verifikasi dan narahubung menjadi Pengurusnya.
      </KotakDampak>
    </DialogFormulir>
  );
}
