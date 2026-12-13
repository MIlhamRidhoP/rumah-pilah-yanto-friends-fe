'use client';

import { useQuery } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { DialogInformasi, KotakDampak, Lencana } from '@/components/admin-1';
import { formatDate } from '@/lib/format';
import { hargaPerSatuan, labelKategori, LABEL_STATUS, pesanGalat, rupiah, VARIAN_STATUS, type BarisBandingHarga, type ItemKatalog } from './data';

/**
 * Bandingkan harga (frame 276586): GET /waste-catalog/:id/compare. Harga item yang sama (SKU atau nama) di komunitas dalam wilayah Admin,
 * beserta tanggal berlaku dan selisih dari harga acuan platform. Hanya baca.
 */
export function DialogBandingkanHarga({ item, onTutup }: { item: ItemKatalog | null; onTutup: () => void }) {
  if (!item) return null;
  return <IsiBandingkan key={item.id} item={item} onTutup={onTutup} />;
}

const selisihTeks = (n: number | null) => (n === null ? '–' : n === 0 ? 'Sama dengan acuan' : `${n > 0 ? '+' : '−'}${rupiah(Math.abs(n))}`);

function IsiBandingkan({ item, onTutup }: { item: ItemKatalog; onTutup: () => void }) {
  const api = useApi();
  const q = useQuery({ queryKey: ['waste-catalog-compare', item.id], queryFn: () => api<BarisBandingHarga[]>(`/waste-catalog/${item.id}/compare`) });
  const baris = q.data ?? [];
  const acuan = baris.find((b) => b.acuanPrice !== null)?.acuanPrice ?? null;
  return (
    <DialogInformasi buka onBukaBerubah={(b) => !b && onTutup()} judul="Bandingkan harga" objek={`${item.name} · ${item.sku} · ${labelKategori(item.category)}`}>
      <KotakDampak nada="daun" judul="Harga acuan platform">
        {acuan === null ? 'Item ini belum punya harga acuan.' : `${hargaPerSatuan(acuan, item.uom)}. Selisih dihitung dari harga acuan.`}
      </KotakDampak>
      {q.isPending ? (
        <p role="status" className="text-sm text-tinta-700">
          Memuat perbandingan harga…
        </p>
      ) : q.isError ? (
        <p role="alert" className="rounded-r1-12 bg-bahaya-100 p-3 text-sm font-semibold text-bahaya-600">
          {pesanGalat(q.error, 'Perbandingan harga gagal dimuat.')}
        </p>
      ) : baris.length === 0 ? (
        <p className="rounded-r1-12 bg-krem-50 p-3 text-sm text-tinta-900">Belum ada komunitas di wilayah Anda yang memakai item ini.</p>
      ) : (
        <ul aria-label="Harga per komunitas" className="flex max-h-[360px] flex-col gap-2 overflow-y-auto">
          {baris.map((b) => (
            <li key={b.itemId} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-r1-12 border border-krem-200 p-3">
              <div className="flex min-w-[140px] flex-1 flex-col">
                <p className="text-sm font-semibold text-tinta-900">{b.komunitasName}</p>
                <p className="text-xs text-tinta-700">Berlaku sejak {formatDate(b.effectiveFrom)}</p>
              </div>
              <p className="w-[110px] text-sm font-semibold text-tinta-900">{b.price === null ? 'Belum ada harga' : rupiah(b.price)}</p>
              <p className={b.selisihDariAcuan !== null && b.selisihDariAcuan < 0 ? 'w-[130px] text-xs font-semibold text-bahaya-600' : 'w-[130px] text-xs font-semibold text-tinta-900'}>{selisihTeks(b.selisihDariAcuan)}</p>
              <Lencana varian={VARIAN_STATUS[b.status]}>{LABEL_STATUS[b.status]}</Lencana>
            </li>
          ))}
        </ul>
      )}
    </DialogInformasi>
  );
}
