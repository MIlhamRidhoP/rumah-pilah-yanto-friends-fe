'use client';

import { useId, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { invalidateNavCount } from '@/lib/query-keys';
import { AreaIsian, DialogFormulir, Isian, KolomIsian, PilihanIsian, Tombol, tampilkanToastBerhasil } from '@/components/admin-1';
import { CatalogItemStatus, type WasteCatalogItemSummary } from '@green-community/types';
import { hargaPerSatuan, hargaTidakValid, KATEGORI, labelKategori, labelSatuan, LABEL_STATUS, pesanGalat, SATUAN, type StatusItem } from './data';

export function muatUlangKatalog(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: ['waste-catalog-admin'] });
  void queryClient.invalidateQueries({ queryKey: ['waste-catalog-admin-all'] });
  void queryClient.invalidateQueries({ queryKey: ['waste-catalog-timeline'] });
  void queryClient.invalidateQueries({ queryKey: ['waste-catalog-price-history'] });
  void invalidateNavCount(queryClient, 'katalog');
}

/**
 * Dialog Tambah item (frame 172676): POST /waste-catalog. `komunitasId` kosong = katalog acuan (BE: hanya Super Admin).
 * Tanpa harga, BE menetapkan status Menunggu harga; dengan harga, langsung Aktif. SKU ganda ditolak BE (409).
 */
export function DialogTambahItem({ buka, onBukaBerubah, komunitasId, objek }: { buka: boolean; onBukaBerubah: (b: boolean) => void; komunitasId?: string; objek: string }) {
  if (!buka) return null;
  return <IsiTambah onBukaBerubah={onBukaBerubah} komunitasId={komunitasId} objek={objek} />;
}

function IsiTambah({ onBukaBerubah, komunitasId, objek }: { onBukaBerubah: (b: boolean) => void; komunitasId?: string; objek: string }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const id = useId();
  const [f, setF] = useState({ sku: '', name: '', category: '', uom: '', exampleHints: '', currentPrice: '' });
  const [galat, setGalat] = useState<string | undefined>();
  const [alasan, setAlasan] = useState('');
  const ubah = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  // Halaman ini khusus Admin: menambah item ke katalog KOMUNITAS wajib beralasan 5..300 (BE A3); katalog acuan (Super Admin) tanpa alasan.
  const perluAlasan = Boolean(komunitasId);
  const alasanValid = !perluAlasan || (alasan.trim().length >= 5 && alasan.trim().length <= 300);
  const lengkap = f.sku.trim() && f.name.trim() && f.category && f.uom && (f.currentPrice === '' || !hargaTidakValid(f.currentPrice)) && alasanValid;

  const simpan = useMutation({
    mutationFn: () =>
      api('/waste-catalog', {
        method: 'POST',
        body: {
          komunitasId,
          sku: f.sku.trim(),
          name: f.name.trim(),
          category: f.category,
          uom: f.uom,
          exampleHints: f.exampleHints.trim() || undefined,
          currentPrice: f.currentPrice === '' ? undefined : Number(f.currentPrice),
          ...(perluAlasan ? { reason: alasan.trim() } : {})
        }
      }),
    onSuccess: () => {
      muatUlangKatalog(queryClient);
      tampilkanToastBerhasil('Item katalog ditambahkan', `${f.name.trim()} · ${f.sku.trim()}`);
      onBukaBerubah(false);
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal menambahkan item.'))
  });

  const katalog = komunitasId ? 'di katalog komunitas ini' : 'di katalog acuan';
  return (
    <DialogFormulir
      buka
      onBukaBerubah={(b) => !simpan.isPending && onBukaBerubah(b)}
      judul="Tambah item"
      objek={objek}
      labelSimpan="Simpan item"
      onSimpan={() => {
        setGalat(undefined);
        simpan.mutate();
      }}
      simpanNonaktif={!lengkap}
      sedangMemproses={simpan.isPending}
      galat={galat}
    >
      <Isian id={`${id}-sku`} label="Kode (SKU) (wajib)" bantuan={`Harus unik ${katalog}. Tidak dapat diubah setelah disimpan.`}>
        <KolomIsian id={`${id}-sku`} value={f.sku} maxLength={40} onChange={ubah('sku')} required />
      </Isian>
      <Isian id={`${id}-nama`} label="Nama item (wajib)">
        <KolomIsian id={`${id}-nama`} value={f.name} maxLength={120} onChange={ubah('name')} required />
      </Isian>
      <Isian id={`${id}-kategori`} label="Kategori (wajib)">
        <PilihanIsian id={`${id}-kategori`} value={f.category} onChange={ubah('category')} required>
          <option value="" disabled>
            Pilih kategori
          </option>
          {KATEGORI.map((k) => (
            <option key={k} value={k}>
              {labelKategori(k)}
            </option>
          ))}
        </PilihanIsian>
      </Isian>
      <Isian id={`${id}-satuan`} label="Satuan (wajib)">
        <PilihanIsian id={`${id}-satuan`} value={f.uom} onChange={ubah('uom')} required>
          <option value="" disabled>
            Pilih satuan: kg atau pcs
          </option>
          {SATUAN.map((u) => (
            <option key={u} value={u}>
              {labelSatuan(u)}
            </option>
          ))}
        </PilihanIsian>
      </Isian>
      <Isian id={`${id}-contoh`} label="Contoh barang (opsional)">
        <AreaIsian id={`${id}-contoh`} value={f.exampleHints} onChange={ubah('exampleHints')} className="min-h-16" />
      </Isian>
      <Isian
        id={`${id}-harga`}
        label={komunitasId ? 'Harga awal (opsional)' : 'Harga acuan (opsional)'}
        bantuan={
          f.currentPrice !== '' && hargaTidakValid(f.currentPrice)
            ? 'Harga harus bilangan bulat rupiah, lebih dari Rp 0.'
            : 'Tanpa harga, item berstatus Menunggu harga. Dengan harga, item langsung Aktif.'
        }
      >
        <KolomIsian id={`${id}-harga`} type="number" inputMode="numeric" min={1} step={1} value={f.currentPrice} onChange={ubah('currentPrice')} />
      </Isian>
      {perluAlasan ? (
        <Isian
          id={`${id}-alasan`}
          label="Alasan (wajib, 5–300 karakter)"
          bantuan={alasan.length > 0 && alasan.trim().length < 5 ? 'Minimal 5 karakter.' : 'Pengurus komunitas akan diberi tahu. Tercatat di jejak audit.'}
        >
          <AreaIsian id={`${id}-alasan`} value={alasan} maxLength={300} placeholder="Tulis alasan menambah item" onChange={(e) => setAlasan(e.target.value)} />
        </Isian>
      ) : null}
    </DialogFormulir>
  );
}

/**
 * Dialog Ubah item (frame 173249): PATCH /waste-catalog/:id (name, category, uom, exampleHints, status). Harga diubah lewat panel harga
 * (PATCH :id/price) agar harga lama masuk riwayat. Hanya kolom yang berubah yang dikirim.
 */
export function DialogUbahItem({
  item,
  perluAlasan,
  onTutup,
  onArsipkan
}: {
  item: WasteCatalogItemSummary | null;
  /** Admin pada katalog komunitas: alasan 5..300 wajib (BE A3). */
  perluAlasan: boolean;
  onTutup: () => void;
  onArsipkan: (item: WasteCatalogItemSummary) => void;
}) {
  if (!item) return null;
  return <IsiUbah key={item.id} item={item} perluAlasan={perluAlasan} onTutup={onTutup} onArsipkan={onArsipkan} />;
}

function IsiUbah({
  item,
  perluAlasan,
  onTutup,
  onArsipkan
}: {
  item: WasteCatalogItemSummary;
  perluAlasan: boolean;
  onTutup: () => void;
  onArsipkan: (item: WasteCatalogItemSummary) => void;
}) {
  const api = useApi();
  const queryClient = useQueryClient();
  const id = useId();
  const [f, setF] = useState({
    name: item.name,
    category: item.category as string,
    uom: item.uom as string,
    exampleHints: item.exampleHints ?? '',
    status: item.status as StatusItem
  });
  const [galat, setGalat] = useState<string | undefined>();
  const [alasan, setAlasan] = useState('');
  const ubah = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  const alasanValid = !perluAlasan || (alasan.trim().length >= 5 && alasan.trim().length <= 300);

  const nama = f.name.trim();
  const badan: Record<string, string> = {};
  if (nama !== item.name) badan.name = nama;
  if (f.category !== item.category) badan.category = f.category;
  if (f.uom !== item.uom) badan.uom = f.uom;
  if (f.exampleHints.trim() !== (item.exampleHints ?? '').trim()) badan.exampleHints = f.exampleHints.trim();
  if (f.status !== item.status) badan.status = f.status;
  const berubah = Object.keys(badan).length > 0;

  const simpan = useMutation({
    mutationFn: () => api(`/waste-catalog/${item.id}`, { method: 'PATCH', body: perluAlasan ? { ...badan, reason: alasan.trim() } : badan }),
    onSuccess: () => {
      muatUlangKatalog(queryClient);
      tampilkanToastBerhasil('Perubahan item disimpan', `${nama} · ${item.sku}`);
      onTutup();
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal menyimpan perubahan item.'))
  });

  // Status yang bisa dipilih: Aktif (hanya bila sudah ada harga) dan Menunggu harga; status Diarsipkan tampil bila itu status saat ini.
  const { ACTIVE, PENDING, ARCHIVED } = CatalogItemStatus;
  const opsiStatus: StatusItem[] = item.status === ARCHIVED ? [ARCHIVED, ACTIVE, PENDING] : [ACTIVE, PENDING];

  return (
    <DialogFormulir
      buka
      onBukaBerubah={(b) => !simpan.isPending && !b && onTutup()}
      judul="Ubah item"
      objek={`${item.name} · ${item.sku}`}
      labelSimpan="Simpan perubahan"
      onSimpan={() => {
        setGalat(undefined);
        simpan.mutate();
      }}
      simpanNonaktif={!berubah || !nama || !alasanValid}
      sedangMemproses={simpan.isPending}
      galat={galat}
    >
      <div className="flex flex-col gap-0.5">
        <p className="text-xs text-tinta-700">Kode (SKU), tidak dapat diubah</p>
        <p className="text-sm font-semibold text-tinta-900">{item.sku}</p>
      </div>
      <Isian id={`${id}-nama`} label="Nama item (wajib)" bantuan="Maksimal 120 karakter.">
        <KolomIsian id={`${id}-nama`} value={f.name} maxLength={120} onChange={ubah('name')} required />
      </Isian>
      <Isian id={`${id}-kategori`} label="Kategori (wajib)">
        <PilihanIsian id={`${id}-kategori`} value={f.category} onChange={ubah('category')}>
          {(KATEGORI as readonly string[]).includes(item.category) ? null : <option value={item.category}>{labelKategori(item.category)}</option>}
          {KATEGORI.map((k) => (
            <option key={k} value={k}>
              {labelKategori(k)}
            </option>
          ))}
        </PilihanIsian>
      </Isian>
      <Isian id={`${id}-satuan`} label="Satuan (wajib)">
        <PilihanIsian id={`${id}-satuan`} value={f.uom} onChange={ubah('uom')}>
          {SATUAN.map((u) => (
            <option key={u} value={u}>
              {labelSatuan(u)}
            </option>
          ))}
        </PilihanIsian>
      </Isian>
      <Isian id={`${id}-contoh`} label="Contoh barang (opsional)">
        <AreaIsian id={`${id}-contoh`} value={f.exampleHints} onChange={ubah('exampleHints')} className="min-h-16" />
      </Isian>
      <Isian id={`${id}-status`} label="Status (wajib)" bantuan="Pilihan: Aktif atau Menunggu harga. Item Aktif wajib sudah punya harga.">
        <PilihanIsian id={`${id}-status`} value={f.status} onChange={ubah('status')}>
          {opsiStatus.map((s) => (
            <option key={s} value={s} disabled={s === 'ACTIVE' && item.currentPrice == null}>
              {LABEL_STATUS[s]}
            </option>
          ))}
        </PilihanIsian>
      </Isian>
      <div className="flex flex-col gap-1 rounded-r1-12 bg-krem-50 p-3">
        <p className="text-sm font-bold text-hutan-900">Harga diubah terpisah</p>
        <p className="text-sm text-tinta-900">
          Harga sekarang {hargaPerSatuan(item.currentPrice, item.uom)}. Ubah harga lewat bagian Harga baru di halaman katalog agar harga lama masuk riwayat.
        </p>
      </div>
      {perluAlasan ? (
        <Isian
          id={`${id}-alasan`}
          label="Alasan (wajib, 5–300 karakter)"
          bantuan={alasan.length > 0 && alasan.trim().length < 5 ? 'Minimal 5 karakter.' : 'Pengurus komunitas akan diberi tahu. Tercatat di jejak audit.'}
        >
          <AreaIsian id={`${id}-alasan`} value={alasan} maxLength={300} placeholder="Tulis alasan perubahan" onChange={(e) => setAlasan(e.target.value)} />
        </Isian>
      ) : null}
      {item.status !== 'ARCHIVED' ? (
        <div>
          <Tombol varian="bahayaGaris" onClick={() => onArsipkan(item)}>
            Arsipkan item
          </Tombol>
        </div>
      ) : null}
    </DialogFormulir>
  );
}
