'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Star } from 'lucide-react';
import { Banner1, Tombol1 } from '@/components/pwa-1/elemen';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import type { MyContactInfo } from '@green-community/types';
import { AppBarDetail1, DialogBahaya1, kelasLabel1 } from './umum';

/** Profil / Edit (frame 21957): nama lengkap dan nomor WhatsApp; PATCH /auth/me (nama min. 2 karakter, ponsel divalidasi BE). */
/** Kolom isian Profil (node 22420): tinggi 52, radius 18, putih bergaris krem/200 1,5; fokus daun/600. */
const kelasProfil1 =
  'h-[52px] w-full rounded-[18px] border-[1.5px] border-krem-200 bg-kartu px-[18px] text-[15px] text-tinta-900 placeholder:text-tinta-500 focus-visible:border-daun-600 focus-visible:outline-none';

export function ProfilUbah1() {
  const api = useApi();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: session, update, status } = useSession();
  const { membership } = useActiveMembership();
  // Frame Petugas 45419: nama staf tampil di daftar setoran dan rekap, bukan di postingan/peringkat seperti Anggota.
  const staf = membership?.role === 'PETUGAS' || membership?.role === 'PENGURUS';
  const kontak = useQuery({ queryKey: ['my-contact'], queryFn: () => api<MyContactInfo>('/auth/me/contact'), enabled: status === 'authenticated' });
  const [nama, setNama] = useState('');
  const [telepon, setTelepon] = useState('');
  const [galat, setGalat] = useState<string | null>(null);
  const [terisi, setTerisi] = useState(false);
  useEffect(() => {
    if (!terisi && session?.user && kontak.data) {
      setNama(session.user.name ?? '');
      setTelepon(kontak.data.phone ?? '');
      setTerisi(true);
    }
  }, [terisi, session?.user, kontak.data]);

  const simpan = useMutation({
    mutationFn: () => api('/auth/me', { method: 'PATCH', body: { name: nama.trim(), phone: telepon.trim() || null } }),
    onSuccess: async () => {
      await update({ name: nama.trim() });
      queryClient.invalidateQueries({ queryKey: ['my-contact'] });
      toast.success('Profil diperbarui');
      router.push('/app/akun');
    },
    onError: (e) => setGalat(e instanceof ApiError ? e.message : 'Gagal menyimpan profil, silakan coba lagi')
  });
  const namaPendek = nama.trim().length < 2;

  return (
    <div>
      <AppBarDetail1 judul="Profil" />
      <form
        className="flex flex-col gap-3.5 px-5 pb-8 pt-1"
        onSubmit={(e) => {
          e.preventDefault();
          setGalat(null);
          if (!namaPendek) simpan.mutate();
        }}
      >
        <p className="flex h-11 items-center text-sm text-tinta-500">Ubah data diri</p>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="profil-nama" className="text-sm font-bold leading-[17px] text-tinta-900">
            Nama Lengkap
          </label>
          <input id="profil-nama" value={nama} maxLength={120} onChange={(e) => setNama(e.target.value)} className={kelasProfil1} autoComplete="name" />
          <p className="text-xs leading-[15px] text-tinta-500">{staf ? 'Nama ini tampil di daftar setoran dan rekap.' : 'Nama ini tampil di postingan dan peringkat.'}</p>
          {nama && namaPendek ? <p role="alert" className="text-sm font-bold text-bahaya-600">Nama minimal 2 karakter</p> : null}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="profil-hp" className="text-sm font-bold leading-[17px] text-tinta-900">
            Nomor WhatsApp (opsional)
          </label>
          <input id="profil-hp" type="tel" inputMode="tel" value={telepon} onChange={(e) => setTelepon(e.target.value)} className={kelasProfil1} placeholder="08xxxxxxxxxx" />
          <p className="text-xs leading-[15px] text-tinta-500">Dipakai hanya jika Anda dipilih sebagai narahubung.</p>
        </div>
        {galat ? <Banner1 varian="galat">{galat}</Banner1> : null}
        <Tombol1 type="submit" className="h-12" disabled={namaPendek || simpan.isPending}>
          {simpan.isPending ? 'Menyimpan...' : 'Simpan'}
        </Tombol1>
      </form>
    </div>
  );
}

interface ItemRating {
  id: string;
  score: number;
  comment: string | null;
  author: { id: string; name: string };
}
interface DaftarRating {
  items: ItemRating[];
}

/** Rating / Normal (frame 21958): kartu penilaian radius 28 dengan 5 bintang, keterangan "n dari 5", komentar opsional. */
export function RatingAnggota1() {
  const api = useApi();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  const idSaya = session?.user?.id;
  const [skor, setSkor] = useState(0);
  const [komentar, setKomentar] = useState('');
  const [terisi, setTerisi] = useState(false);
  const [dialogHapus, setDialogHapus] = useState(false);

  const { data, isError, refetch } = useQuery({
    queryKey: ['ratings', komunitasId],
    queryFn: () => api<DaftarRating>('/community-feed/ratings', { query: { komunitasId, pageSize: 20 } }),
    enabled: !!komunitasId
  });
  const milikSaya = (data?.items ?? []).find((r) => r.author.id === idSaya);
  useEffect(() => {
    if (milikSaya && !terisi) {
      setSkor(milikSaya.score);
      setKomentar(milikSaya.comment ?? '');
      setTerisi(true);
    }
  }, [milikSaya, terisi]);

  const kirim = useMutation({
    mutationFn: () => api('/community-feed/ratings', { method: 'POST', body: { komunitasId, score: skor, comment: komentar || undefined } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ratings', komunitasId] });
      toast.success(milikSaya ? 'Penilaian Anda diperbarui' : 'Terima kasih atas penilaian Anda');
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Gagal mengirim penilaian')
  });
  const hapus = useMutation({
    mutationFn: (id: string) => api(`/community-feed/ratings/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ratings', komunitasId] });
      toast.success('Penilaian Anda dihapus');
      setSkor(0);
      setKomentar('');
      setTerisi(false);
      setDialogHapus(false);
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Gagal menghapus penilaian')
  });

  return (
    <div>
      <AppBarDetail1 judul="Beri Penilaian" />
      <div className="flex flex-col gap-4 px-5 pb-8">
        {isError ? (
          <Banner1 varian="galat" judul="Penilaian lama gagal dimuat">
            <button type="button" onClick={() => refetch()} className="mt-1 min-h-11 font-bold underline">
              Coba lagi
            </button>
          </Banner1>
        ) : null}
        <div className="flex flex-col items-center gap-3.5 rounded-r1-28 border border-pasir-200 bg-kartu p-6">
          <h2 className="text-xl font-bold text-tinta-900">Pelayanan petugas</h2>
          <div role="group" aria-label="Nilai bintang" className="flex gap-2">
            {[1, 2, 3, 4, 5].map((s) => (
              <button
                key={s}
                type="button"
                aria-label={`${s} bintang`}
                aria-pressed={s === skor}
                onClick={() => setSkor(s)}
                className={cn('flex h-[52px] w-[52px] items-center justify-center rounded-[18px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700', s <= skor ? 'bg-kuning-500' : 'bg-pasir-200')}
              >
                <Star className={cn('h-6 w-6', s <= skor ? 'text-kuning-900' : 'text-tinta-500')} aria-hidden="true" />
              </button>
            ))}
          </div>
          <p className="text-sm font-bold text-kuning-900">{skor < 1 ? 'Pilih jumlah bintang' : `${skor} dari 5`}</p>
          <label htmlFor="rating-komentar" className={cn(kelasLabel1, 'w-full')}>
            Komentar (opsional)
          </label>
          <textarea
            id="rating-komentar"
            value={komentar}
            maxLength={500}
            rows={1}
            onChange={(e) => setKomentar(e.target.value)}
            placeholder="Tulis komentar singkat"
            className="w-full resize-none min-h-14 max-h-40 rounded-r1-16 border border-pasir-200 bg-krem-50 px-4 py-[18px] text-sm leading-[17px] [field-sizing:content] text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
          />
        </div>
        <Tombol1 className="h-12" disabled={skor < 1 || kirim.isPending} onClick={() => kirim.mutate()}>
          {kirim.isPending ? 'Mengirim...' : milikSaya ? 'Perbarui Penilaian' : 'Kirim Penilaian'}
        </Tombol1>
        {milikSaya ? (
          <Tombol1 varian="bahaya" disabled={hapus.isPending} onClick={() => setDialogHapus(true)}>
            Hapus penilaian saya
          </Tombol1>
        ) : null}
      </div>
      <DialogBahaya1
        buka={dialogHapus}
        onTutup={() => setDialogHapus(false)}
        judul="Hapus penilaian Anda?"
        isi="Ulasan Anda untuk komunitas ini akan dihapus. Anda bisa memberi penilaian lagi nanti."
        labelYa="Hapus penilaian"
        labelBatal="Batal"
        sibuk={hapus.isPending}
        onYa={() => milikSaya && hapus.mutate(milikSaya.id)}
      />
    </div>
  );
}
