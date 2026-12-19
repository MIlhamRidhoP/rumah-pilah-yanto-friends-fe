'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { ChevronRight, Users } from 'lucide-react';
import { KeadaanGagal1, KeadaanKosong1, MemuatBaris1, Tombol1 } from '@/components/pwa-1/elemen';
import { useApi } from '@/hooks/use-api';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { formatNumber } from '@/lib/format';
import { AppBarDetail1, useLihatSaja1 } from './umum';
import type { PaginatedData } from '@green-community/types';

/*
 * Linkage / Jelajah (22476, catatan 148840). Data: GET /komunitas/jelajah?page&pageSize (komunitas APPROVED selain milik sendiri;
 * id, name, photoUrl, kecamatan, kelurahan, memberCount, totalPoints, joinRequestPending). Gabung lewat alur yang sudah ada di
 * Profil Komunitas /app/komunitas/[id] (POST /komunitas/:id/join-requests); kartu menautkan ke sana.
 * Frame tidak memuat kolom cari; parameter search/kecamatan BE belum dipakai.
 */

interface ItemJelajah {
  id: string;
  name: string;
  photoUrl: string | null;
  kecamatan: string | null;
  kelurahan: string | null;
  memberCount: number;
  totalPoints: number;
  joinRequestPending: boolean;
}

const UKURAN = 20;

export function Jelajah1() {
  const api = useApi();
  const router = useRouter();
  const { status } = useSession();
  const lihatSaja = useLihatSaja1();
  const { membership } = useActiveMembership();
  const q = useInfiniteQuery({
    queryKey: ['komunitas-jelajah'],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => api<PaginatedData<ItemJelajah>>('/komunitas/jelajah', { query: { page: pageParam, pageSize: UKURAN } }),
    getNextPageParam: (last) => (last.page * last.pageSize < last.total ? last.page + 1 : undefined),
    enabled: status === 'authenticated'
  });
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div>
      <AppBarDetail1 judul="Jelajah Komunitas" onKembali={() => router.push(lihatSaja || membership?.role === 'PENGURUS' ? '/app/lainnya' : '/app/komunitas')} />
      <div className="flex flex-col gap-3.5 px-5 pb-6 pt-1">
        <p className="text-sm text-tinta-500">Temukan komunitas lain</p>
        {q.isLoading ? (
          <MemuatBaris1 jumlah={3} tinggi={105} label="Memuat komunitas" />
        ) : q.isError ? (
          <KeadaanGagal1 judul="Komunitas belum bisa dimuat" keterangan="Periksa koneksi internet, lalu coba lagi." onCobaLagi={() => void q.refetch()} />
        ) : items.length === 0 ? (
          <KeadaanKosong1 judul="Belum ada komunitas lain" keterangan="Komunitas lain yang sudah aktif akan muncul di sini." />
        ) : (
          <>
            <ul className="flex flex-col gap-3.5">
              {items.map((k) => {
                const lokasi = [k.kelurahan, k.kecamatan].filter(Boolean).join(', ');
                return (
                  <li key={k.id}>
                    <Link
                      href={`/app/komunitas/${k.id}`}
                      className="flex items-center gap-3.5 rounded-r1-24 border border-krem-200 bg-kartu p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
                    >
                      <span aria-hidden="true" className="flex h-[52px] w-[52px] shrink-0 items-center justify-center overflow-hidden rounded-r1-18 bg-daun-100 text-tinta-900">
                        {k.photoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={k.photoUrl} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <Users className="h-6 w-6" />
                        )}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                        <span className="text-base font-bold leading-[19px] text-tinta-900">{k.name}</span>
                        <span className="text-xs leading-[15px] text-tinta-500">
                          {lokasi ? `${lokasi} · ` : ''}
                          {formatNumber(k.totalPoints)} pts
                          {k.joinRequestPending ? ' · Permintaan terkirim' : ''}
                        </span>
                      </span>
                      <ChevronRight className="h-6 w-6 shrink-0 text-tinta-900" aria-hidden="true" />
                    </Link>
                  </li>
                );
              })}
            </ul>
            {q.hasNextPage ? (
              <Tombol1 varian="garis" disabled={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>
                {q.isFetchingNextPage ? 'Memuat...' : 'Muat lebih banyak'}
              </Tombol1>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
