'use client';

import { useId, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import {
  ALASAN_ADMIN_MAKS,
  ALASAN_ADMIN_MIN,
  AreaIsian,
  DialogFormulir,
  DialogInformasi,
  Isian,
  KolomIsian,
  KotakDampak,
  PilihanIsian,
  RingkasanDialog,
  Tombol,
  tampilkanToastBerhasil
} from '@/components/admin-1';
import { RewardCategory, RewardFulfillmentMethod } from '@green-community/types';
import {
  KATEGORI,
  labelKategori,
  LABEL_METODE,
  METODE,
  muatUlangHadiah,
  perluAlasan,
  pesanGalat,
  poin,
  type HadiahAdmin
} from './data';
import { Segmen } from './segmen';

interface Isi {
  name: string;
  category: string;
  fulfillmentMethod: string;
  fulfillmentInfo: string;
  costPoints: string;
  stock: string;
  provider: string;
  imageUrl: string;
  expiresAt: string;
  isFeatured: boolean;
  isActive: boolean;
}

const KOSONG: Isi = {
  name: '',
  category: '',
  fulfillmentMethod: RewardFulfillmentMethod.AMBIL_DI_KOMUNITAS,
  fulfillmentInfo: '',
  costPoints: '',
  stock: '',
  provider: '',
  imageUrl: '',
  expiresAt: '',
  isFeatured: false,
  isActive: true
};

const tanggal = (v: string | null) => (v ? v.slice(0, 10) : '');

const bilanganBulat = (v: string, min: number) => v.trim() !== '' && Number.isInteger(Number(v)) && Number(v) >= min;

function formLengkap(f: Isi): boolean {
  return (
    Boolean(f.name.trim()) && Boolean(f.category) && bilanganBulat(f.costPoints, 1) && (f.stock.trim() === '' || bilanganBulat(f.stock, 0))
  );
}

/** Badan permintaan POST/PATCH /rewards (sama dengan halaman lama). */
function badan(f: Isi) {
  return {
    name: f.name.trim(),
    category: f.category,
    fulfillmentMethod: f.fulfillmentMethod,
    fulfillmentInfo: f.fulfillmentInfo.trim() || undefined,
    costPoints: Number(f.costPoints),
    stock: f.stock.trim() === '' ? null : Number(f.stock),
    provider: f.provider.trim() || undefined,
    imageUrl: f.imageUrl.trim() || undefined,
    expiresAt: f.expiresAt || null,
    isFeatured: f.isFeatured
  };
}

function KotakCentang({ id, label, nilai, onUbah }: { id: string; label: string; nilai: boolean; onUbah: (v: boolean) => void }) {
  return (
    <label
      htmlFor={id}
      className="flex h-11 flex-1 cursor-pointer items-center gap-3 rounded-r1-12 px-1 text-sm text-tinta-900 focus-within:ring-2 focus-within:ring-hutan-700"
    >
      <input
        id={id}
        type="checkbox"
        checked={nilai}
        onChange={(e) => onUbah(e.target.checked)}
        className="h-[18px] w-[18px] shrink-0 rounded-[4px] accent-hutan-900"
      />
      {label}
    </label>
  );
}

function IsianHadiah({ f, setF, id, edit }: { f: Isi; setF: (u: (s: Isi) => Isi) => void; id: string; edit: boolean }) {
  const ubah = (k: keyof Isi) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setF((s) => ({ ...s, [k]: e.target.value }));
  const biayaSalah = f.costPoints !== '' && !bilanganBulat(f.costPoints, 1);
  const stokSalah = f.stock.trim() !== '' && !bilanganBulat(f.stock, 0);
  return (
    <>
      <Isian id={`${id}-nama`} label="Nama hadiah (wajib)" bantuan="Maksimal 120 karakter.">
        <KolomIsian
          id={`${id}-nama`}
          value={f.name}
          maxLength={120}
          onChange={ubah('name')}
          required
          placeholder="Contoh: Paket sembako 5 kg"
        />
      </Isian>
      <div className="grid grid-cols-1 gap-4 min-[560px]:grid-cols-2">
        <Isian id={`${id}-kategori`} label="Kategori (wajib)">
          <PilihanIsian id={`${id}-kategori`} value={f.category} onChange={ubah('category')} required>
            <option value="" disabled>
              Pilih kategori
            </option>
            {KATEGORI.map((k: RewardCategory) => (
              <option key={k} value={k}>
                {labelKategori(k)}
              </option>
            ))}
          </PilihanIsian>
        </Isian>
        <Isian
          id={`${id}-biaya`}
          label="Biaya poin (wajib)"
          bantuan={biayaSalah ? 'Biaya poin harus bilangan bulat, minimal 1.' : 'Minimal 1.'}
        >
          <KolomIsian
            id={`${id}-biaya`}
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={f.costPoints}
            onChange={ubah('costPoints')}
            required
            placeholder="Contoh: 300"
          />
        </Isian>
      </div>
      <div className="flex flex-col gap-1">
        <span id={`${id}-metode`} className="text-xs font-semibold text-tinta-700">
          Cara penyerahan
        </span>
        <div aria-labelledby={`${id}-metode`}>
          <Segmen
            peran="radio"
            label="Cara penyerahan"
            opsi={METODE.map((m) => ({
              id: m,
              label:
                m === RewardFulfillmentMethod.AMBIL_DI_KOMUNITAS
                  ? 'Ambil di komunitas'
                  : m === RewardFulfillmentMethod.DIGITAL
                    ? 'Digital'
                    : 'Partner'
            }))}
            nilai={f.fulfillmentMethod}
            onUbah={(v) => setF((s) => ({ ...s, fulfillmentMethod: v }))}
          />
        </div>
        <p className="text-xs text-tinta-700">
          {LABEL_METODE[f.fulfillmentMethod]}.
          {f.fulfillmentMethod === RewardFulfillmentMethod.AMBIL_DI_KOMUNITAS ? ' Diserahkan Pengurus komunitas.' : ' Diproses Admin.'}
        </p>
      </div>
      <Isian id={`${id}-info`} label="Keterangan penyerahan (opsional)" bantuan="Maksimal 300 karakter.">
        <KolomIsian
          id={`${id}-info`}
          value={f.fulfillmentInfo}
          maxLength={300}
          onChange={ubah('fulfillmentInfo')}
          placeholder="Tempat dan cara mengambil"
        />
      </Isian>
      <div className="grid grid-cols-1 gap-4 min-[560px]:grid-cols-2">
        <Isian
          id={`${id}-stok`}
          label="Stok (opsional)"
          bantuan={stokSalah ? 'Stok harus bilangan bulat, 0 atau lebih.' : 'Kosongkan untuk tanpa batas.'}
        >
          <KolomIsian
            id={`${id}-stok`}
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            value={f.stock}
            onChange={ubah('stock')}
            placeholder="Tanpa batas"
          />
        </Isian>
        <Isian id={`${id}-berlaku`} label="Berlaku sampai (opsional)">
          <KolomIsian
            id={`${id}-berlaku`}
            type="date"
            min={new Date().toISOString().slice(0, 10)}
            value={f.expiresAt}
            onChange={ubah('expiresAt')}
          />
        </Isian>
      </div>
      <Isian id={`${id}-penyedia`} label="Penyedia (opsional)">
        <KolomIsian
          id={`${id}-penyedia`}
          value={f.provider}
          maxLength={120}
          onChange={ubah('provider')}
          placeholder="Nama toko atau mitra"
        />
      </Isian>
      <Isian id={`${id}-gambar`} label="Alamat gambar (opsional)">
        <KolomIsian
          id={`${id}-gambar`}
          type="url"
          inputMode="url"
          value={f.imageUrl}
          maxLength={500}
          onChange={ubah('imageUrl')}
          placeholder="https://"
        />
      </Isian>
      <div className="flex flex-wrap items-center gap-x-4">
        {edit ? (
          <KotakCentang id={`${id}-aktif`} label="Aktif" nilai={f.isActive} onUbah={(v) => setF((s) => ({ ...s, isActive: v }))} />
        ) : null}
        <KotakCentang id={`${id}-unggulan`} label="Unggulan" nilai={f.isFeatured} onUbah={(v) => setF((s) => ({ ...s, isFeatured: v }))} />
      </div>
    </>
  );
}

type LingkupBaru = 'GLOBAL' | 'KOMUNITAS';

export interface KomunitasPilihan {
  id: string;
  name: string;
}

/** Kotak alasan Admin (5..300) untuk ubah/hapus hadiah komunitas buatan Pengurus; dipakai di dalam formulir. */
function IsianAlasan({ id, nilai, onUbah, tujuan }: { id: string; nilai: string; onUbah: (v: string) => void; tujuan: string }) {
  return (
    <>
      <KotakDampak nada="kuning" judul="Mengubah hadiah komunitas">
        Hadiah ini dibuat Pengurus. Admin dapat {tujuan} dengan alasan wajib; Pengurus diberi tahu dan tercatat di jejak audit.
      </KotakDampak>
      <Isian
        id={id}
        label={`Alasan (wajib, ${ALASAN_ADMIN_MIN}–${ALASAN_ADMIN_MAKS} karakter)`}
        bantuan={`${nilai.length}/${ALASAN_ADMIN_MAKS} karakter. Pengurus diberi tahu. Tercatat di jejak audit.`}
      >
        <AreaIsian id={id} value={nilai} maxLength={ALASAN_ADMIN_MAKS} placeholder="Tulis alasan" onChange={(e) => onUbah(e.target.value)} />
      </Isian>
    </>
  );
}
const alasanCukup = (v: string) => v.trim().length >= ALASAN_ADMIN_MIN;

/**
 * Dialog Tambah hadiah (frame 174764): POST /rewards dengan lingkup. Global (tanpa komunitasId) hanya Super Admin; Komunitas memilih komunitas
 * sasaran (Admin Wilayah hanya komunitas wilayahnya, dipagari BE). Pembuat dicatat sebagai Admin oleh BE.
 */
export function DialogTambahHadiah({
  buka,
  onBukaBerubah,
  superAdmin,
  komunitas
}: {
  buka: boolean;
  onBukaBerubah: (b: boolean) => void;
  superAdmin: boolean;
  komunitas: KomunitasPilihan[];
}) {
  if (!buka) return null;
  return <IsiTambah onBukaBerubah={onBukaBerubah} superAdmin={superAdmin} komunitas={komunitas} />;
}

function IsiTambah({ onBukaBerubah, superAdmin, komunitas }: { onBukaBerubah: (b: boolean) => void; superAdmin: boolean; komunitas: KomunitasPilihan[] }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const id = useId();
  const [f, setF] = useState<Isi>(KOSONG);
  const [lingkup, setLingkup] = useState<LingkupBaru>(superAdmin ? 'GLOBAL' : 'KOMUNITAS');
  const [komunitasId, setKomunitasId] = useState('');
  const [galat, setGalat] = useState<string | undefined>();
  const simpan = useMutation({
    mutationFn: () => api('/rewards', { method: 'POST', body: { ...badan(f), ...(lingkup === 'KOMUNITAS' ? { komunitasId } : {}) } }),
    onSuccess: () => {
      muatUlangHadiah(queryClient);
      void queryClient.invalidateQueries({ queryKey: ['rewards-admin'] });
      tampilkanToastBerhasil('Hadiah ditambahkan', f.name.trim());
      onBukaBerubah(false);
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal menambahkan hadiah.'))
  });
  const lingkupLengkap = lingkup === 'GLOBAL' || Boolean(komunitasId);
  return (
    <DialogFormulir
      buka
      onBukaBerubah={(b) => !simpan.isPending && onBukaBerubah(b)}
      judul="Tambah hadiah"
      objek="Katalog hadiah"
      labelSimpan="Simpan hadiah"
      onSimpan={() => {
        setGalat(undefined);
        simpan.mutate();
      }}
      simpanNonaktif={!formLengkap(f) || !lingkupLengkap}
      sedangMemproses={simpan.isPending}
      galat={galat}
    >
      <div className="flex flex-col gap-1">
        <span id={`${id}-lingkup`} className="text-xs font-semibold text-tinta-700">
          Lingkup (wajib)
        </span>
        <Segmen
          peran="radio"
          label="Lingkup hadiah"
          opsi={[...(superAdmin ? [{ id: 'GLOBAL', label: 'Global' }] : []), { id: 'KOMUNITAS', label: 'Komunitas' }]}
          nilai={lingkup}
          onUbah={(v) => setLingkup(v as LingkupBaru)}
        />
        <p className="text-xs text-tinta-700">
          Hadiah Global tampil di semua komunitas (hanya Super Admin). Hadiah Komunitas hanya tampil di komunitas yang dipilih. Pembuat dicatat sebagai Admin.
        </p>
        {lingkup === 'KOMUNITAS' ? (
          <Isian id={`${id}-komunitas`} label="Komunitas sasaran (wajib untuk lingkup Komunitas)">
            <PilihanIsian id={`${id}-komunitas`} value={komunitasId} onChange={(e) => setKomunitasId(e.target.value)} required>
              <option value="" disabled>
                Pilih komunitas
              </option>
              {komunitas.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.name}
                </option>
              ))}
            </PilihanIsian>
          </Isian>
        ) : null}
      </div>
      <IsianHadiah f={f} setF={setF} id={id} edit={false} />
    </DialogFormulir>
  );
}

/**
 * Dialog Ubah hadiah (frame 177719): PATCH /rewards/:id dengan stockBefore; BE menjawab 409 bila stok berubah sejak formulir dibuka.
 * Hadiah komunitas buatan Pengurus: alasan Admin 5..300 wajib (A4-D1), dikirim sebagai `reason`.
 */
export function DialogUbahHadiah({ hadiah, onTutup }: { hadiah: HadiahAdmin | null; onTutup: () => void }) {
  if (!hadiah) return null;
  return <IsiUbah key={hadiah.id} hadiah={hadiah} onTutup={onTutup} />;
}

function IsiUbah({ hadiah, onTutup }: { hadiah: HadiahAdmin; onTutup: () => void }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const id = useId();
  const wajibAlasan = perluAlasan(hadiah);
  const [alasan, setAlasan] = useState('');
  const [f, setF] = useState<Isi>({
    name: hadiah.name,
    category: hadiah.category,
    fulfillmentMethod: hadiah.fulfillmentMethod ?? RewardFulfillmentMethod.AMBIL_DI_KOMUNITAS,
    fulfillmentInfo: hadiah.fulfillmentInfo ?? '',
    costPoints: String(hadiah.costPoints),
    stock: hadiah.stock === null ? '' : String(hadiah.stock),
    provider: hadiah.provider ?? '',
    imageUrl: hadiah.imageUrl ?? '',
    expiresAt: tanggal(hadiah.expiresAt),
    isFeatured: hadiah.isFeatured,
    isActive: hadiah.isActive
  });
  const [galat, setGalat] = useState<string | undefined>();
  const simpan = useMutation({
    mutationFn: () =>
      api(`/rewards/${hadiah.id}`, {
        method: 'PATCH',
        body: {
          ...badan(f),
          fulfillmentInfo: f.fulfillmentInfo.trim() || null,
          isActive: f.isActive,
          stockBefore: hadiah.stock,
          ...(wajibAlasan ? { reason: alasan.trim() } : {})
        }
      }),
    onSuccess: () => {
      muatUlangHadiah(queryClient);
      void queryClient.invalidateQueries({ queryKey: ['rewards-admin'] });
      tampilkanToastBerhasil('Hadiah diperbarui', f.name.trim());
      onTutup();
    },
    onError: (err) => {
      setGalat(pesanGalat(err, 'Gagal memperbarui hadiah.'));
      if (err instanceof ApiError && err.status === 409) void queryClient.invalidateQueries({ queryKey: ['rewards-admin'] });
    }
  });
  return (
    <DialogFormulir
      buka
      onBukaBerubah={(b) => !simpan.isPending && !b && onTutup()}
      judul="Ubah hadiah"
      objek={hadiah.scope === 'KOMUNITAS' ? `${hadiah.name} · ${hadiah.komunitasName ?? 'komunitas'}` : hadiah.name}
      labelSimpan="Simpan perubahan"
      onSimpan={() => {
        setGalat(undefined);
        simpan.mutate();
      }}
      simpanNonaktif={!formLengkap(f) || (wajibAlasan && !alasanCukup(alasan))}
      sedangMemproses={simpan.isPending}
      galat={galat}
    >
      <IsianHadiah f={f} setF={setF} id={id} edit />
      {wajibAlasan ? <IsianAlasan id={`${id}-alasan`} nilai={alasan} onUbah={setAlasan} tujuan="mengubah hadiah ini" /> : null}
    </DialogFormulir>
  );
}

/**
 * Dialog Hapus hadiah (frame 181118): DELETE /rewards/:id {reason}. Hadiah yang pernah ditukar (redemptionCount > 0) tidak bisa dihapus dan
 * hanya ditawari Nonaktifkan; BE tetap menolak bila ada penukaran. Hadiah komunitas buatan Pengurus: alasan Admin wajib.
 */
export function DialogHapusHadiah({ hadiah, onTutup }: { hadiah: HadiahAdmin | null; onTutup: () => void }) {
  if (!hadiah) return null;
  return <IsiHapus key={hadiah.id} hadiah={hadiah} onTutup={onTutup} />;
}

function IsiHapus({ hadiah, onTutup }: { hadiah: HadiahAdmin; onTutup: () => void }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const id = useId();
  const wajibAlasan = perluAlasan(hadiah);
  const [alasan, setAlasan] = useState('');
  const [galat, setGalat] = useState<string | undefined>();
  const selesai = (judul: string) => {
    muatUlangHadiah(queryClient);
    void queryClient.invalidateQueries({ queryKey: ['rewards-admin'] });
    tampilkanToastBerhasil(judul, hadiah.name);
    onTutup();
  };
  const hapus = useMutation({
    mutationFn: () => api(`/rewards/${hadiah.id}`, { method: 'DELETE', body: alasan.trim() ? { reason: alasan.trim() } : undefined }),
    onSuccess: () => selesai('Hadiah dihapus'),
    onError: (err) => setGalat(pesanGalat(err, 'Gagal menghapus hadiah.'))
  });
  const nonaktif = useMutation({
    mutationFn: () => api(`/rewards/${hadiah.id}`, { method: 'PATCH', body: { isActive: false, ...(alasan.trim() ? { reason: alasan.trim() } : {}) } }),
    onSuccess: () => selesai('Hadiah dinonaktifkan'),
    onError: (err) => setGalat(pesanGalat(err, 'Gagal menonaktifkan hadiah.'))
  });
  const sibuk = hapus.isPending || nonaktif.isPending;
  const pernahDitukar = hadiah.redemptionCount > 0;
  const kurangAlasan = wajibAlasan && !alasanCukup(alasan);
  return (
    <DialogInformasi
      buka
      onBukaBerubah={(b) => !sibuk && !b && onTutup()}
      judul="Hapus hadiah?"
      objek={hadiah.name}
      labelTutup="Batal"
      aksi={
        <>
          {hadiah.isActive ? (
            <Tombol
              varian="sekunder"
              disabled={sibuk || kurangAlasan}
              onClick={() => {
                setGalat(undefined);
                nonaktif.mutate();
              }}
            >
              {nonaktif.isPending ? 'Menonaktifkan…' : 'Nonaktifkan saja'}
            </Tombol>
          ) : null}
          <Tombol
            varian="bahaya"
            disabled={sibuk || pernahDitukar || kurangAlasan}
            onClick={() => {
              setGalat(undefined);
              hapus.mutate();
            }}
          >
            {hapus.isPending ? 'Menghapus…' : 'Hapus hadiah'}
          </Tombol>
        </>
      }
    >
      <RingkasanDialog
        baris={[
          { label: 'Kategori', nilai: labelKategori(hadiah.category) },
          { label: 'Biaya', nilai: poin(hadiah.costPoints) },
          { label: 'Cara penyerahan', nilai: LABEL_METODE[hadiah.fulfillmentMethod] ?? hadiah.fulfillmentMethod },
          { label: 'Penukaran', nilai: `${hadiah.redemptionCount} kali` }
        ]}
      />
      <KotakDampak nada="bahaya" judul={pernahDitukar ? 'Tidak bisa dihapus' : 'Penghapusan permanen'}>
        {pernahDitukar
          ? `Hadiah ini sudah pernah ditukar ${hadiah.redemptionCount} kali. Pakai Nonaktifkan saja agar riwayat penukaran tetap ada.`
          : 'Tindakan hapus tidak bisa dibatalkan. Hadiah yang sudah pernah ditukar tidak bisa dihapus; pakai Nonaktifkan saja agar riwayat tetap ada.'}
      </KotakDampak>
      {wajibAlasan ? <IsianAlasan id={`${id}-alasan`} nilai={alasan} onUbah={setAlasan} tujuan="menonaktifkan atau menghapus hadiah ini" /> : null}
      {galat ? (
        <p role="alert" className="rounded-r1-12 bg-bahaya-100 p-3 text-sm font-semibold text-bahaya-600">
          {galat}
        </p>
      ) : null}
    </DialogInformasi>
  );
}
