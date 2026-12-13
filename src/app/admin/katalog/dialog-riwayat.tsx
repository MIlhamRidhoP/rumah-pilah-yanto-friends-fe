'use client';

import { DialogInformasi } from '@/components/admin-1';
import { formatDate } from '@/lib/format';
import type { WasteCatalogItemSummary } from '@green-community/types';
import { hargaPerSatuan, labelKategori, labelMasa, labelSatuan, labelSelisih, pesanGalat, rupiah, susunMasaHarga, useRiwayatHarga, useTimelineHarga } from './data';

const kartu = 'flex flex-col gap-0.5 rounded-r1-12 border border-krem-200 p-3';

/**
 * Dialog Riwayat harga (frame 173823): GET /waste-catalog/:id/price-timeline (masa berlaku) dan :id/price-history (catatan perubahan,
 * baris menyimpan harga lama dan waktu diganti).
 */
export function DialogRiwayatHarga({ item, namaKatalog, onTutup }: { item: WasteCatalogItemSummary | null; namaKatalog: string | null; onTutup: () => void }) {
  const timeline = useTimelineHarga(item?.id ?? null);
  const riwayat = useRiwayatHarga(item?.id ?? null);
  if (!item) return null;

  const masa = susunMasaHarga(timeline.data?.items ?? []);
  const sekarang = masa[0];
  // Baris riwayat terbaru dulu: harga barunya adalah harga baris yang lebih baru, atau harga sekarang untuk baris pertama.
  const baris = riwayat.data?.items ?? [];
  const catatan = baris.map((b, i) => {
    const baru = i === 0 ? item.currentPrice : baris[i - 1].price;
    const teks =
      b.price == null
        ? baru == null
          ? 'Harga belum ditetapkan'
          : `Harga ditetapkan ${rupiah(Number(baru))}`
        : `${rupiah(Number(b.price))} diganti ${baru == null ? 'tanpa harga' : rupiah(Number(baru))}`;
    return { id: b.id, tanggal: formatDate(b.effectiveDate), teks };
  });
  const galat = timeline.isError ? pesanGalat(timeline.error, 'Riwayat harga gagal dimuat.') : riwayat.isError ? pesanGalat(riwayat.error, 'Catatan perubahan gagal dimuat.') : null;
  const memuat = timeline.isPending || riwayat.isPending;

  return (
    <DialogInformasi buka onBukaBerubah={(b) => !b && onTutup()} judul="Riwayat harga" objek={`${item.name} · ${item.sku} · per ${labelSatuan(item.uom)}`}>
      <div className="flex flex-col gap-1 rounded-r1-12 bg-krem-50 p-3">
        <p className="text-sm font-bold text-hutan-900">Harga sekarang</p>
        <p className="text-sm text-tinta-900">
          {hargaPerSatuan(item.currentPrice, item.uom)}
          {sekarang ? ` · berlaku sejak ${formatDate(sekarang.mulai)}` : ''}
        </p>
      </div>
      {galat ? (
        <p role="alert" className="rounded-r1-12 bg-bahaya-100 p-3 text-sm font-semibold text-bahaya-600">
          {galat}
        </p>
      ) : memuat ? (
        <p role="status" className="text-sm text-tinta-700">
          Memuat riwayat harga…
        </p>
      ) : (
        <>
          <section aria-label="Harga menurut masa berlaku" className="flex flex-col gap-2">
            <h3 className="text-sm font-bold text-hutan-900">Harga menurut masa berlaku</h3>
            {masa.length === 0 ? (
              <p className="text-sm text-tinta-700">Belum ada harga yang tercatat untuk item ini.</p>
            ) : (
              <ul className="flex max-h-56 flex-col gap-2 overflow-y-auto">
                {masa.map((m) => (
                  <li key={m.mulai} className={kartu}>
                    <p className="text-sm font-semibold text-tinta-900">
                      {rupiah(m.harga)}/{labelSatuan(item.uom)}
                    </p>
                    <p className="text-xs text-tinta-700">
                      {labelMasa(m)} · {labelSelisih(m.selisih)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section aria-label="Catatan perubahan, terbaru dulu" className="flex flex-col gap-2">
            <h3 className="text-sm font-bold text-hutan-900">Catatan perubahan, terbaru dulu</h3>
            {catatan.length === 0 ? (
              <p className="text-sm text-tinta-700">Harga belum pernah diubah sejak ditetapkan.</p>
            ) : (
              <ul className="flex max-h-56 flex-col gap-2 overflow-y-auto">
                {catatan.map((c) => (
                  <li key={c.id} className={kartu}>
                    <p className="text-sm font-semibold text-tinta-900">{c.tanggal}</p>
                    <p className="text-xs text-tinta-700">{c.teks}</p>
                  </li>
                ))}
              </ul>
            )}
            {riwayat.data && riwayat.data.total > baris.length ? (
              <p className="text-xs text-tinta-700">Menampilkan {baris.length} perubahan terbaru dari {riwayat.data.total}.</p>
            ) : null}
          </section>
        </>
      )}
      <p className="text-xs text-tinta-700">
        {namaKatalog
          ? `Riwayat ini untuk harga di ${namaKatalog}. Harga acuan platform punya riwayat sendiri.`
          : 'Riwayat ini untuk harga acuan platform. Harga di komunitas punya riwayat sendiri.'}
        {` Kategori ${labelKategori(item.category)}.`}
      </p>
    </DialogInformasi>
  );
}
