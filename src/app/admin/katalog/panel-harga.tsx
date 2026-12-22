'use client';

import { useId, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { DialogAlasanAdmin, KolomIsian, Lencana, Tombol, tampilkanToastBerhasil } from '@/components/admin-1';
import { formatDate } from '@/lib/format';
import { awalBulanDepan, hargaPerSatuan, hargaTidakValid, labelKategori, labelMasa, labelSatuan, pesanGalat, rupiah, susunMasaHarga, useTimelineHarga, type ItemKatalog } from './data';
import { muatUlangKatalog } from './dialog-item';

export interface PanelHargaProps {
  item: ItemKatalog;
  /** Admin pada katalog komunitas: alasan 5..300 wajib untuk simpan harga, batal jadwal, dan aktifkan kembali (BE A3). */
  perluAlasan: boolean;
  onBandingkan: (item: ItemKatalog) => void;
  /** Boleh mengubah item ini (BE menegakkan: acuan hanya Super Admin, komunitas dipagari wilayah). */
  bisaUbah: boolean;
  /** Alasan baca-saja, ditampilkan bila `bisaUbah` salah. */
  alasanBacaSaja?: string;
  onUbahData: (item: ItemKatalog) => void;
  onArsipkan: (item: ItemKatalog) => void;
  onHapus: (item: ItemKatalog) => void;
  onAktifkan: (item: ItemKatalog) => void;
  aktifkanSedang: boolean;
  onRiwayat: (item: ItemKatalog) => void;
}

/** Panel harga item (node di frame 160843): lebar 296, kartu radius 20, padding 16, gap 12. */
export function PanelHarga(props: PanelHargaProps) {
  // key menyetel ulang isian harga saat item berganti.
  return <IsiPanel key={props.item.id} {...props} />;
}

function IsiPanel({ item, perluAlasan, onBandingkan, bisaUbah, alasanBacaSaja, onUbahData, onArsipkan, onHapus, onAktifkan, aktifkanSedang, onRiwayat }: PanelHargaProps) {
  const api = useApi();
  const queryClient = useQueryClient();
  const id = useId();
  const [harga, setHarga] = useState(item.currentPrice == null ? '' : String(item.currentPrice));
  const [galat, setGalat] = useState<string | undefined>();
  // "Berlaku mulai": bulan ini = berlaku segera; bulan depan = awal bulan depan WIB (terjadwal, lencana Terjadwal).
  const [mulai, setMulai] = useState<'ini' | 'depan'>('ini');
  const [dialogAlasan, setDialogAlasan] = useState<'harga' | 'jadwal' | null>(null);
  const tanggalDepan = awalBulanDepan();
  const timeline = useTimelineHarga(item.id);
  const masa = susunMasaHarga(timeline.data?.items ?? []).slice(0, 3);
  const tertinggi = Math.max(1, ...masa.map((m) => m.harga));

  const simpan = useMutation({
    mutationFn: (alasan?: string) =>
      api(`/waste-catalog/${item.id}/price`, {
        method: 'PATCH',
        body: { price: Number(harga), ...(mulai === 'depan' ? { effectiveFrom: tanggalDepan } : {}), ...(alasan ? { reason: alasan } : {}) }
      }),
    onSuccess: () => {
      muatUlangKatalog(queryClient);
      setDialogAlasan(null);
      tampilkanToastBerhasil(
        mulai === 'depan' ? 'Harga dijadwalkan' : 'Harga diperbarui',
        `${item.name} · ${rupiah(Number(harga))}/${labelSatuan(item.uom)}${mulai === 'depan' ? ` mulai ${formatDate(`${tanggalDepan}T00:00:00+07:00`)}` : ''}`
      );
      setMulai('ini');
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal memperbarui harga.'))
  });

  // DELETE /waste-catalog/:id/price-schedule (body { reason } untuk Admin pada katalog komunitas).
  const batalJadwal = useMutation({
    mutationFn: (alasan?: string) => api(`/waste-catalog/${item.id}/price-schedule`, { method: 'DELETE', body: alasan ? { reason: alasan } : undefined }),
    onSuccess: () => {
      muatUlangKatalog(queryClient);
      setDialogAlasan(null);
      tampilkanToastBerhasil('Jadwal harga dibatalkan', `${item.name} · ${item.sku}`);
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal membatalkan jadwal harga.'))
  });

  const tidakValid = hargaTidakValid(harga);
  const sama = !tidakValid && item.currentPrice != null && Number(harga) === Number(item.currentPrice);
  const arsip = item.status === 'ARCHIVED';

  return (
    <section aria-label={`Panel harga ${item.name}`} className="flex w-[296px] max-w-full flex-col gap-3 rounded-r1-20 bg-kartu p-4">
      <h2 className="text-lg font-bold leading-[22px] text-hutan-900">{item.name}</h2>
      <p className="text-xs text-tinta-700">
        {item.sku} · {labelKategori(item.category)} · per {labelSatuan(item.uom)}
      </p>
      <p className="text-[28px] font-bold leading-[34px] text-hutan-900">{hargaPerSatuan(item.currentPrice, item.uom)}</p>
      {item.scheduledPrice ? (
        <div className="flex flex-col gap-1 rounded-r1-12 bg-kuning-100 p-3">
          <div className="flex items-center gap-2">
            <Lencana varian="peringatan">Terjadwal</Lencana>
            <p className="text-sm font-semibold text-tinta-900">{rupiah(Number(item.scheduledPrice.price))}</p>
          </div>
          <p className="text-xs text-tinta-900">Berlaku mulai {formatDate(item.scheduledPrice.effectiveFrom)}. Harga sekarang tetap dipakai sampai tanggal itu.</p>
          {bisaUbah ? (
            <Tombol
              varian="bahayaGaris"
              disabled={batalJadwal.isPending}
              onClick={() => {
                setGalat(undefined);
                if (perluAlasan) setDialogAlasan('jadwal');
                else batalJadwal.mutate(undefined);
              }}
            >
              {batalJadwal.isPending ? 'Membatalkan…' : 'Batalkan jadwal'}
            </Tombol>
          ) : null}
        </div>
      ) : null}
      <div className="h-px bg-krem-200" aria-hidden="true" />
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-hutan-900">Riwayat harga</h3>
        <button
          type="button"
          onClick={() => onRiwayat(item)}
          className="flex h-11 items-center rounded-r1-12 px-2 text-xs font-semibold text-hutan-700 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
        >
          Lihat semua
        </button>
      </div>
      {timeline.isPending ? (
        <p role="status" className="text-xs text-tinta-700">
          Memuat riwayat harga…
        </p>
      ) : timeline.isError ? (
        <p role="alert" className="text-xs font-semibold text-bahaya-600">
          {pesanGalat(timeline.error, 'Riwayat harga gagal dimuat.')}
        </p>
      ) : masa.length === 0 ? (
        <p className="text-xs text-tinta-700">Belum ada harga yang tercatat.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {masa.map((m) => (
            <li key={m.mulai} className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-tinta-700">{labelMasa(m)}</span>
                <span className="font-semibold text-tinta-900">{rupiah(m.harga)}</span>
              </div>
              <div className="h-2 rounded-[4px] bg-hutan-700" style={{ width: `${Math.max(8, Math.round((m.harga / tertinggi) * 100))}%` }} aria-hidden="true" />
            </li>
          ))}
        </ul>
      )}
      <div className="h-px bg-krem-200" aria-hidden="true" />
      {bisaUbah ? (
        <>
          {!arsip ? (
            <>
              <label htmlFor={`${id}-harga`} className="text-xs font-semibold text-tinta-700">
                Harga baru (rupiah bulat)
              </label>
              <KolomIsian
                id={`${id}-harga`}
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                value={harga}
                onChange={(e) => {
                  setHarga(e.target.value);
                  setGalat(undefined);
                }}
                aria-describedby={`${id}-bantu`}
                aria-invalid={harga !== '' && tidakValid}
              />
              <fieldset className="flex flex-col gap-1">
                <legend className="text-xs font-semibold text-tinta-700">Berlaku mulai</legend>
                <div role="radiogroup" aria-label="Berlaku mulai" className="flex gap-1 rounded-[14px] bg-krem-50 p-1">
                  {([
                    ['ini', 'Bulan ini'],
                    ['depan', 'Bulan depan']
                  ] as const).map(([nilai, label]) => (
                    <button
                      key={nilai}
                      type="button"
                      role="radio"
                      aria-checked={mulai === nilai}
                      onClick={() => setMulai(nilai)}
                      className={`flex h-11 flex-1 items-center justify-center rounded-[10px] text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 ${mulai === nilai ? 'bg-hutan-900 font-semibold text-white' : 'text-tinta-700 hover:bg-krem-200'}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </fieldset>
              <p id={`${id}-bantu`} className="text-xs text-tinta-700">
                {harga !== '' && tidakValid
                  ? 'Harga harus bilangan bulat rupiah, lebih dari Rp 0.'
                  : mulai === 'depan'
                    ? `Berlaku mulai ${formatDate(`${tanggalDepan}T00:00:00+07:00`)}. Harga sekarang tetap dipakai sampai tanggal itu.`
                    : 'Berlaku segera. Harga lama masuk riwayat.'}
              </p>
              {galat ? (
                <p role="alert" className="rounded-r1-12 bg-bahaya-100 p-3 text-sm font-semibold text-bahaya-600">
                  {galat}
                </p>
              ) : null}
              <Tombol
                disabled={tidakValid || (sama && mulai === 'ini') || simpan.isPending}
                onClick={() => {
                  setGalat(undefined);
                  if (perluAlasan) setDialogAlasan('harga');
                  else simpan.mutate(undefined);
                }}
              >
                {simpan.isPending ? 'Menyimpan…' : mulai === 'depan' ? 'Jadwalkan harga' : 'Simpan harga'}
              </Tombol>
            </>
          ) : null}
          <Tombol varian="sekunder" onClick={() => onUbahData(item)}>
            Ubah data item
          </Tombol>
          {arsip ? (
            <Tombol varian="sekunder" disabled={aktifkanSedang} onClick={() => onAktifkan(item)}>
              {aktifkanSedang ? 'Mengaktifkan…' : 'Aktifkan kembali'}
            </Tombol>
          ) : (
            <Tombol varian="sekunder" onClick={() => onArsipkan(item)}>
              Arsipkan item
            </Tombol>
          )}
          <p className="text-xs text-tinta-700">Item yang sudah dipakai setoran tidak dapat dihapus.</p>
          <Tombol varian="bahayaGaris" onClick={() => onHapus(item)}>
            Hapus item
          </Tombol>
        </>
      ) : (
        <p className="rounded-r1-12 bg-krem-50 p-3 text-sm text-tinta-900">{alasanBacaSaja ?? 'Item ini hanya bisa dilihat.'}</p>
      )}
      <Tombol varian="sekunder" onClick={() => onBandingkan(item)}>
        Bandingkan harga
      </Tombol>
      <DialogAlasanAdmin
        buka={dialogAlasan !== null}
        onBukaBerubah={(b) => !b && setDialogAlasan(null)}
        judul={dialogAlasan === 'jadwal' ? 'Batalkan jadwal harga?' : mulai === 'depan' ? 'Jadwalkan harga baru?' : 'Ubah harga item?'}
        objek={`${item.name} · ${item.sku}`}
        ringkasan={[
          { label: 'Harga sekarang', nilai: hargaPerSatuan(item.currentPrice, item.uom) },
          ...(dialogAlasan === 'jadwal'
            ? [{ label: 'Jadwal dibatalkan', nilai: item.scheduledPrice ? `${rupiah(Number(item.scheduledPrice.price))} mulai ${formatDate(item.scheduledPrice.effectiveFrom)}` : '—' }]
            : [{ label: mulai === 'depan' ? 'Harga terjadwal' : 'Harga baru', nilai: `${rupiah(Number(harga))}/${labelSatuan(item.uom)}${mulai === 'depan' ? `, mulai ${formatDate(`${tanggalDepan}T00:00:00+07:00`)}` : ''}` }])
        ].map(({ label, nilai }) => ({ label, nilai }))}
        labelAksi={dialogAlasan === 'jadwal' ? 'Batalkan jadwal' : mulai === 'depan' ? 'Jadwalkan harga' : 'Simpan harga'}
        onKonfirmasi={(alasan) => (dialogAlasan === 'jadwal' ? batalJadwal.mutate(alasan) : simpan.mutate(alasan))}
        sedangMemproses={simpan.isPending || batalJadwal.isPending}
        galat={galat}
      />
    </section>
  );
}
