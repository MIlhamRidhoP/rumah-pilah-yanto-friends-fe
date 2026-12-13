'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { useApi } from '@/hooks/use-api';
import { WASTE_FACILITY_LABEL } from '@/lib/labels';
import { KeadaanGagal, KeadaanKosong, MemuatTabel } from '@/components/admin-1';
import type { PaginatedData } from '@green-community/types';
import { labelAksi, labelObjek, waktuWib } from '../../jejak-audit/label';
import type { Peristiwa } from '../../jejak-audit/panel-peristiwa';
import { pesanGalat, useRiwayatFasilitas } from '../data';
import type { DetailAdmin } from './data';

interface RiwayatNama {
  id: string;
  oldName: string;
  newName: string;
  changedAt: string;
  changedBy: { id: string; name: string } | null;
}

function Kartu({ judul, children, aksi }: { judul: string; children: React.ReactNode; aksi?: React.ReactNode }) {
  return (
    <section aria-label={judul} className="flex flex-col gap-3 rounded-r1-20 bg-kartu p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold leading-[22px] text-hutan-900">{judul}</h2>
        {aksi}
      </div>
      {children}
    </section>
  );
}

/** Tab Riwayat (frame 266801): jejak audit komunitas (GET /audit-logs?komunitasId=), riwayat nama, dan riwayat fasilitas. */
export function TabRiwayat({ d }: { d: DetailAdmin }) {
  const api = useApi();
  const { status } = useSession();
  const aktif = status === 'authenticated';
  const audit = useQuery({
    queryKey: ['admin-komunitas-audit', d.id],
    queryFn: () => api<PaginatedData<Peristiwa>>('/audit-logs', { query: { komunitasId: d.id, page: 1, pageSize: 15 } }),
    enabled: aktif
  });
  const nama = useQuery({ queryKey: ['komunitas-name-history', d.id], queryFn: () => api<RiwayatNama[]>(`/komunitas/${d.id}/name-history`), enabled: aktif });
  const fasilitas = useRiwayatFasilitas(d.id);

  return (
    <>
      <Kartu
        judul="Jejak audit"
        aksi={
          <Link href={`/admin/jejak-audit?komunitas=${d.id}`} className="inline-flex h-11 items-center rounded-r1-12 px-3 text-sm font-semibold text-hutan-700 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
            Buka di Jejak audit
          </Link>
        }
      >
        {audit.isPending ? (
          <MemuatTabel baris={4} />
        ) : audit.isError ? (
          <KeadaanGagal keterangan={pesanGalat(audit.error, 'Jejak audit tidak dapat dimuat.')} onCobaLagi={() => void audit.refetch()} />
        ) : audit.data.items.length === 0 ? (
          <KeadaanKosong judul="Belum ada catatan" keterangan="Perubahan data komunitas ini akan tercatat di sini." />
        ) : (
          <ul className="flex flex-col">
            {audit.data.items.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 border-b border-krem-200 py-3 last:border-b-0">
                <p className="w-[180px] shrink-0 text-sm text-tinta-700">{waktuWib(p.createdAt).penuh}</p>
                <p className="min-w-0 flex-1 text-sm font-semibold text-tinta-900">
                  {labelAksi(p.action)}
                  <span className="block text-xs font-normal text-tinta-700">{labelObjek(p.entityType)}</span>
                </p>
                <p className="w-[160px] shrink-0 truncate text-sm text-tinta-900">{p.actor?.name ?? 'Sistem'}</p>
              </li>
            ))}
          </ul>
        )}
      </Kartu>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Kartu judul="Riwayat nama">
          {nama.isPending ? (
            <p role="status" className="text-sm text-tinta-700">
              Memuat…
            </p>
          ) : nama.isError ? (
            <p role="alert" className="text-sm text-bahaya-600">
              {pesanGalat(nama.error, 'Riwayat nama tidak dapat dimuat.')}
            </p>
          ) : nama.data.length === 0 ? (
            <p className="text-sm text-tinta-700">Nama belum pernah diubah.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {nama.data.map((n) => (
                <li key={n.id} className="flex flex-col gap-0.5">
                  <p className="text-sm font-semibold text-tinta-900">
                    {n.oldName} <span aria-hidden="true">→</span> <span className="sr-only">menjadi</span> {n.newName}
                  </p>
                  <p className="text-xs text-tinta-700">
                    {waktuWib(n.changedAt).penuh}
                    {n.changedBy ? ` · ${n.changedBy.name}` : ''}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Kartu>
        <Kartu judul="Riwayat fasilitas">
          {fasilitas.isPending ? (
            <p role="status" className="text-sm text-tinta-700">
              Memuat…
            </p>
          ) : fasilitas.isError ? (
            <p role="alert" className="text-sm text-bahaya-600">
              {pesanGalat(fasilitas.error, 'Riwayat fasilitas tidak dapat dimuat.')}
            </p>
          ) : (fasilitas.data ?? []).length === 0 ? (
            <p className="text-sm text-tinta-700">Fasilitas belum pernah diubah.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {fasilitas.data!.map((h) => (
                <li key={h.id} className="flex flex-col gap-0.5">
                  <p className="text-sm font-semibold text-tinta-900">
                    {WASTE_FACILITY_LABEL[h.facility] ?? h.facility} {h.action === 'ACTIVATED' ? 'diaktifkan' : 'dinonaktifkan'}
                  </p>
                  <p className="text-xs text-tinta-700">
                    {waktuWib(h.changedAt).penuh}
                    {h.changedBy ? ` · ${h.changedBy.name}` : ''}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Kartu>
      </div>
    </>
  );
}
