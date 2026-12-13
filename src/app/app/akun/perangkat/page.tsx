'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Laptop, Smartphone } from 'lucide-react';
import { toast } from 'sonner';
import { AppBarDetail1 } from '@/components/anggota-1/umum';
import { DialogKonfirmasi1, KeadaanGagal1, Lencana1, MemuatBaris1, Tombol1 } from '@/components/pwa-1';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';

/*
 * Pengurus 1.0 / Akun / Perangkat yang masuk (frame 251000) dan dialog Keluarkan perangkat (251057).
 * BE Pengurus tahap 4: GET /auth/sessions, DELETE /auth/sessions/:id (id = familyId), POST /auth/sessions/logout-others -> {revokedCount}.
 * Kartu: radius 16, garis 1 pasir, padding 16, jarak 12; lingkar ikon 36 daun/100; judul 16/700; keterangan 14 tinta/500; jarak antarkartu 12.
 */

interface SesiPerangkat {
  id: string;
  deviceLabel: string | null;
  ipKasar?: string | null;
  createdAt: string;
  lastUsedAt: string | null;
  current: boolean;
}

const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const dua = (n: number) => String(n).padStart(2, '0');

/** "hari ini, 07.42" atau "8 Des 2026, 19.40" (frame 251000). */
function teksTerakhirAktif(iso: string | null | undefined): string {
  if (!iso) return 'Terakhir aktif belum tercatat';
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return 'Terakhir aktif belum tercatat';
  const jam = `${dua(t.getHours())}.${dua(t.getMinutes())}`;
  const sekarang = new Date();
  const hariIni = t.getFullYear() === sekarang.getFullYear() && t.getMonth() === sekarang.getMonth() && t.getDate() === sekarang.getDate();
  return hariIni ? `Terakhir aktif hari ini, ${jam}` : `Terakhir aktif ${t.getDate()} ${BULAN_PENDEK[t.getMonth()]} ${t.getFullYear()}, ${jam}`;
}

const labelPerangkat = (s: SesiPerangkat) => s.deviceLabel?.trim() || 'Perangkat tidak dikenal';
const perangkatSeluler = (s: SesiPerangkat) => /android|iphone|ipad|ios/i.test(s.deviceLabel ?? '');

function IkonPerangkat1({ sesi }: { sesi: SesiPerangkat }) {
  const Ikon = perangkatSeluler(sesi) ? Smartphone : Laptop;
  return (
    <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-daun-100 text-tinta-900">
      <Ikon className="h-5 w-5" />
    </span>
  );
}

export default function PerangkatMasukPage() {
  const router = useRouter();
  const api = useApi();
  const queryClient = useQueryClient();
  const [dikeluarkan, setDikeluarkan] = useState<SesiPerangkat | null>(null);
  const [konfirmasiSemua, setKonfirmasiSemua] = useState(false);

  const daftar = useQuery({ queryKey: ['auth-sessions'], queryFn: () => api<SesiPerangkat[]>('/auth/sessions') });
  const galat = (pesan: string) => (e: unknown) => toast.error(e instanceof ApiError ? e.message : pesan);

  const keluarkan = useMutation({
    mutationFn: (id: string) => api(`/auth/sessions/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Perangkat dikeluarkan');
      setDikeluarkan(null);
      void queryClient.invalidateQueries({ queryKey: ['auth-sessions'] });
    },
    onError: galat('Perangkat belum bisa dikeluarkan')
  });
  const keluarkanSemua = useMutation({
    mutationFn: () => api<{ revokedCount: number }>('/auth/sessions/logout-others', { method: 'POST' }),
    onSuccess: (r) => {
      setKonfirmasiSemua(false);
      toast.success(r.revokedCount > 0 ? `${r.revokedCount} perangkat lain dikeluarkan` : 'Tidak ada perangkat lain yang masuk');
      void queryClient.invalidateQueries({ queryKey: ['auth-sessions'] });
    },
    onError: (e) => {
      setKonfirmasiSemua(false);
      galat('Perangkat lain belum bisa dikeluarkan')(e);
    }
  });

  const semua = daftar.data ?? [];
  const ini = semua.find((s) => s.current);
  const lain = semua.filter((s) => !s.current);

  return (
    <div>
      <AppBarDetail1 judul="Perangkat yang masuk" onKembali={() => router.push('/app/akun')} />
      <div className="flex flex-col gap-3 px-4 pb-8 pt-1.5">
        {daftar.isLoading ? (
          <MemuatBaris1 jumlah={3} tinggi={96} label="Memuat perangkat" />
        ) : daftar.isError ? (
          <KeadaanGagal1 judul="Perangkat belum bisa dimuat" keterangan="Periksa sambungan, lalu coba lagi." onCobaLagi={() => void daftar.refetch()} />
        ) : (
          <>
            {ini ? (
              <section className="flex flex-col gap-3 rounded-r1-16 border border-pasir-200 bg-kartu p-4" aria-label="Perangkat ini">
                <div className="flex items-center gap-3">
                  <IkonPerangkat1 sesi={ini} />
                  <p className="min-w-0 flex-1 text-base font-bold text-tinta-900">{labelPerangkat(ini)}</p>
                  <Lencana1 varian="terverifikasi">Perangkat ini</Lencana1>
                </div>
                <p className="text-sm text-tinta-500">Aktif sekarang. Untuk keluar dari perangkat ini, pakai Keluar di Akun saya.</p>
              </section>
            ) : null}

            {lain.map((s) => (
              <section key={s.id} className="flex flex-col gap-3 rounded-r1-16 border border-pasir-200 bg-kartu p-4" aria-label={labelPerangkat(s)}>
                <div className="flex items-center gap-3">
                  <IkonPerangkat1 sesi={s} />
                  <p className="min-w-0 flex-1 text-base font-bold text-tinta-900">{labelPerangkat(s)}</p>
                </div>
                <p className="text-sm text-tinta-500">{teksTerakhirAktif(s.lastUsedAt ?? s.createdAt)}</p>
                <Tombol1 varian="bahaya" onClick={() => setDikeluarkan(s)} aria-label={`Keluarkan ${labelPerangkat(s)}`}>
                  Keluarkan
                </Tombol1>
              </section>
            ))}

            {lain.length > 0 ? (
              <Tombol1 varian="bahaya" disabled={keluarkanSemua.isPending} onClick={() => setKonfirmasiSemua(true)}>
                Keluar dari semua perangkat lain
              </Tombol1>
            ) : (
              <p className="text-sm text-tinta-500">Tidak ada perangkat lain yang sedang masuk.</p>
            )}
          </>
        )}
      </div>

      <DialogKonfirmasi1
        buka={dikeluarkan !== null}
        onTutup={() => setDikeluarkan(null)}
        judul={dikeluarkan ? `Keluarkan ${labelPerangkat(dikeluarkan)}?` : ''}
        isi="Perangkat itu harus masuk lagi dengan sandi."
        labelBatal="Batal"
        labelYa="Keluarkan"
        sejajar
        aksiBahaya
        sibuk={keluarkan.isPending}
        onYa={() => dikeluarkan && keluarkan.mutate(dikeluarkan.id)}
      />

      {/* Dialog / Konfirmasi Sejajar, frame 251646: batal di kiri, aksi bahaya di kanan. */}
      <DialogKonfirmasi1
        buka={konfirmasiSemua}
        onTutup={() => setKonfirmasiSemua(false)}
        judul="Keluar dari semua perangkat lain?"
        isi={`${lain.length} perangkat lain harus masuk lagi dengan sandi. Perangkat ini tetap masuk.`}
        labelBatal="Batal"
        labelYa="Keluar dari semua"
        sejajar
        aksiBahaya
        sibuk={keluarkanSemua.isPending}
        onYa={() => keluarkanSemua.mutate()}
      />
    </div>
  );
}
