'use client';

import { useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useMutation } from '@tanstack/react-query';
import { Tombol, tampilkanToastBerhasil } from '@/components/admin-1';
import { GambarAtau } from '@/components/ui/gambar-atau';
import { useApi } from '@/hooks/use-api';
import { ACCEPT_FOTO, periksaFoto, periksaIsiFoto, pesanGalatUnggah } from '@/lib/foto';
import { initialsOf } from '@/lib/utils';

/** Foto profil Admin: unggah ke POST /media/upload (folder avatars) lalu PATCH /auth/me { avatarUrl }; null = hapus. Alur sama dengan Akun Anggota. */
export function FotoProfilAdmin() {
  const api = useApi();
  const { data: session, update } = useSession();
  const masukan = useRef<HTMLInputElement>(null);
  const [galat, setGalat] = useState<string | undefined>();
  const foto = session?.user?.avatarUrl;

  const simpan = useMutation({
    mutationFn: async (berkas: File | null) => {
      let url: string | null = null;
      if (berkas) {
        const isi = new FormData();
        isi.append('file', berkas);
        isi.append('folder', 'avatars');
        url = (await api<{ url: string }>('/media/upload', { method: 'POST', body: isi })).url;
      }
      await api('/auth/me', { method: 'PATCH', body: { avatarUrl: url } });
      await update({ avatarUrl: url });
      return url;
    },
    onSuccess: (url) => tampilkanToastBerhasil(url ? 'Foto profil diperbarui' : 'Foto profil dihapus'),
    onError: (err, berkas) =>
      setGalat(pesanGalatUnggah(err, berkas ? 'Gagal mengunggah foto. Coba lagi.' : 'Gagal menghapus foto. Coba lagi.'))
  });

  async function pilih(berkas: File) {
    setGalat(undefined);
    const salah = periksaFoto(berkas) ?? (await periksaIsiFoto(berkas));
    if (salah) setGalat(salah);
    else simpan.mutate(berkas);
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-3">
        <span
          className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-limau-400 text-xl font-bold text-limau-900"
          aria-hidden="true"
        >
          <GambarAtau url={foto}>{initialsOf(session?.user?.name)}</GambarAtau>
        </span>
        <Tombol varian="sekunder" disabled={simpan.isPending} onClick={() => masukan.current?.click()}>
          {simpan.isPending ? 'Menyimpan…' : foto ? 'Ganti foto' : 'Unggah foto'}
        </Tombol>
        {foto ? (
          <Tombol
            varian="bahayaGaris"
            disabled={simpan.isPending}
            onClick={() => {
              setGalat(undefined);
              simpan.mutate(null);
            }}
          >
            Hapus foto
          </Tombol>
        ) : null}
        <input
          ref={masukan}
          type="file"
          accept={ACCEPT_FOTO}
          aria-label="Pilih berkas foto profil"
          className="hidden"
          onChange={(e) => {
            const berkas = e.target.files?.[0];
            e.target.value = '';
            if (berkas) void pilih(berkas);
          }}
        />
      </div>
      {galat ? (
        <p role="alert" className="text-xs font-semibold text-bahaya-600">
          {galat}
        </p>
      ) : null}
    </div>
  );
}
