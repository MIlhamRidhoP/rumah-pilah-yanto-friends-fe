'use client';

import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import { Lencana1, SheetBawah1, Tombol1 } from '@/components/pwa-1';
import { useApi } from '@/hooks/use-api';
import { KOMUNITAS_ROLE_LABEL } from '@/lib/labels';
import { cn } from '@/lib/utils';

/*
 * "Dihitung oleh" per sesi timbang (Pengurus tahap 4, keputusan pemilik No. 7). BE: PUT komunitas/:id/weigh-sessions/:date/counted-by
 * {membershipId|null} (hanya PENGURUS; null = kembali ke bawaan pencatat sesi); detail dan daftar sesi memuat countedBy dan countedByIsDefault.
 * Kandidat = GET komunitas/:id/members, peran PETUGAS atau PENGURUS berstatus ACTIVE. Sheet memakai pola baris pilihan "Ganti peran" (Petugas 1.0
 * frame 49315): terpilih berlatar daun/100 dengan garis hutan/700 dan centang. Belum ada frame khusus sheet ini (BUTUH FRAME).
 * Sheet kini mengikuti frame 251708 (sheet 251739): radio "Nama · Peran", lencana "Bawaan" pada pencatat sesi, tombol Batal dan Simpan; pilihan baru tersimpan saat Simpan.
 */

export interface CountedBy {
  membershipId: string;
  name: string;
  role: string;
}

export interface KandidatDihitung {
  membershipId: string;
  nama: string;
  peran: string;
}

interface AnggotaBaris {
  id: string;
  role: string;
  status: string;
  user: { id: string; name: string };
}

/** Petugas dan Pengurus aktif komunitas; kunci cache sama dengan daftar anggota Pengurus (pageSize 300). */
export function useKandidatDihitung(komunitasId: string | null | undefined, aktif: boolean) {
  const api = useApi();
  const { status } = useSession();
  const q = useQuery({
    queryKey: ['members', komunitasId, 'all'],
    queryFn: () => api<{ items: AnggotaBaris[]; total: number }>(`/komunitas/${komunitasId}/members`, { query: { pageSize: 300 } }),
    enabled: aktif && !!komunitasId && status === 'authenticated'
  });
  const kandidat = useMemo<KandidatDihitung[]>(
    () =>
      (q.data?.items ?? [])
        .filter((m) => (m.role === 'PETUGAS' || m.role === 'PENGURUS') && m.status === 'ACTIVE')
        .map((m) => ({ membershipId: m.id, nama: m.user.name, peran: m.role }))
        .sort((a, b) => a.nama.localeCompare(b.nama, 'id')),
    [q.data]
  );
  return { kandidat, memuat: q.isLoading, gagal: q.isError, ulang: () => void q.refetch() };
}

/** Teks "Nama (Peran)" seperti frame 97266 ("Dedi Suryana (Petugas)"). */
export function teksDihitung(c: { name: string; role: string } | null | undefined): string {
  return c ? `${c.name} (${KOMUNITAS_ROLE_LABEL[c.role] ?? c.role})` : '–';
}

/**
 * Sheet pilih "Dihitung oleh" (frame 251739). `nilai` = membershipId terpilih (null = bawaan). `bawaanId` = membershipId pencatat sesi (diberi lencana
 * "Bawaan"; memilihnya mengembalikan ke bawaan lewat onPilih(null)). Tanpa `bawaanId`, `opsiBawaan` menampilkan baris "Bawaan" generik (Rekap saat
 * nilai diganti manual dan bawaan tidak diketahui). Pilihan baru dikirim lewat Simpan.
 */
export function SheetDihitungOleh1({
  buka,
  onTutup,
  kandidat,
  memuat,
  gagal,
  onUlang,
  nilai,
  onPilih,
  opsiBawaan,
  bawaanId,
  tanggal,
  sibuk
}: {
  buka: boolean;
  onTutup: () => void;
  kandidat: KandidatDihitung[];
  memuat: boolean;
  gagal: boolean;
  onUlang: () => void;
  nilai: string | null;
  onPilih: (membershipId: string | null) => void;
  opsiBawaan?: boolean;
  bawaanId?: string | null;
  /** Tanggal sesi untuk keterangan, mis. "Selasa, 17 Nov 2026". */
  tanggal?: string;
  sibuk?: boolean;
}) {
  const awal = nilai ?? bawaanId ?? null;
  const [pilih, setPilih] = useState<string | null>(awal);
  useEffect(() => {
    if (buka) setPilih(awal);
  }, [buka, awal]);
  const radio = (kunci: string | null, judul: string, lencana: boolean) => {
    const terpilih = pilih === kunci;
    return (
      <button
        key={kunci ?? 'bawaan'}
        type="button"
        role="radio"
        aria-checked={terpilih}
        disabled={sibuk}
        onClick={() => setPilih(kunci)}
        className={cn(
          'flex min-h-[52px] w-full items-center gap-3 rounded-r1-14 px-3 text-left text-base font-semibold text-tinta-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 disabled:opacity-60',
          terpilih ? 'border-2 border-daun-600 bg-daun-100' : 'border-[1.5px] border-garis-kolom bg-kartu'
        )}
      >
        <span aria-hidden="true" className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 bg-kartu', terpilih ? 'border-daun-600' : 'border-garis-kolom')}>
          {terpilih ? <span className="h-3 w-3 rounded-full bg-daun-600" /> : null}
        </span>
        <span className="min-w-0 flex-1">{judul}</span>
        {lencana ? <Lencana1>Bawaan</Lencana1> : null}
      </button>
    );
  };
  const simpan = () => {
    // Memilih pencatat sesi = kembali ke bawaan (null).
    onPilih(pilih !== null && pilih === bawaanId ? null : pilih);
  };
  return (
    <SheetBawah1 buka={buka} onTutup={onTutup} judul="Dihitung oleh" judulTersembunyi rapat>
      <h2 aria-hidden="true" className="text-lg font-bold leading-[22px] text-tinta-900">
        Dihitung oleh
      </h2>
      <p className="text-sm text-tinta-500">Orang yang menghitung uang atau barang sesi {tanggal ?? 'ini'}. Bawaan: pencatat sesi.</p>
      {memuat ? <p className="py-6 text-center text-sm text-tinta-500">Memuat daftar Petugas dan Pengurus…</p> : null}
      {gagal ? (
        <div className="flex flex-col gap-2">
          <p role="alert" className="text-center text-sm text-bahaya-600">
            Daftar belum bisa dimuat.
          </p>
          <Tombol1 varian="garis" onClick={onUlang}>
            Coba lagi
          </Tombol1>
        </div>
      ) : null}
      {!memuat && !gagal ? (
        <div role="radiogroup" aria-label="Dihitung oleh" className="flex flex-col gap-2">
          {opsiBawaan && !bawaanId ? radio(null, 'Bawaan: pencatat sesi', true) : null}
          {kandidat.map((k) => radio(k.membershipId, `${k.nama} · ${KOMUNITAS_ROLE_LABEL[k.peran] ?? k.peran}`, k.membershipId === bawaanId))}
        </div>
      ) : null}
      <div className="flex gap-2">
        <Tombol1 varian="garis" className="flex-1 px-4" onClick={onTutup}>
          Batal
        </Tombol1>
        <Tombol1 className="h-12 flex-1 px-4" disabled={sibuk || memuat || gagal} onClick={simpan}>
          {sibuk ? 'Menyimpan…' : 'Simpan'}
        </Tombol1>
      </div>
    </SheetBawah1>
  );
}
