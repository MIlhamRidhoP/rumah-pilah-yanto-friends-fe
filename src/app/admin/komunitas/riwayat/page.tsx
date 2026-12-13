'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { formatDateTime, formatNumber } from '@/lib/format';
import { VERIFICATION_STATUS_LABEL } from '@/lib/labels';
import {
  BarFilter,
  JudulHalaman,
  KeadaanGagal,
  KeadaanKosong,
  KolomCariTabel,
  Lencana,
  MemuatTabel,
  SelUtama,
  Tabel,
  Tombol,
  type KolomTabel
} from '@/components/admin-1';
import { isSuperAdminUser, type PaginatedData } from '@green-community/types';
import { MASA_PULIH_HARI, pesanGalat, sisaHariPulih, type BarisTerhapus } from '../data';
import { DialogPulihkanKomunitas } from './dialog-pulihkan';

const PAGE_SIZE = 8;

/**
 * Komunitas / Terhapus (frame 233007): GET /komunitas/deleted. BE belum membatasi daftar ini menurut wilayah, jadi hanya Super Admin
 * yang melihatnya (Admin Wilayah dialihkan ke Komunitas). Pulihkan: khusus Super Admin, maksimal 30 hari (POST /komunitas/:id/restore, alasan wajib).
 */
export default function KomunitasTerhapusPage() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const superAdmin = isSuperAdminUser(session?.user);
  const api = useApi();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [pulih, setPulih] = useState<BarisTerhapus | null>(null);
  const enabled = status === 'authenticated' && superAdmin;

  useEffect(() => {
    if (status === 'authenticated' && !superAdmin) router.replace('/admin/komunitas');
  }, [status, superAdmin, router]);

  const query = useQuery({
    queryKey: ['komunitas-deleted', search, page, 'deletedAt', sortOrder],
    queryFn: () =>
      api<PaginatedData<BarisTerhapus>>('/komunitas/deleted', {
        query: { search: search || undefined, page, pageSize: PAGE_SIZE, sortBy: 'deletedAt', sortOrder }
      }),
    enabled,
    placeholderData: keepPreviousData
  });

  const judul = (
    <JudulHalaman
      remahRoti={
        <nav aria-label="Remah roti">
          Admin <span aria-hidden="true">/</span> Komunitas <span aria-hidden="true">/</span> Terhapus
        </nav>
      }
      judul="Komunitas terhapus"
      subjudul={`Komunitas yang dihapus tidak tampil di daftar, ringkasan, dan peringkat. Datanya tetap disimpan dan bisa dipulihkan Super Admin dalam ${MASA_PULIH_HARI} hari.`}
      aksi={
        <Tombol varian="sekunder" onClick={() => router.push('/admin/komunitas')}>
          Kembali ke Komunitas
        </Tombol>
      }
    />
  );

  if (!superAdmin || query.isPending) {
    return (
      <>
        {judul}
        <p className="sr-only" role="status">
          Memuat komunitas terhapus…
        </p>
        <MemuatTabel />
      </>
    );
  }

  if (query.isError && !query.data) {
    return (
      <>
        {judul}
        <KeadaanGagal
          keterangan={pesanGalat(query.error, 'Server tidak merespons. Periksa koneksi lalu coba lagi.')}
          onCobaLagi={() => void query.refetch()}
        />
      </>
    );
  }

  const data = query.data;
  const total = data?.total ?? 0;
  const baris = data?.items ?? [];
  const totalHalaman = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const dari = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const sampai = Math.min(total, page * PAGE_SIZE);

  if (total === 0 && !search) {
    return (
      <>
        {judul}
        <KeadaanKosong
          judul="Belum ada komunitas terhapus"
          keterangan="Komunitas yang dihapus Super Admin akan tercatat di sini."
          aksi={{ label: 'Kembali ke Komunitas', onKlik: () => router.push('/admin/komunitas') }}
        />
      </>
    );
  }

  const kolom: KolomTabel<BarisTerhapus>[] = [
    {
      id: 'komunitas',
      judul: 'Komunitas',
      lebar: 'flex-[2]',
      render: (r) => <SelUtama judul={r.name} keterangan={[r.kelurahan, r.kecamatan].filter(Boolean).join(', ') || undefined} />
    },
    {
      id: 'status',
      judul: 'Status verifikasi',
      lebar: 'w-[148px] shrink-0',
      render: (r) => <Lencana varian="nonaktif">{VERIFICATION_STATUS_LABEL[r.verificationStatus] ?? r.verificationStatus}</Lencana>
    },
    {
      id: 'anggota',
      judul: 'Anggota saat itu',
      lebar: 'w-[120px] shrink-0',
      render: (r) => <p className="text-sm font-semibold text-tinta-900">{formatNumber(r.memberCount)}</p>
    },
    {
      id: 'dihapus',
      judul: 'Dihapus',
      lebar: 'w-[176px] shrink-0',
      render: (r) => <SelUtama judul={formatDateTime(r.removedAt)} keterangan={r.removedByName ? `oleh ${r.removedByName}` : undefined} />,
      urut: {
        arah: sortOrder,
        label: `Urutkan menurut waktu dihapus: ${sortOrder === 'desc' ? 'terbaru dulu' : 'terlama dulu'}. Aktifkan untuk membalik.`,
        onUbah: () => {
          setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'));
          setPage(1);
        }
      }
    },
    {
      id: 'alasan',
      judul: 'Alasan',
      lebar: 'flex-[2]',
      render: (r) => <p className="text-sm text-tinta-900">{r.removedReason ?? '—'}</p>
    },
    {
      id: 'aksi',
      judul: 'Aksi',
      lebar: 'w-[168px] shrink-0',
      render: (r) => {
        const sisa = sisaHariPulih(r.deletedAt);
        return sisa > 0 ? (
          <div className="flex flex-col items-start gap-1">
            <Tombol varian="sekunder" aria-label={`Pulihkan komunitas ${r.name}`} onClick={() => setPulih(r)}>
              Pulihkan…
            </Tombol>
            <p className="text-xs text-tinta-700">tersisa {sisa} hari</p>
          </div>
        ) : (
          <p className="text-xs text-tinta-700">Lewat {MASA_PULIH_HARI} hari, tidak bisa dipulihkan</p>
        );
      }
    }
  ];

  return (
    <>
      {judul}
      <BarFilter>
        <KolomCariTabel
          aria-label="Cari nama komunitas terhapus"
          placeholder="Cari nama atau alamat"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
      </BarFilter>
      {total === 0 ? (
        <KeadaanKosong
          judul="Tidak ada komunitas yang cocok"
          keterangan="Ubah kata kunci, lalu coba lagi."
          aksi={{ label: 'Atur ulang pencarian', onKlik: () => setSearch('') }}
        />
      ) : (
        <Tabel
          labelTabel="Komunitas terhapus"
          kolom={kolom}
          baris={baris}
          kunci={(r) => r.id}
          paginasi={{
            ringkasan: `Menampilkan ${formatNumber(dari)}–${formatNumber(sampai)} dari ${formatNumber(total)} komunitas`,
            onSebelumnya: page > 1 ? () => setPage((p) => p - 1) : undefined,
            onBerikutnya: page < totalHalaman ? () => setPage((p) => p + 1) : undefined
          }}
        />
      )}
      <DialogPulihkanKomunitas komunitas={pulih} onTutup={() => setPulih(null)} />
    </>
  );
}
