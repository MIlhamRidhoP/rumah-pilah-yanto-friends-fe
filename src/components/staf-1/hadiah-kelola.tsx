'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Check, ChevronRight, ChartColumn, Heart, Leaf, Package, Search, ShoppingBag, Smartphone, CalendarDays, X, type LucideIcon } from 'lucide-react';
import { AppBarDetail1, BarStok1, Kartu1, Saklar1, kelasIsian1, teksStok1 } from '@/components/anggota-1/umum';
import { BULAN1, HARI_PENUH1, LencanaLingkup1 } from '@/components/anggota-1/komunitas';
import { Banner1, BarisRincian1, Chip1, KeadaanGagal1, KeadaanKosong1, Lencana1, MemuatBaris1, TabSub1, Tombol1 } from '@/components/pwa-1/elemen';
import { AksiBawah1 } from '@/components/pwa-1/koreksi';
import { DialogAlasan1, DialogKonfirmasi1, SheetBawah1 } from '@/components/pwa-1/sheet';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import { masalahTandaKurung } from '@/lib/nama';
import { formatNumber } from '@/lib/format';
import { REWARD_CATEGORY_LABEL, REWARD_FULFILLMENT_METHOD_LABEL } from '@/lib/labels';
import { invalidateDomains } from '@/lib/query-keys';
import { cn } from '@/lib/utils';
import { tanggalLokal1 } from './umum';
import { BannerInfo1, BarisLingkupTetap1, Kolom1, Langkah1, TanpaHakKelola1, bolehKelola1, kelasIsianGalat1, kelasIsianPutih1, pembuatKelola1, pesanGalat1, type DibuatOleh1 } from './kelola-konten-1';

/*
 * Kelola Hadiah Pengurus 1.0 (section 22 Hadiah, halaman 76994): Katalog Semua 119985 / Nonaktif 120221, Filter lingkup 136748, Detail 120298 /
 * Global 123749 / buatan Admin 123803, Buat langkah 1-3 120415 / 126229 / 126345, Ubah 121462, Form galat kolom 121654, Konflik stok 121872,
 * Menyimpan 124267, Pratinjau untuk warga 137246, Nonaktifkan 137082, Hapus ditolak 137148, Permintaan Menunggu 122606 / Rincian 138162 /
 * Serahkan 138290 / Tolak 139043 / Tolak galat 138418 / kosong 124676, Riwayat 124574 / Dibatalkan 126916, Memuat 124015, Kosong 124062, Gagal 124099,
 * Tanpa hak (Petugas) 124137 dan (hadiah global) 137012.
 *
 * Endpoint (rewards.controller.ts): GET /rewards?includeUnavailable&komunitasId, POST /rewards, PATCH /rewards/:id (stockBefore untuk 409),
 * DELETE /rewards/:id, GET /rewards/redemptions/manage, POST /rewards/redemptions/:id/fulfill, POST /rewards/redemptions/:id/cancel {reason}.
 * Keputusan pemilik 12 Des 2026: Global = Admin (Pengurus hanya lihat); Komunitas = Pengurus buat; penyerahan hanya "Diambil di komunitas";
 * foto sampul = ilustrasi bawaan per kategori (unggah foto menyusul); komunitas buatan Admin hanya lihat.
 */

type Lingkup = 'GLOBAL' | 'KOMUNITAS';

/** Bentuk respons GET /rewards untuk layar kelola; `dibuatOleh` dari BE (fabd859), belum ada di packages/types. */
interface HadiahKelola {
  id: string;
  name: string;
  category: string;
  fulfillmentMethod: string;
  fulfillmentInfo: string | null;
  costPoints: number;
  stock: number | null;
  /** Stok awal (BE 7719615); null = tanpa batas atau hadiah lama tanpa data. */
  initialStock?: number | null;
  provider: string | null;
  expiresAt: string | null;
  isFeatured: boolean;
  isActive: boolean;
  scope: Lingkup;
  komunitasId: string | null;
  komunitasName: string | null;
  dibuatOleh?: DibuatOleh1;
}

interface PenukaranKelola {
  id: string;
  status: 'PENDING' | 'FULFILLED' | 'CANCELLED';
  pointsSpent: number;
  redeemedAt: string;
  fulfilledAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  code: string | null;
  anggotaName: string;
  komunitasName: string;
  reward: { id: string; name: string; category: string };
}

interface DaftarPenukaran {
  items: PenukaranKelola[];
  total: number;
}

type Tampilan = { t: 'daftar' } | { t: 'detail'; id: string } | { t: 'form'; id?: string } | { t: 'riwayat'; id: string };
type FilterStatus = 'semua' | 'aktif' | 'nonaktif' | 'stok';
type FilterLingkup = 'SEMUA' | Lingkup;
type SubPermintaan = 'PENDING' | 'FULFILLED' | 'CANCELLED';

const KATEGORI: { nilai: string; label: string }[] = Object.entries(REWARD_CATEGORY_LABEL).map(([nilai, label]) => ({ nilai, label }));

/** Ilustrasi bawaan per kategori (keputusan pemilik 12 Des, butir 4): lingkar ikon putih di atas latar tinta lembut. */
const HIAS_KATEGORI: Record<string, { ikon: LucideIcon; latar: string }> = {
  VOUCHER: { ikon: ShoppingBag, latar: 'bg-limau-100' },
  SEMBAKO: { ikon: Package, latar: 'bg-daun-100' },
  DONASI: { ikon: Heart, latar: 'bg-bahaya-100' },
  EVENT: { ikon: CalendarDays, latar: 'bg-langit-100' },
  PULSA: { ikon: Smartphone, latar: 'bg-langit-100' },
  LAINNYA: { ikon: Leaf, latar: 'bg-kuning-100' }
};

const poin = (n: number) => `${formatNumber(n)} pts`;
const stokTeks = (stock: number | null, initialStock?: number | null) => teksStok1(stock, initialStock);
const tglHari = (iso: string) => {
  const d = new Date(iso);
  return `${HARI_PENUH1[d.getDay()]} ${d.getDate()} ${BULAN1[d.getMonth()]}`;
};
const tglPanjang = (iso: string) => {
  const d = new Date(iso);
  return `${d.getDate()} ${BULAN1[d.getMonth()]} ${d.getFullYear()}`;
};
const umurHari = (iso: string) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000));
const umurTeks = (iso: string) => {
  const h = umurHari(iso);
  return h >= 1 ? `Menunggu ${h} hari` : 'Menunggu hari ini';
};

/** Kepala berwarna kartu hadiah (Hadiah / Kartu 119908): lingkar ikon putih di kiri, lencana poin hutan/700 di kanan. */
function KepalaHadiah1({ h, besar }: { h: Pick<HadiahKelola, 'category' | 'costPoints'>; besar?: boolean }) {
  const hias = HIAS_KATEGORI[h.category] ?? HIAS_KATEGORI.LAINNYA;
  const Ikon = hias.ikon;
  return (
    <div className={cn('flex items-center justify-between px-3', hias.latar, besar ? 'h-[88px] rounded-r1-20' : 'h-[72px]')}>
      <span aria-hidden="true" className={cn('flex items-center justify-center rounded-full bg-kartu text-tinta-900', besar ? 'h-16 w-16' : 'h-12 w-12')}>
        <Ikon className={besar ? 'h-8 w-8' : 'h-6 w-6'} strokeWidth={1.4} />
      </span>
      <span className={cn('rounded-full bg-hutan-700 px-4 font-bold text-white', besar ? 'py-2 text-2xl' : 'py-1.5 text-lg')}>{poin(h.costPoints)}</span>
    </div>
  );
}

function KartuHadiah1({ h, onBuka }: { h: HadiahKelola; onBuka?: () => void }) {
  const isi = (
    <>
      <KepalaHadiah1 h={h} />
      <div className="flex flex-col gap-1.5 p-3.5 text-left">
        <div className="flex items-start justify-between gap-2">
          <p className="min-w-0 text-base font-bold leading-5 text-tinta-900">{h.name}</p>
          {!h.isActive ? <Lencana1 varian="netral">Nonaktif</Lencana1> : null}
        </div>
        <p className="text-sm text-tinta-500">
          {REWARD_CATEGORY_LABEL[h.category] ?? h.category} · {REWARD_FULFILLMENT_METHOD_LABEL[h.fulfillmentMethod] ?? h.fulfillmentMethod}
        </p>
        <p className="text-sm text-tinta-500">Dibuat oleh {pembuatKelola1(h)}</p>
        <div className="flex items-center justify-between gap-2">
          <LencanaLingkup1 scope={h.scope} />
          <span className="text-sm font-semibold text-tinta-700">{stokTeks(h.stock, h.initialStock)}</span>
        </div>
        {h.stock !== null && h.stock > 0 ? <BarStok1 stock={h.stock} initialStock={h.initialStock} /> : null}
      </div>
    </>
  );
  const kelas = 'block w-full overflow-hidden rounded-r1-20 border border-krem-200 bg-kartu shadow-r1-kartu';
  if (!onBuka) return <div className={kelas}>{isi}</div>;
  return (
    <button type="button" onClick={onBuka} aria-label={`Buka ${h.name}`} className={cn(kelas, 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700')}>
      {isi}
    </button>
  );
}

/** Kartu / Permintaan (137889): kepala ikon + nama + kode, poin besar, umur, status, aksi sejajar. Ketukan kepala membuka Rincian. */
function KartuPermintaan1({ p, onRincian, onTolak, onSerahkan }: { p: PenukaranKelola; onRincian: () => void; onTolak: () => void; onSerahkan: () => void }) {
  const hias = HIAS_KATEGORI[p.reward.category] ?? HIAS_KATEGORI.LAINNYA;
  const Ikon = hias.ikon;
  return (
    <article className="overflow-hidden rounded-r1-20 border border-krem-200 bg-kartu">
      <button type="button" onClick={onRincian} aria-label={`Rincian permintaan ${p.anggotaName}`} className={cn('flex min-h-[64px] w-full items-center gap-3 px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700', hias.latar)}>
        <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-kartu text-tinta-900">
          <Ikon className="h-5 w-5" strokeWidth={1.4} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-bold leading-5 text-tinta-900">{p.anggotaName}</span>
          <span className="block truncate text-sm text-tinta-700">
            {p.code ? `${p.code} · ` : ''}
            {p.komunitasName}
          </span>
        </span>
        <ChevronRight className="h-6 w-6 shrink-0 text-tinta-700" aria-hidden="true" />
      </button>
      <div className="flex flex-col gap-2 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <p className="min-w-0 text-base font-bold text-tinta-900">{p.reward.name}</p>
          <span className="shrink-0 rounded-full bg-hutan-700 px-3 py-1 text-base font-bold text-white">{poin(p.pointsSpent)}</span>
        </div>
        <div className="flex items-center justify-between gap-2 text-sm">
          <span className="text-tinta-500">
            {p.status === 'FULFILLED' && p.fulfilledAt ? `Diserahkan ${tglHari(p.fulfilledAt)}` : p.status === 'CANCELLED' && p.cancelledAt ? `Dibatalkan ${tglHari(p.cancelledAt)}` : `Diajukan ${tglHari(p.redeemedAt)}`}
          </span>
          {p.status === 'PENDING' ? <Lencana1 varian="menunggu">{umurTeks(p.redeemedAt)}</Lencana1> : p.status === 'FULFILLED' ? <Lencana1 varian="terverifikasi">Selesai</Lencana1> : <Lencana1>Dibatalkan</Lencana1>}
        </div>
        {p.status === 'CANCELLED' && p.cancelReason ? <p className="break-words text-sm text-tinta-500">Alasan: {p.cancelReason}</p> : null}
        {p.status === 'PENDING' ? (
          <div className="flex gap-2.5 pt-1">
            <Tombol1 varian="bahaya" className="flex-1 px-3" onClick={onTolak}>
              <X className="h-5 w-5" aria-hidden="true" />
              Tolak
            </Tombol1>
            <Tombol1 className="h-12 flex-1 px-3" onClick={onSerahkan}>
              <Check className="h-5 w-5" aria-hidden="true" />
              Serahkan
            </Tombol1>
          </div>
        ) : null}
      </div>
    </article>
  );
}

function KerangkaKartu1() {
  return <div aria-hidden="true" className="h-[188px] rounded-r1-20 bg-krem-200 motion-safe:animate-pulse" />;
}

/* ------------------------------------------------------------------ Form Buat / Ubah hadiah ------------------------------------------------------------------ */

interface IsiForm {
  name: string;
  category: string;
  costPoints: string;
  expires: string;
  featured: boolean;
  info: string;
  provider: string;
  stock: string;
}

const FORM_KOSONG: IsiForm = { name: '', category: '', costPoints: '', expires: '', featured: false, info: '', provider: '', stock: '' };

function dariHadiah(h: HadiahKelola): IsiForm {
  return {
    name: h.name,
    category: h.category,
    costPoints: String(h.costPoints),
    expires: h.expiresAt ? tanggalLokal1(new Date(h.expiresAt)) : '',
    featured: h.isFeatured,
    info: h.fulfillmentInfo ?? '',
    provider: h.provider ?? '',
    stock: h.stock === null ? '' : String(h.stock)
  };
}

const bulatTak = (v: string) => /^\d+$/.test(v.trim());

function FormHadiah1({ awal, ditukar, komunitasId, komunitasName, onKembali, onSelesai, muatUlang }: { awal: HadiahKelola | null; ditukar: number; komunitasId: string; komunitasName: string; onKembali: () => void; onSelesai: (id: string) => void; muatUlang: () => Promise<HadiahKelola | undefined> }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const [langkah, setLangkah] = React.useState<1 | 2 | 3>(1);
  const [f, setF] = React.useState<IsiForm>(() => (awal ? dariHadiah(awal) : FORM_KOSONG));
  // Stok yang dilihat Pengurus saat form dibuka: dikirim sebagai stockBefore agar penukaran bersamaan tidak tertimpa (409).
  const stokAwal = React.useRef<number | null>(awal?.stock ?? null);
  const [ditekan, setDitekan] = React.useState<Record<number, boolean>>({});
  const [galatServer, setGalatServer] = React.useState<string | null>(null);
  const [galatStok, setGalatStok] = React.useState<string | null>(null);
  const [pratinjau, setPratinjau] = React.useState(false);
  const ubah = (k: Partial<IsiForm>) => setF((s) => ({ ...s, ...k }));
  const kategoriTerkunci = !!awal && ditukar > 0;

  const galatLangkah1 = f.name.trim() ? masalahTandaKurung(f.name) : 'Nama hadiah wajib diisi';
  const galatKategori = f.category ? null : 'Pilih kategori hadiah';
  const galatBiaya = !bulatTak(f.costPoints) || Number(f.costPoints) < 1 ? 'Biaya poin minimal 1' : null;
  const galatTanggal = f.expires && f.expires < tanggalLokal1() ? 'Tanggal berlaku tidak boleh di masa lampau' : null;
  const galatStokIsi = f.stock.trim() && !bulatTak(f.stock) ? 'Stok harus bilangan bulat, minimal 0' : null;
  const langkahOk: Record<1 | 2 | 3, boolean> = { 1: !galatLangkah1 && !galatKategori, 2: !galatBiaya && !galatTanggal, 3: !galatStokIsi };

  const simpan = useMutation({
    mutationFn: async () => {
      const stok = f.stock.trim() ? Number(f.stock) : null;
      const expiresAt = f.expires ? new Date(`${f.expires}T23:59:59`).toISOString() : null;
      if (awal) {
        return api<HadiahKelola>(`/rewards/${awal.id}`, {
          method: 'PATCH',
          body: {
            name: f.name.trim(),
            ...(kategoriTerkunci ? {} : { category: f.category }),
            costPoints: Number(f.costPoints),
            expiresAt,
            isFeatured: f.featured,
            fulfillmentMethod: 'AMBIL_DI_KOMUNITAS',
            fulfillmentInfo: f.info.trim(),
            provider: f.provider.trim(),
            stock: stok,
            stockBefore: stokAwal.current
          }
        });
      }
      return api<HadiahKelola>('/rewards', {
        method: 'POST',
        body: {
          name: f.name.trim(),
          category: f.category,
          costPoints: Number(f.costPoints),
          fulfillmentMethod: 'AMBIL_DI_KOMUNITAS',
          ...(f.info.trim() ? { fulfillmentInfo: f.info.trim() } : {}),
          ...(f.provider.trim() ? { provider: f.provider.trim() } : {}),
          ...(stok !== null ? { stock: stok } : {}),
          ...(expiresAt ? { expiresAt } : {}),
          isFeatured: f.featured,
          komunitasId
        }
      });
    },
    onSuccess: (h) => {
      void queryClient.invalidateQueries({ queryKey: ['hadiah-kelola'] });
      void queryClient.invalidateQueries({ queryKey: ['reward-catalog'] });
      toast.success(awal ? 'Hadiah diperbarui' : 'Hadiah ditambahkan');
      onSelesai(h?.id ?? awal?.id ?? '');
    },
    onError: async (e) => {
      if (e instanceof ApiError && e.status === 409) {
        // Konflik stok (121872): pesan BE apa adanya, kolom Stok bertanda galat; muat ulang stok sekarang lalu simpan lagi.
        setGalatStok(e.message);
        setGalatServer(null);
        const baru = await muatUlang();
        if (baru) {
          stokAwal.current = baru.stock;
          ubah({ stock: baru.stock === null ? '' : String(baru.stock) });
        }
        return;
      }
      setGalatServer(pesanGalat1(e, 'Hadiah belum bisa disimpan. Coba lagi.'));
    }
  });

  const maju = () => {
    setDitekan((d) => ({ ...d, [langkah]: true }));
    if (!langkahOk[langkah]) return;
    setGalatServer(null);
    if (langkah < 3) setLangkah((langkah + 1) as 2 | 3);
    else simpan.mutate();
  };

  const bentukPratinjau: HadiahKelola = {
    id: awal?.id ?? 'pratinjau',
    name: f.name.trim() || 'Nama hadiah',
    category: f.category || 'LAINNYA',
    fulfillmentMethod: 'AMBIL_DI_KOMUNITAS',
    fulfillmentInfo: f.info.trim() || null,
    costPoints: bulatTak(f.costPoints) ? Number(f.costPoints) : 0,
    stock: f.stock.trim() && bulatTak(f.stock) ? Number(f.stock) : null,
    provider: f.provider.trim() || null,
    expiresAt: null,
    isFeatured: f.featured,
    isActive: true,
    scope: 'KOMUNITAS',
    komunitasId,
    komunitasName,
    dibuatOleh: 'PENGURUS'
  };

  const judulLangkah = langkah === 1 ? 'Info' : langkah === 2 ? 'Syarat tukar' : 'Penyerahan dan stok';
  return (
    <div className="pb-28">
      <AppBarDetail1 judul={awal ? 'Ubah hadiah' : 'Tambah hadiah'} onKembali={langkah === 1 ? onKembali : () => setLangkah((langkah - 1) as 1 | 2)} />
      <div className="flex flex-col gap-4 px-4">
        <Langkah1 n={langkah} judul={judulLangkah} />
        <BarisLingkupTetap1 komunitas={komunitasName} />
        {galatServer ? <Banner1 varian="galat">{galatServer}</Banner1> : null}

        {langkah === 1 ? (
          <>
            <h2 className="text-[17px] font-bold text-hutan-700">Tentang hadiah</h2>
            <Kolom1 id="hadiah-nama" label="Nama hadiah" galat={ditekan[1] ? galatLangkah1 : null}>
              <input id="hadiah-nama" value={f.name} maxLength={120} placeholder="Contoh: Paket sembako 5 kg" aria-invalid={(ditekan[1] && !!galatLangkah1) || undefined} aria-describedby={ditekan[1] && galatLangkah1 ? 'hadiah-nama-galat' : undefined} onChange={(e) => ubah({ name: e.target.value })} className={cn(kelasIsianPutih1, ditekan[1] && galatLangkah1 && kelasIsianGalat1)} />
            </Kolom1>
            <Kolom1 id="hadiah-kategori" label="Kategori" petunjuk={kategoriTerkunci ? `Terkunci karena sudah ditukar ${ditukar} kali` : undefined} galat={ditekan[1] ? galatKategori : null}>
              <select id="hadiah-kategori" value={f.category} disabled={kategoriTerkunci} aria-invalid={(ditekan[1] && !!galatKategori) || undefined} onChange={(e) => ubah({ category: e.target.value })} className={cn(kelasIsianPutih1, !f.category && 'text-tinta-500')}>
                <option value="" disabled>
                  Pilih kategori
                </option>
                {KATEGORI.map((k) => (
                  <option key={k.nilai} value={k.nilai}>
                    {k.label}
                  </option>
                ))}
              </select>
            </Kolom1>
            <p className="text-xs text-tinta-500">Foto sampul memakai ilustrasi bawaan sesuai kategori.</p>
          </>
        ) : null}

        {langkah === 2 ? (
          <>
            <h2 className="text-[17px] font-bold text-hutan-700">Poin dan masa berlaku</h2>
            <Kolom1 id="hadiah-biaya" label="Biaya poin" petunjuk="Bilangan bulat, minimal 1 pts." galat={ditekan[2] ? galatBiaya : null}>
              <input id="hadiah-biaya" inputMode="numeric" value={f.costPoints} placeholder="Contoh: 1.200" aria-invalid={(ditekan[2] && !!galatBiaya) || undefined} aria-describedby={ditekan[2] && galatBiaya ? 'hadiah-biaya-galat' : 'hadiah-biaya-petunjuk'} onChange={(e) => ubah({ costPoints: e.target.value.replace(/[^\d]/g, '') })} className={cn(kelasIsianPutih1, ditekan[2] && galatBiaya && kelasIsianGalat1)} />
            </Kolom1>
            <Kolom1 id="hadiah-berlaku" label="Berlaku hingga" opsional petunjuk="Tidak boleh tanggal yang sudah lewat." galat={ditekan[2] ? galatTanggal : null}>
              <input id="hadiah-berlaku" type="date" min={tanggalLokal1()} value={f.expires} aria-invalid={(ditekan[2] && !!galatTanggal) || undefined} onChange={(e) => ubah({ expires: e.target.value })} className={cn(kelasIsianPutih1, ditekan[2] && galatTanggal && kelasIsianGalat1)} />
            </Kolom1>
            <div className="flex items-center justify-between gap-3">
              <span id="hadiah-unggulan" className="text-sm font-bold text-tinta-900">
                Tampilkan di urutan teratas untuk warga
              </span>
              <Saklar1 nyala={f.featured} onUbah={(v) => ubah({ featured: v })} aria-labelledby="hadiah-unggulan" />
            </div>
          </>
        ) : null}

        {langkah === 3 ? (
          <>
            <h2 className="text-[17px] font-bold text-hutan-700">Cara penyerahan</h2>
            <div role="radiogroup" aria-label="Cara penyerahan" className="flex flex-col gap-2">
              <div role="radio" aria-checked="true" tabIndex={0} className="flex items-start gap-3 rounded-r1-20 border-2 border-daun-600 bg-daun-100 p-3.5">
                <span aria-hidden="true" className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-hutan-700">
                  <span className="h-2.5 w-2.5 rounded-full bg-hutan-700" />
                </span>
                <span>
                  <span className="block text-base font-bold text-tinta-900">Diambil di komunitas</span>
                  <span className="block text-sm text-tinta-700">Warga mengambil hadiah di tempat komunitas Anda.</span>
                </span>
              </div>
              <p className="text-sm text-tinta-500">Cara lain diatur Admin.</p>
            </div>
            <Kolom1 id="hadiah-info" label="Keterangan penyerahan" opsional petunjuk="Maksimal 300 karakter.">
              <input id="hadiah-info" value={f.info} maxLength={300} placeholder="Contoh: Ambil Sabtu 09.00-11.00" onChange={(e) => ubah({ info: e.target.value })} className={kelasIsianPutih1} />
            </Kolom1>
            <Kolom1 id="hadiah-penyedia" label="Penyedia atau sponsor" opsional>
              <input id="hadiah-penyedia" value={f.provider} maxLength={120} placeholder="Contoh: Toko Sumber Rejeki" onChange={(e) => ubah({ provider: e.target.value })} className={kelasIsianPutih1} />
            </Kolom1>
            <Kolom1 id="hadiah-stok" label="Stok" opsional petunjuk="Kosongkan bila tanpa batas. Stok berkurang otomatis saat warga menukar." galat={galatStok ?? (ditekan[3] ? galatStokIsi : null)}>
              <input id="hadiah-stok" inputMode="numeric" value={f.stock} placeholder="Contoh: 20" aria-invalid={!!(galatStok ?? (ditekan[3] && galatStokIsi)) || undefined} aria-describedby={galatStok ?? (ditekan[3] && galatStokIsi) ? 'hadiah-stok-galat' : 'hadiah-stok-petunjuk'} onChange={(e) => (setGalatStok(null), ubah({ stock: e.target.value.replace(/[^\d]/g, '') }))} className={cn(kelasIsianPutih1, (galatStok || (ditekan[3] && galatStokIsi)) && kelasIsianGalat1)} />
            </Kolom1>
            <Tombol1 varian="teks" onClick={() => setPratinjau(true)}>
              Lihat seperti dilihat warga
            </Tombol1>
          </>
        ) : null}
      </div>
      <AksiBawah1>
        <Tombol1 varian="garis" className="flex-1 px-4" disabled={simpan.isPending} onClick={langkah === 1 ? onKembali : () => setLangkah((langkah - 1) as 1 | 2)}>
          {langkah === 1 ? 'Batal' : 'Kembali'}
        </Tombol1>
        <Tombol1 className="flex-1 px-4" disabled={simpan.isPending} onClick={maju}>
          {simpan.isPending ? 'Menyimpan...' : langkah === 3 ? 'Simpan hadiah' : 'Lanjut'}
        </Tombol1>
      </AksiBawah1>
      <PratinjauWarga1 buka={pratinjau} onTutup={() => setPratinjau(false)} h={bentukPratinjau} />
    </div>
  );
}

/** Sheet "Begini tampilan untuk warga" (137246): kartu hadiah yang sedang diisi; tombol Tukar hanya contoh dan tidak aktif. */
function PratinjauWarga1({ buka, onTutup, h }: { buka: boolean; onTutup: () => void; h: HadiahKelola }) {
  return (
    <SheetBawah1 buka={buka} onTutup={onTutup} judul="Begini tampilan untuk warga" deskripsi="Warga melihat kartu ini di daftar hadiah tab Poin. Tombol Tukar hanya tampil bagi warga.">
      <KartuHadiah1 h={h} />
      <Tombol1 disabled aria-describedby="hadiah-pratinjau-catatan">
        Tukar {poin(h.costPoints)}
      </Tombol1>
      <p id="hadiah-pratinjau-catatan" className="text-center text-xs text-tinta-500">
        Contoh tampilan: tombol Tukar tidak aktif di layar ini.
      </p>
      <Tombol1 varian="garis" onClick={onTutup}>
        Tutup pratinjau
      </Tombol1>
    </SheetBawah1>
  );
}

/* ------------------------------------------------------------------ Detail hadiah ------------------------------------------------------------------ */

function DetailHadiah1({ h, ditukar, bisaKelola, onKembali, onUbah, onRiwayat }: { h: HadiahKelola; ditukar: number; bisaKelola: boolean; onKembali: () => void; onUbah: () => void; onRiwayat: () => void }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const [pratinjau, setPratinjau] = React.useState(false);
  const [dialog, setDialog] = React.useState<null | 'nonaktif' | 'hapus'>(null);
  const [galat, setGalat] = React.useState<string | null>(null);

  const segarkan = () => {
    void queryClient.invalidateQueries({ queryKey: ['hadiah-kelola'] });
    void queryClient.invalidateQueries({ queryKey: ['reward-catalog'] });
  };
  const ubahAktif = useMutation({
    mutationFn: (aktif: boolean) => api(`/rewards/${h.id}`, { method: 'PATCH', body: { isActive: aktif } }),
    onSuccess: (_d, aktif) => {
      segarkan();
      toast.success(aktif ? 'Hadiah diaktifkan kembali' : 'Hadiah dinonaktifkan');
      setDialog(null);
    },
    onError: (e) => {
      setDialog(null);
      setGalat(pesanGalat1(e, 'Status hadiah belum bisa diubah. Coba lagi.'));
    }
  });
  const hapus = useMutation({
    mutationFn: () => api(`/rewards/${h.id}`, { method: 'DELETE' }),
    onSuccess: () => {
      segarkan();
      toast.success('Hadiah dihapus');
      setDialog(null);
      onKembali();
    },
    onError: (e) => {
      // Hapus ditolak (137148): galat BE persis "Hadiah ini sudah pernah ditukar, jadi tidak bisa dihapus. Nonaktifkan saja."
      setDialog(null);
      setGalat(pesanGalat1(e, 'Hadiah belum bisa dihapus. Coba lagi.'));
      segarkan();
    }
  });

  const dibuatAdmin = pembuatKelola1(h) === 'Admin';
  return (
    <div className="pb-10">
      <AppBarDetail1 judul="Detail hadiah" onKembali={onKembali} />
      <div className="flex flex-col gap-3 px-4">
        {!bisaKelola ? <BannerInfo1>{h.scope === 'GLOBAL' ? 'Dibuat oleh Admin.' : dibuatAdmin ? 'Dibuat oleh Admin.' : 'Hadiah ini hanya bisa dikelola Pengurus komunitasnya.'}</BannerInfo1> : null}
        {galat ? <Banner1 varian="galat">{galat}</Banner1> : null}
        <div className="overflow-hidden rounded-r1-20">
          <KepalaHadiah1 h={h} besar />
        </div>
        <Kartu1 className="flex flex-col gap-2.5 rounded-r1-20 p-4">
          <div className="flex items-start justify-between gap-2">
            <h2 className="min-w-0 text-xl font-bold leading-6 text-tinta-900">{h.name}</h2>
            <Lencana1 varian={h.isActive ? 'terverifikasi' : 'netral'}>{h.isActive ? 'Aktif' : 'Nonaktif'}</Lencana1>
          </div>
          <BarisRincian1 label="Kategori">{REWARD_CATEGORY_LABEL[h.category] ?? h.category}</BarisRincian1>
          <BarisRincian1 label="Penyerahan">{!bisaKelola && h.scope === 'GLOBAL' ? (REWARD_FULFILLMENT_METHOD_LABEL[h.fulfillmentMethod] ?? 'Ditentukan Admin') : (REWARD_FULFILLMENT_METHOD_LABEL[h.fulfillmentMethod] ?? h.fulfillmentMethod)}</BarisRincian1>
          {h.fulfillmentInfo ? <BarisRincian1 label="Keterangan">{h.fulfillmentInfo}</BarisRincian1> : null}
          {h.provider && !(h.scope === 'GLOBAL' && !bisaKelola) ? <BarisRincian1 label="Penyedia">{h.provider}</BarisRincian1> : null}
          <BarisRincian1 label="Dibuat oleh">{pembuatKelola1(h)}</BarisRincian1>
          <BarisRincian1 label="Lingkup">
            <LencanaLingkup1 scope={h.scope} />
          </BarisRincian1>
        </Kartu1>
        <section aria-label="Stok" className="flex flex-col gap-1 rounded-r1-20 bg-daun-100 p-4">
          <p className="text-sm text-tinta-700">Stok</p>
          <p className="text-[28px] font-bold leading-8 text-hutan-900">{stokTeks(h.stock, h.initialStock)}</p>
          {h.stock !== null && h.stock > 0 ? (
            <BarStok1 stock={h.stock} initialStock={h.initialStock} />
          ) : null}
          <p className="text-sm text-tinta-700">
            {h.expiresAt ? `Berlaku hingga ${tglPanjang(h.expiresAt)}. ` : ''}Warga melihat hadiah ini selama aktif, stok masih ada, dan belum kedaluwarsa.
          </p>
        </section>
        <button type="button" onClick={onRiwayat} className="flex min-h-[56px] items-center gap-3 rounded-r1-16 bg-kartu px-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
          <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-daun-100 text-hutan-900">
            <ChartColumn className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1 text-base font-bold text-tinta-900">Riwayat penukaran</span>
          <span className="text-sm text-tinta-500">{ditukar} penukaran</span>
          <ChevronRight className="h-6 w-6 text-tinta-500" aria-hidden="true" />
        </button>

        {bisaKelola ? (
          <>
            <Tombol1 onClick={onUbah}>Ubah hadiah</Tombol1>
            <Tombol1 varian="garis" onClick={() => setPratinjau(true)}>
              Lihat seperti dilihat warga
            </Tombol1>
            <p className="pt-1 text-sm font-bold text-tinta-700">Tindakan lain</p>
            {h.isActive ? (
              <Tombol1 varian="garis" onClick={() => setDialog('nonaktif')}>
                Nonaktifkan
              </Tombol1>
            ) : (
              <Tombol1 varian="garis" disabled={ubahAktif.isPending} onClick={() => ubahAktif.mutate(true)}>
                Aktifkan kembali
              </Tombol1>
            )}
            {ditukar > 0 ? (
              <BannerInfo1>Tidak bisa dihapus: sudah pernah ditukar. Nonaktifkan saja.</BannerInfo1>
            ) : (
              <Tombol1 varian="bahaya" onClick={() => setDialog('hapus')}>
                Hapus hadiah
              </Tombol1>
            )}
          </>
        ) : (
          <Tombol1 varian="garis" onClick={onKembali}>
            Kembali
          </Tombol1>
        )}
      </div>
      <PratinjauWarga1 buka={pratinjau} onTutup={() => setPratinjau(false)} h={h} />
      <DialogKonfirmasi1
        buka={dialog === 'nonaktif'}
        onTutup={() => setDialog(null)}
        judul={`Nonaktifkan ${h.name}?`}
        isi="Hadiah hilang dari daftar warga. Penukaran yang menunggu tetap diproses. Bisa diaktifkan kembali kapan saja."
        labelYa="Ya, nonaktifkan"
        labelBatal="Batal"
        sibuk={ubahAktif.isPending}
        onYa={() => ubahAktif.mutate(false)}
      />
      <DialogKonfirmasi1
        buka={dialog === 'hapus'}
        onTutup={() => setDialog(null)}
        judul={`Hapus ${h.name}?`}
        isi="Hadiah dihapus permanen. Hanya bisa bila belum pernah ditukar. Tindakan ini dicatat di log."
        labelYa="Ya, hapus"
        labelBatal="Batal"
        aksiBahaya
        sejajar
        sibuk={hapus.isPending}
        onYa={() => hapus.mutate()}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ Permintaan penukaran ------------------------------------------------------------------ */

function TabPermintaan1({ semua, memuat, gagal, onUlang }: { semua: PenukaranKelola[]; memuat: boolean; gagal: boolean; onUlang: () => void }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const [sub, setSub] = React.useState<SubPermintaan>('PENDING');
  const [rincian, setRincian] = React.useState<PenukaranKelola | null>(null);
  const [serahkan, setSerahkan] = React.useState<PenukaranKelola | null>(null);
  const [tolak, setTolak] = React.useState<PenukaranKelola | null>(null);
  const [galat, setGalat] = React.useState<string | null>(null);

  const segarkan = () => {
    void queryClient.invalidateQueries({ queryKey: ['reward-redemptions-manage'] });
    void queryClient.invalidateQueries({ queryKey: ['hadiah-kelola'] });
    void invalidateDomains(queryClient, 'poin');
  };
  const fulfill = useMutation({
    mutationFn: (id: string) => api(`/rewards/redemptions/${id}/fulfill`, { method: 'POST', body: {} }),
    onSuccess: () => {
      segarkan();
      toast.success('Hadiah ditandai sudah diserahkan');
      setSerahkan(null);
      setRincian(null);
    },
    onError: (e) => {
      setSerahkan(null);
      setGalat(pesanGalat1(e, 'Penukaran belum bisa ditandai diserahkan. Coba lagi.'));
      segarkan();
    }
  });
  const batalkan = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => api(`/rewards/redemptions/${id}/cancel`, { method: 'POST', body: { reason } }),
    onSuccess: () => {
      segarkan();
      toast.success('Penukaran ditolak, poin warga dikembalikan');
      setTolak(null);
      setRincian(null);
    },
    onError: (e) => {
      setTolak(null);
      setGalat(pesanGalat1(e, 'Penukaran belum bisa ditolak. Coba lagi.'));
      segarkan();
    }
  });

  const kelompok = React.useMemo(() => {
    const byTgl = (a: PenukaranKelola, b: PenukaranKelola) => new Date(a.redeemedAt).getTime() - new Date(b.redeemedAt).getTime();
    return {
      PENDING: semua.filter((p) => p.status === 'PENDING').sort(byTgl),
      FULFILLED: semua.filter((p) => p.status === 'FULFILLED').sort((a, b) => byTgl(b, a)),
      CANCELLED: semua.filter((p) => p.status === 'CANCELLED').sort((a, b) => byTgl(b, a))
    };
  }, [semua]);
  const daftar = kelompok[sub];
  const labelSub: Record<SubPermintaan, string> = { PENDING: `Menunggu ${kelompok.PENDING.length}`, FULFILLED: 'Selesai', CANCELLED: 'Dibatalkan' };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2 overflow-x-auto" role="group" aria-label="Status permintaan">
        {(['PENDING', 'FULFILLED', 'CANCELLED'] as const).map((s) => (
          <Chip1 key={s} aktif={sub === s} onClick={() => setSub(s)}>
            {labelSub[s]}
          </Chip1>
        ))}
      </div>
      {galat ? <Banner1 varian="galat">{galat}</Banner1> : null}
      {memuat ? (
        <MemuatBaris1 jumlah={3} tinggi={188} label="Memuat permintaan" />
      ) : gagal ? (
        <KeadaanGagal1 judul="Permintaan belum bisa dimuat" keterangan="Periksa koneksi internet, lalu coba lagi." onCobaLagi={onUlang} />
      ) : daftar.length === 0 ? (
        <>
          {sub === 'PENDING' ? <p className="text-sm text-tinta-500">0 permintaan menunggu</p> : null}
        <KeadaanKosong1
          judul={sub === 'PENDING' ? 'Belum ada permintaan penukaran' : sub === 'FULFILLED' ? 'Belum ada penukaran selesai' : 'Belum ada penukaran dibatalkan'}
          keterangan={sub === 'PENDING' ? 'Permintaan dari warga akan tampil di sini.' : 'Riwayat penukaran akan tampil di sini.'}
        />
        </>
      ) : (
        <>
          <p className="text-sm text-tinta-500">{sub === 'PENDING' ? `${daftar.length} permintaan menunggu, urut terlama` : `${daftar.length} penukaran, urut terbaru`}</p>
          {daftar.map((p) => (
            <KartuPermintaan1 key={p.id} p={p} onRincian={() => (setGalat(null), setRincian(p))} onTolak={() => (setGalat(null), setTolak(p))} onSerahkan={() => (setGalat(null), setSerahkan(p))} />
          ))}
        </>
      )}

      <SheetBawah1 buka={!!rincian} onTutup={() => setRincian(null)} judul="Rincian permintaan" rapat>
        {rincian ? (
          <>
            <Kartu1 className="flex flex-col gap-2.5 rounded-r1-20 bg-krem-50 p-4">
              <BarisRincian1 label="Warga">{rincian.anggotaName}</BarisRincian1>
              <BarisRincian1 label="Komunitas">{rincian.komunitasName}</BarisRincian1>
              <BarisRincian1 label="Hadiah">{rincian.reward.name}</BarisRincian1>
              <BarisRincian1 label="Poin">{poin(rincian.pointsSpent)}</BarisRincian1>
              <BarisRincian1 label="Diajukan">{tglPanjang(rincian.redeemedAt)}</BarisRincian1>
              {rincian.code ? <BarisRincian1 label="Kode">{rincian.code}</BarisRincian1> : null}
              <BarisRincian1 label="Status">{rincian.status === 'PENDING' ? umurTeks(rincian.redeemedAt) : rincian.status === 'FULFILLED' ? 'Selesai' : 'Dibatalkan'}</BarisRincian1>
              {rincian.cancelReason ? <BarisRincian1 label="Alasan">{rincian.cancelReason}</BarisRincian1> : null}
            </Kartu1>
            {rincian.status === 'PENDING' ? (
              <>
                <p className="text-sm text-tinta-700">Bila ditolak, poin warga kembali tepat sekali dan stok bertambah 1. Hadiah tidak memakai syarat setoran.</p>
                <div className="flex gap-2.5">
                  <Tombol1 varian="bahaya" className="flex-1 px-3" onClick={() => (setTolak(rincian), setRincian(null))}>
                    Tolak
                  </Tombol1>
                  <Tombol1 className="h-12 flex-1 px-3" onClick={() => (setSerahkan(rincian), setRincian(null))}>
                    Serahkan
                  </Tombol1>
                </div>
              </>
            ) : null}
            <Tombol1 varian="teks" onClick={() => setRincian(null)}>
              Tutup
            </Tombol1>
          </>
        ) : null}
      </SheetBawah1>
      <DialogKonfirmasi1
        buka={!!serahkan}
        onTutup={() => setSerahkan(null)}
        judul={`Serahkan hadiah ke ${serahkan?.anggotaName ?? 'warga'}?`}
        isi={`Tandai ${serahkan?.reward.name ?? 'hadiah'} sudah diserahkan. Setelah selesai, penukaran tidak bisa dibatalkan.`}
        labelYa="Ya, serahkan"
        labelBatal="Batal"
        sejajar
        sibuk={fulfill.isPending}
        onYa={() => serahkan && fulfill.mutate(serahkan.id)}
      />
      <DialogAlasan1
        buka={!!tolak}
        onTutup={() => setTolak(null)}
        judul={`Tolak permintaan ${tolak?.anggotaName ?? 'warga'}?`}
        isi={`${tolak ? poin(tolak.pointsSpent) : 'Poin'} kembali ke warga dan stok bertambah 1. Warga diberi tahu.`}
        labelField="Alasan penolakan"
        keteranganLabel="(wajib, maks 300)"
        aksiPadat
        placeholder="Tulis alasan singkat"
        maksimum={300}
        labelAksi="Tolak permintaan"
        sibuk={batalkan.isPending}
        onKirim={(alasan) => tolak && batalkan.mutate({ id: tolak.id, reason: alasan })}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ Layar utama ------------------------------------------------------------------ */

// Sheet Lingkup (136748): deskripsi memakai nama komunitas dari data.
const opsiLingkup = (komunitas: string): { nilai: FilterLingkup; judul: string; isi: string }[] => [
  { nilai: 'SEMUA', judul: 'Semua', isi: 'Hadiah komunitas Anda dan hadiah global.' },
  { nilai: 'KOMUNITAS', judul: 'Komunitas', isi: `Hanya hadiah komunitas ${komunitas}.` },
  { nilai: 'GLOBAL', judul: 'Global', isi: 'Hanya hadiah global.' }
];

export function HadiahKelola1() {
  const api = useApi();
  const router = useRouter();
  const params = useSearchParams();
  const { membership } = useActiveMembership();
  const pengurus = membership?.role === 'PENGURUS' ? membership : null;
  const komunitasId = membership?.komunitasId;
  const [tab, setTab] = React.useState<'katalog' | 'permintaan'>(params.get('tab') === 'permintaan' ? 'permintaan' : 'katalog');
  const [tampilan, setTampilan] = React.useState<Tampilan>({ t: 'daftar' });
  const [cari, setCari] = React.useState('');
  const [status, setStatus] = React.useState<FilterStatus>('semua');
  const [lingkup, setLingkup] = React.useState<FilterLingkup>('SEMUA');
  const [sheetLingkup, setSheetLingkup] = React.useState(false);
  const [calonLingkup, setCalonLingkup] = React.useState<FilterLingkup>('SEMUA');

  const hadiah = useQuery({
    queryKey: ['hadiah-kelola', komunitasId, !!pengurus],
    queryFn: () => api<HadiahKelola[]>('/rewards', { query: { komunitasId, includeUnavailable: pengurus ? true : undefined } }),
    enabled: !!komunitasId,
    retry: 1
  });
  const penukaran = useQuery({
    queryKey: ['reward-redemptions-manage', komunitasId, 'semua-kelola'],
    queryFn: () => api<DaftarPenukaran>('/rewards/redemptions/manage', { query: { komunitasId, method: 'AMBIL_DI_KOMUNITAS', pageSize: 100 } }),
    enabled: !!pengurus && !!komunitasId,
    retry: 1
  });

  const semua = React.useMemo(() => hadiah.data ?? [], [hadiah.data]);
  const penukaranSemua = React.useMemo(() => penukaran.data?.items ?? [], [penukaran.data]);
  const ditukarPer = React.useMemo(() => {
    const m = new Map<string, number>();
    for (const p of penukaranSemua) m.set(p.reward.id, (m.get(p.reward.id) ?? 0) + 1);
    return m;
  }, [penukaranSemua]);
  const menunggu = penukaranSemua.filter((p) => p.status === 'PENDING').length;

  const tampil = React.useMemo(() => {
    const q = cari.trim().toLowerCase();
    let d = semua.filter((h) => (lingkup === 'SEMUA' || h.scope === lingkup) && (!q || h.name.toLowerCase().includes(q)));
    if (status === 'aktif') d = d.filter((h) => h.isActive);
    if (status === 'nonaktif') d = d.filter((h) => !h.isActive);
    if (status === 'stok') d = [...d].filter((h) => h.stock !== null).sort((a, b) => (a.stock ?? 0) - (b.stock ?? 0));
    return d;
  }, [semua, cari, status, lingkup]);

  const kembaliKeLainnya = () => router.push('/app/lainnya');

  if (!membership) return null;

  // Tanpa hak (Petugas, Anggota; 124137): hanya lihat, tanpa tombol kelola dan filter.
  if (!pengurus) {
    const aktif = semua.filter((h) => h.isActive && (h.stock === null || h.stock > 0));
    return (
      <div className="pb-10">
        <AppBarDetail1 judul="Hadiah" onKembali={kembaliKeLainnya} />
        <div className="flex flex-col gap-3 px-4">
          <BannerInfo1>Anda hanya bisa melihat hadiah. Hanya Pengurus yang bisa mengelola hadiah dan permintaan penukaran.</BannerInfo1>
          {hadiah.isLoading ? (
            <MemuatBaris1 jumlah={2} tinggi={188} label="Memuat hadiah" />
          ) : hadiah.isError ? (
            <KeadaanGagal1 judul="Hadiah belum bisa dimuat" keterangan="Periksa koneksi internet, lalu coba lagi." onCobaLagi={() => void hadiah.refetch()} />
          ) : aktif.length === 0 ? (
            <KeadaanKosong1 judul="Belum ada hadiah" keterangan="Hadiah dari komunitas dan Admin akan muncul di sini." />
          ) : (
            <>
              <p className="text-sm text-tinta-500">{aktif.length} hadiah aktif</p>
              {aktif.map((h) => (
                <KartuHadiah1 key={h.id} h={h} />
              ))}
            </>
          )}
        </div>
      </div>
    );
  }

  if (tampilan.t === 'form') {
    const awal = tampilan.id ? (semua.find((h) => h.id === tampilan.id) ?? null) : null;
    if (tampilan.id && !awal) {
      return <TanpaHakKelola1 judul="Ubah hadiah" keterangan="Hadiah tidak ditemukan. Kembali ke daftar lalu pilih lagi." onKembali={() => setTampilan({ t: 'daftar' })} />;
    }
    if (awal && !bolehKelola1(awal, komunitasId)) {
      return <TanpaHakKelola1 judul="Ubah hadiah" keterangan="Hadiah global atau buatan Admin hanya bisa diubah Admin." onKembali={() => setTampilan({ t: 'detail', id: awal.id })} />;
    }
    return (
      <FormHadiah1
        key={awal?.id ?? 'baru'}
        awal={awal}
        ditukar={awal ? (ditukarPer.get(awal.id) ?? 0) : 0}
        komunitasId={pengurus.komunitasId}
        komunitasName={pengurus.komunitasName}
        onKembali={() => setTampilan(awal ? { t: 'detail', id: awal.id } : { t: 'daftar' })}
        onSelesai={(id) => setTampilan(id ? { t: 'detail', id } : { t: 'daftar' })}
        muatUlang={async () => (await hadiah.refetch()).data?.find((h) => h.id === awal?.id)}
      />
    );
  }

  if (tampilan.t === 'detail' || tampilan.t === 'riwayat') {
    const h = semua.find((x) => x.id === tampilan.id);
    if (!h) {
      return hadiah.isLoading ? (
        <div>
          <AppBarDetail1 judul="Detail hadiah" onKembali={() => setTampilan({ t: 'daftar' })} />
          <div className="px-4">
            <MemuatBaris1 jumlah={3} tinggi={120} label="Memuat hadiah" />
          </div>
        </div>
      ) : (
        <TanpaHakKelola1 judul="Detail hadiah" keterangan="Hadiah tidak ditemukan atau sudah dihapus." onKembali={() => setTampilan({ t: 'daftar' })} />
      );
    }
    if (tampilan.t === 'riwayat') {
      const baris = penukaranSemua.filter((p) => p.reward.id === h.id).sort((a, b) => new Date(b.redeemedAt).getTime() - new Date(a.redeemedAt).getTime());
      return (
        <div className="pb-10">
          <AppBarDetail1 judul="Riwayat penukaran" onKembali={() => setTampilan({ t: 'detail', id: h.id })} />
          <div className="flex flex-col gap-3 px-4">
            <p className="text-base font-bold text-tinta-900">{h.name}</p>
            {penukaran.isLoading ? (
              <MemuatBaris1 jumlah={3} tinggi={188} label="Memuat riwayat" />
            ) : penukaran.isError ? (
              <KeadaanGagal1 judul="Riwayat belum bisa dimuat" keterangan="Periksa koneksi internet, lalu coba lagi." onCobaLagi={() => void penukaran.refetch()} />
            ) : baris.length === 0 ? (
              <KeadaanKosong1 judul="Belum pernah ditukar" keterangan="Penukaran hadiah ini dari warga komunitas Anda akan tampil di sini." />
            ) : (
              baris.map((p) => <KartuPermintaan1 key={p.id} p={p} onRincian={() => undefined} onTolak={() => undefined} onSerahkan={() => undefined} />)
            )}
          </div>
        </div>
      );
    }
    return <DetailHadiah1 h={h} ditukar={ditukarPer.get(h.id) ?? 0} bisaKelola={bolehKelola1(h, komunitasId)} onKembali={() => setTampilan({ t: 'daftar' })} onUbah={() => setTampilan({ t: 'form', id: h.id })} onRiwayat={() => setTampilan({ t: 'riwayat', id: h.id })} />;
  }

  return (
    <div className="pb-28">
      <AppBarDetail1 judul="Hadiah" onKembali={kembaliKeLainnya} />
      <div className="flex flex-col gap-3 px-4">
        <TabSub1 label="Hadiah" nilai={tab} pilihan={[{ id: 'katalog', label: `Katalog ${semua.length}` }, { id: 'permintaan', label: `Permintaan ${menunggu}` }]} onUbah={setTab} besar />
        {tab === 'katalog' ? (
          <>
            <div className="flex gap-2">
              <label className="relative min-w-0 flex-1">
                <span className="sr-only">Cari nama hadiah</span>
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-tinta-500" aria-hidden="true" />
                <input value={cari} onChange={(e) => setCari(e.target.value)} placeholder="Cari nama hadiah" disabled={hadiah.isLoading} className={cn(kelasIsian1, 'pl-11')} />
              </label>
              <Tombol1 varian="garis" className="h-12 w-auto shrink-0 px-5" disabled={hadiah.isLoading} aria-label={`Filter lingkup, sekarang ${opsiLingkup(pengurus?.komunitasName ?? 'Anda').find((o) => o.nilai === lingkup)?.judul}`} onClick={() => (setCalonLingkup(lingkup), setSheetLingkup(true))}>
                Lingkup
              </Tombol1>
            </div>
            <div className="flex gap-2 overflow-x-auto" role="group" aria-label="Status hadiah">
              {(
                [
                  ['semua', 'Semua'],
                  ['aktif', 'Aktif'],
                  ['nonaktif', 'Nonaktif'],
                  ['stok', 'Stok terendah']
                ] as const
              ).map(([id, label]) => (
                <Chip1 key={id} aktif={status === id} disabled={hadiah.isLoading} onClick={() => setStatus(id)}>
                  {label}
                </Chip1>
              ))}
            </div>
            {hadiah.isLoading ? (
              <div role="status" aria-busy="true" className="flex flex-col gap-3">
                <span className="sr-only">Memuat hadiah</span>
                <KerangkaKartu1 />
                <KerangkaKartu1 />
              </div>
            ) : hadiah.isError ? (
              <KeadaanGagal1 judul="Hadiah belum bisa dimuat" keterangan="Periksa koneksi internet, lalu coba lagi." onCobaLagi={() => void hadiah.refetch()} />
            ) : semua.length === 0 ? (
              <KeadaanKosong1 judul="Belum ada hadiah" keterangan="Tambahkan hadiah pertama untuk komunitas Anda. Warga menukar poin dengan hadiah yang diambil di komunitas." aksi={<Tombol1 className="h-12" onClick={() => setTampilan({ t: 'form' })}>Tambah hadiah</Tombol1>} />
            ) : tampil.length === 0 ? (
              <KeadaanKosong1 judul="Tidak ada hadiah yang cocok" keterangan="Ubah kata kunci atau filter, lalu coba lagi." />
            ) : (
              <>
                <p className="text-sm text-tinta-500">{tampil.length} hadiah</p>
                {tampil.map((h) => (
                  <KartuHadiah1 key={h.id} h={h} onBuka={() => setTampilan({ t: 'detail', id: h.id })} />
                ))}
              </>
            )}
          </>
        ) : (
          <TabPermintaan1 semua={penukaranSemua} memuat={penukaran.isLoading} gagal={penukaran.isError} onUlang={() => void penukaran.refetch()} />
        )}
      </div>
      {tab === 'katalog' ? (
        <AksiBawah1>
          <Tombol1 onClick={() => setTampilan({ t: 'form' })}>Tambah hadiah</Tombol1>
        </AksiBawah1>
      ) : null}

      <SheetBawah1 buka={sheetLingkup} onTutup={() => setSheetLingkup(false)} judul="Lingkup hadiah">
        <div role="radiogroup" aria-label="Lingkup hadiah" className="flex flex-col gap-2">
          {opsiLingkup(pengurus?.komunitasName ?? 'Anda').map((o) => {
            const aktif = calonLingkup === o.nilai;
            return (
              <button key={o.nilai} type="button" role="radio" aria-checked={aktif} onClick={() => setCalonLingkup(o.nilai)} className={cn('flex min-h-[64px] items-start gap-3 rounded-r1-16 border p-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700', aktif ? 'border-daun-600 bg-daun-100' : 'border-pasir-200 bg-kartu')}>
                <span aria-hidden="true" className={cn('mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2', aktif ? 'border-hutan-700' : 'border-tinta-500')}>
                  {aktif ? <span className="h-2.5 w-2.5 rounded-full bg-hutan-700" /> : null}
                </span>
                <span>
                  <span className="block text-base font-bold text-tinta-900">{o.judul}</span>
                  <span className="block text-sm text-tinta-700">{o.isi}</span>
                </span>
              </button>
            );
          })}
        </div>
        <Tombol1
          onClick={() => {
            setLingkup(calonLingkup);
            setSheetLingkup(false);
          }}
        >
          Terapkan
        </Tombol1>
      </SheetBawah1>
    </div>
  );
}
