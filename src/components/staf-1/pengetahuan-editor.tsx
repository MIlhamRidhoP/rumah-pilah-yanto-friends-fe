'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, Camera, Check, ChevronDown, ChevronUp, Info, Loader2, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { BolehJanganEditor, type BlokPengetahuan } from '@/components/pengetahuan/blok-boleh-jangan';
import { blockProblem, emptyBlock, fromContent, toContent, type EditorBlock } from '@/components/pengetahuan/block-editor';
import { KNOWLEDGE_KIND_LABEL } from '@/components/pengetahuan/labels';
import { Banner1, Chip1, KeadaanGagal1, MemuatBaris1, Tombol1 } from '@/components/pwa-1/elemen';
import { AksiBawah1, AppBarDetail1 } from '@/components/pwa-1/koreksi';
import { DialogKonfirmasi1, SheetBawah1 } from '@/components/pwa-1/sheet';
import type { AdminArticle, AdminArticleDetail } from '@/components/pengetahuan/article-editor';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import type { KnowledgeKind, KnowledgeStatus, KnowledgeVisibility, PaginatedData } from '@green-community/types';
import { periksaFoto } from '@/lib/foto';

/*
 * Penyunting konten Pengetahuan staf 1.0 (Pengurus 1.0 section 26): Langkah 1 Isi 126844, Langkah 2 Pengaturan terbit 128064, Tambah blok 127346,
 * blok dihapus Urungkan 135087, Buang perubahan 135182, pemilih kode jenis 135010, galat judul 127418, tanpa blok isi 127490, galat simpan 128151,
 * Menyimpan 128222, Terbitkan konfirmasi 125663 dan Publik 134371. Data dan payload SAMA dengan ArticleEditor lama:
 * GET /knowledge-hub/articles/:slug, POST /knowledge-hub/articles, PATCH /knowledge-hub/articles/:id, GET /waste-catalog, POST /media/upload.
 */

/** Isi dialog konfirmasi Terbitkan (frame 125663 Khusus anggota, 134371 Publik); dipakai juga oleh daftar kelola. */
export function isiKonfirmasiTerbit1(judul: string, visibilitas: KnowledgeVisibility): string {
  return visibilitas === 'PUBLIK'
    ? `${judul} akan tampil untuk semua orang, termasuk yang belum masuk aplikasi (visibilitas Publik).`
    : `${judul} akan tampil untuk anggota komunitas (visibilitas Khusus anggota).`;
}

const JENIS_PENGURUS: KnowledgeKind[] = ['ARTIKEL', 'PANDUAN', 'SOP'];

/** Nama jenis blok dan keterangannya di sheet Tambah blok (frame 127346). Blok Boleh dan Jangan menyusul keputusan pemilik 12 Des 2026. */
const JENIS_BLOK: { type: BlokPengetahuan['type']; nama: string; ket: string }[] = [
  { type: 'heading', nama: 'Judul bagian', ket: 'Judul tingkat 2 atau 3' },
  { type: 'paragraph', nama: 'Paragraf', ket: 'Teks biasa, sampai 5.000 karakter' },
  { type: 'bullets', nama: 'Daftar poin', ket: 'Sampai 50 butir' },
  { type: 'steps', nama: 'Langkah bernomor', ket: 'Urutan tindakan, sampai 50 langkah' },
  { type: 'note', nama: 'Catatan', ket: 'Sorotan atau peringatan singkat' },
  { type: 'link', nama: 'Tautan', ket: 'Teks tautan dan alamatnya' },
  { type: 'image', nama: 'Gambar', ket: 'Foto dari media sistem, dengan keterangan' },
  { type: 'dos_donts', nama: 'Boleh dan Jangan', ket: 'Dua kolom: yang boleh dan yang jangan' }
];
const NAMA_BLOK = Object.fromEntries(JENIS_BLOK.map((j) => [j.type, j.nama])) as Record<BlokPengetahuan['type'], string>;

const kelasKotak =
  'w-full rounded-r1-12 border-[1.5px] border-garis-kolom bg-kartu px-4 text-base text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700';

function IkonBlok({ type }: { type: BlokPengetahuan['type'] }) {
  const kelas = 'h-5 w-5';
  if (type === 'note') return <Info className={kelas} aria-hidden="true" />;
  if (type === 'link') return <ArrowUpRight className={kelas} aria-hidden="true" />;
  if (type === 'image') return <Camera className={kelas} aria-hidden="true" />;
  if (type === 'dos_donts') return <Check className={kelas} aria-hidden="true" />;
  const glyph = type === 'heading' ? 'H' : type === 'paragraph' ? 'Aa' : type === 'bullets' ? '•' : '1.';
  return (
    <span aria-hidden="true" className="text-sm font-bold leading-none">
      {glyph}
    </span>
  );
}

/** Teks isi blok: tinggi mengikuti isi, tanpa garis (blok dalam kartu putih, frame 126865). */
function TeksBlok({ nilai, onUbah, label, maks, placeholder }: { nilai: string; onUbah: (v: string) => void; label: string; maks?: number; placeholder?: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [nilai]);
  return (
    <textarea
      ref={ref}
      rows={1}
      aria-label={label}
      maxLength={maks}
      value={nilai}
      placeholder={placeholder}
      onChange={(e) => onUbah(e.target.value)}
      className="w-full resize-none bg-transparent py-1 text-base leading-[19px] text-tinta-900 placeholder:text-tinta-500 focus-visible:outline-none"
    />
  );
}

function Langkah({ no, nama }: { no: 1 | 2; nama: string }) {
  return (
    <div className="flex flex-col gap-2" role="group" aria-label={`Langkah ${no} dari 2, ${nama}`}>
      <p className="flex items-baseline gap-2 text-sm">
        <span className="font-semibold text-hutan-700">Langkah {no} dari 2</span>
        <span className="text-tinta-500">{nama}</span>
      </p>
      <div className="flex gap-1.5" aria-hidden="true">
        {[1, 2].map((i) => (
          <span key={i} className={cn('h-1.5 flex-1 rounded-[3px]', i <= no ? 'bg-daun-600' : 'bg-krem-200')} />
        ))}
      </div>
    </div>
  );
}

interface Props {
  article: AdminArticle | null;
  komunitasId: string;
  onClose: () => void;
  /** Isi awal saat dibuka dari "Tulis panduan" pada kode jenis yang belum punya panduan. */
  initialKind?: KnowledgeKind;
  initialCodes?: string[];
}

/** Pemuat detail: daftar tidak membawa isi penuh, jadi saat mengubah, isi dimuat dari detail (konten lama sudah dikembalikan server sebagai blok). */
export function PenyuntingPengetahuan1({ article, komunitasId, onClose, initialKind, initialCodes }: Props) {
  const api = useApi();
  const detail = useQuery({
    queryKey: ['admin-article-detail', article?.slug],
    queryFn: () => api<AdminArticleDetail>(`/knowledge-hub/articles/${encodeURIComponent(article?.slug ?? '')}`),
    enabled: !!article,
    retry: 1,
    gcTime: 0
  });
  if (!article) return <Formulir article={null} komunitasId={komunitasId} onClose={onClose} initialKind={initialKind} initialCodes={initialCodes} />;
  // Periksa `data` DULU: penyegaran latar yang gagal tidak boleh membuang form yang sedang diisi.
  if (detail.data) return <Formulir article={detail.data} komunitasId={komunitasId} onClose={onClose} />;
  return (
    <div>
      <AppBarDetail1 judul="Ubah konten" onKembali={onClose} />
      <div className="px-4">
        {detail.isError ? (
          <KeadaanGagal1 judul="Isi konten belum bisa dimuat" keterangan="Periksa koneksi internet, lalu coba lagi." onCobaLagi={() => void detail.refetch()} />
        ) : (
          <MemuatBaris1 jumlah={3} tinggi={100} label="Memuat isi konten" />
        )}
      </div>
    </div>
  );
}

function Formulir({ article, komunitasId, onClose, initialKind, initialCodes }: { article: AdminArticleDetail | null; komunitasId: string; onClose: () => void; initialKind?: KnowledgeKind; initialCodes?: string[] }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const [langkah, setLangkah] = useState<1 | 2>(1);
  const [judul, setJudul] = useState(article?.title ?? '');
  const [kind, setKind] = useState<KnowledgeKind>(article?.kind ?? initialKind ?? 'PANDUAN');
  const [visibilitas, setVisibilitas] = useState<KnowledgeVisibility>(article?.visibility ?? 'KHUSUS_ANGGOTA');
  const [tag, setTag] = useState((article?.tags ?? []).join(', '));
  const [kode, setKode] = useState<string[]>(article?.wasteTypes.map((w) => w.code) ?? initialCodes ?? []);
  // Konten lama (hanya `body`) sudah dikembalikan server sebagai blok paragraf di memori; baru menjadi `content` saat disimpan.
  const [blok, setBlok] = useState<EditorBlock[]>(() => fromContent(article?.content));
  const [dicoba, setDicoba] = useState(false);
  const [galatBE, setGalatBE] = useState<string | null>(null);
  const [sheetBlok, setSheetBlok] = useState(false);
  const [sheetKode, setSheetKode] = useState(false);
  const [dialogBuang, setDialogBuang] = useState(false);
  const [dialogTerbit, setDialogTerbit] = useState(false);
  const [terhapus, setTerhapus] = useState<{ blok: EditorBlock; indeks: number } | null>(null);
  const [galatUnggah, setGalatUnggah] = useState<string | null>(null);
  const [mengunggah, setMengunggah] = useState<string | null>(null);
  const berkas = useRef<HTMLInputElement>(null);
  const targetUnggah = useRef<string | null>(null);
  const terakhir = useRef<KnowledgeStatus | undefined>(undefined);

  const katalog = useQuery({
    queryKey: ['editor-katalog', komunitasId],
    queryFn: () => api<PaginatedData<{ sku: string; name: string }>>('/waste-catalog', { query: { komunitasId: komunitasId || undefined, pageSize: 200 } }),
    retry: 1
  });
  const namaKode = useMemo(() => {
    const peta = new Map<string, string>();
    for (const w of article?.wasteTypes ?? []) peta.set(w.code, w.name);
    for (const i of katalog.data?.items ?? []) peta.set(i.sku, i.name);
    return peta;
  }, [article, katalog.data]);

  // Perubahan belum disimpan: bandingkan dengan keadaan awal (Buang perubahan konfirmasi, frame 135182).
  const awal = useRef<string | null>(null);
  const kini = JSON.stringify({ judul, kind, visibilitas, tag, kode, isi: toContent(blok) });
  if (awal.current === null) awal.current = kini;
  const kotor = kini !== awal.current;

  // Toast Urungkan hilang sendiri setelah 6 detik (frame 135087).
  useEffect(() => {
    if (!terhapus) return;
    const t = setTimeout(() => setTerhapus(null), 6000);
    return () => clearTimeout(t);
  }, [terhapus]);

  const galatJudul = !judul.trim();
  const tanpaBlok = blok.length === 0;
  const blokBermasalah = blok.some((b) => blockProblem(b));

  const simpan = useMutation({
    // `undefined` = pertahankan status yang ada (menyimpan perubahan tidak boleh diam-diam menarik konten tayang atau mengeluarkannya dari arsip).
    mutationFn: (status: KnowledgeStatus | undefined) => {
      const body = {
        title: judul.trim(),
        summary: article?.summary ?? '',
        kind,
        visibility: visibilitas,
        komunitasId,
        wasteCodes: kode,
        tags: tag
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        content: toContent(blok),
        status
      };
      return article ? api(`/knowledge-hub/articles/${article.id}`, { method: 'PATCH', body }) : api('/knowledge-hub/articles', { method: 'POST', body });
    },
    onSuccess: (_d, status) => {
      for (const key of ['admin-articles', 'admin-article-detail', 'pengurus-articles', 'missing-guide-codes', 'knowledge-list', 'knowledge-article', 'knowledge-guide-codes']) {
        void queryClient.invalidateQueries({ queryKey: [key] });
      }
      toast.success(status === 'TAYANG' ? 'Konten diterbitkan' : status === 'DRAFT' ? 'Konten disimpan sebagai draf' : 'Perubahan disimpan');
      onClose();
    },
    onError: (e) => {
      setDialogTerbit(false);
      setGalatBE(e instanceof ApiError && e.message ? e.message : 'Konten belum bisa disimpan. Coba lagi.');
    }
  });

  async function unggah(file: File) {
    const key = targetUnggah.current;
    if (!key) return;
    setGalatUnggah(null);
    const salah = periksaFoto(file);
    if (salah) {
      setGalatUnggah(salah);
      if (berkas.current) berkas.current.value = '';
      return;
    }
    setMengunggah(key);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', 'knowledge-hub');
      const { url } = await api<{ url: string }>('/media/upload', { method: 'POST', body: formData });
      ubah(key, { url } as Partial<EditorBlock>);
    } catch {
      setGalatUnggah('Gambar gagal diunggah. Pastikan berkas JPG, PNG, GIF, atau WebP maksimal 10 MB.');
    } finally {
      setMengunggah(null);
      if (berkas.current) berkas.current.value = '';
    }
  }

  const ubah = (key: string, patch: Partial<EditorBlock>) => setBlok((b) => b.map((x) => (x.key === key ? ({ ...x, ...patch } as EditorBlock) : x)));
  const geser = (i: number, d: number) =>
    setBlok((b) => {
      const t = i + d;
      if (t < 0 || t >= b.length) return b;
      const n = [...b];
      [n[i], n[t]] = [n[t], n[i]];
      return n;
    });
  const hapusBlok = (i: number) => {
    setTerhapus({ blok: blok[i], indeks: i });
    setBlok((b) => b.filter((_, k) => k !== i));
  };
  const urungkan = () => {
    if (!terhapus) return;
    const t = terhapus;
    setBlok((b) => {
      const n = [...b];
      n.splice(Math.min(t.indeks, n.length), 0, t.blok);
      return n;
    });
    setTerhapus(null);
  };

  const statusSimpan: KnowledgeStatus | undefined = article ? undefined : 'DRAFT';
  const labelSimpan = !article || article.status === 'DRAFT' ? 'Simpan draf' : 'Simpan perubahan';
  const bisaTerbit = !article || article.status !== 'TAYANG';

  function kirim(status: KnowledgeStatus | undefined) {
    terakhir.current = status;
    setGalatBE(null);
    simpan.mutate(status);
  }
  /** Judul wajib, minimal satu blok, dan setiap blok lengkap (BE menolak selain itu). */
  function siapSimpan(): boolean {
    setDicoba(true);
    if (galatJudul || tanpaBlok || blokBermasalah) {
      setLangkah(1);
      return false;
    }
    return true;
  }
  function tekanSimpan() {
    if (siapSimpan()) kirim(statusSimpan);
  }
  function lanjut() {
    if (siapSimpan()) setLangkah(2);
  }
  function kembaliAppBar() {
    if (kotor) setDialogBuang(true);
    else onClose();
  }

  const sibuk = simpan.isPending;
  const tampilJudulGalat = dicoba && galatJudul;

  return (
    <div className="pb-44">
      <AppBarDetail1 judul={article ? 'Ubah konten' : 'Tulis konten'} onKembali={kembaliAppBar} />
      <div className="flex flex-col gap-3.5 px-4 pb-3 pt-1">
        <Langkah no={langkah} nama={langkah === 1 ? 'Isi' : 'Pengaturan terbit'} />

        {galatBE ? (
          <div className="flex flex-col gap-2.5">
            <Banner1 varian="galat" role="alert">
              {galatBE}
            </Banner1>
            <Tombol1 varian="garis" disabled={sibuk} onClick={() => kirim(terakhir.current)}>
              Coba lagi
            </Tombol1>
          </div>
        ) : null}

        {langkah === 1 ? (
          <>
            {dicoba && tanpaBlok ? (
              <Banner1 varian="galat" judul="Belum bisa diterbitkan">
                Konten wajib memiliki minimal satu blok isi sebelum ditayangkan.
              </Banner1>
            ) : null}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="pe-judul" className="text-sm font-bold text-tinta-900">
                Judul
              </label>
              <input
                id="pe-judul"
                maxLength={200}
                value={judul}
                placeholder="Tulis judul konten"
                aria-invalid={tampilJudulGalat || undefined}
                aria-describedby={tampilJudulGalat ? 'pe-judul-galat' : undefined}
                onChange={(e) => setJudul(e.target.value)}
                className={cn(kelasKotak, 'h-[52px] rounded-r1-16', tampilJudulGalat && 'border-bahaya-600 bg-bahaya-50')}
              />
              {tampilJudulGalat ? (
                <p id="pe-judul-galat" role="alert" className="text-sm font-bold text-bahaya-600">
                  Judul wajib diisi
                </p>
              ) : null}
            </div>

            <p className="text-sm font-bold text-tinta-900">Isi ({blok.length} blok)</p>
            <input
              ref={berkas}
              type="file"
              accept="image/jpeg,image/png,image/gif,image/webp"
              className="sr-only"
              aria-label="Pilih berkas gambar"
              tabIndex={-1}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void unggah(f);
              }}
            />
            {blok.length === 0 ? (
              <div className="flex flex-col items-center gap-1 rounded-r1-16 border-[1.5px] border-dashed border-pasir-200 px-4 py-5 text-center">
                <p className="text-base font-bold text-tinta-900">Belum ada blok isi</p>
                <p className="text-sm text-tinta-500">Tambahkan minimal satu blok sebelum menerbitkan.</p>
              </div>
            ) : null}
            {blok.map((b, i) => {
              const masalah = dicoba ? blockProblem(b) : null;
              return (
                <section key={b.key} aria-label={`Blok ${i + 1}, ${NAMA_BLOK[b.type]}`} data-testid={`blok-${i}`} className="flex flex-col gap-1 rounded-r1-16 border-[1.5px] border-pasir-200 bg-kartu pb-3.5 pl-4 pr-2 pt-1">
                  <div className="flex items-center gap-2">
                    <h2 className="min-w-0 flex-1 truncate text-sm font-bold text-hutan-700">{NAMA_BLOK[b.type]}</h2>
                    <button type="button" aria-label={`Naikkan blok ${i + 1}`} disabled={i === 0} onClick={() => geser(i, -1)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-tinta-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 disabled:text-pasir-200">
                      <ChevronUp className="h-6 w-6" aria-hidden="true" />
                    </button>
                    <button type="button" aria-label={`Turunkan blok ${i + 1}`} disabled={i === blok.length - 1} onClick={() => geser(i, 1)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-tinta-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 disabled:text-pasir-200">
                      <ChevronDown className="h-6 w-6" aria-hidden="true" />
                    </button>
                    <button type="button" aria-label={`Hapus blok ${i + 1}`} onClick={() => hapusBlok(i)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-tinta-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700">
                      <Trash2 className="h-6 w-6" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="pr-2">
                    {b.type === 'heading' ? (
                      <div className="flex flex-col gap-2">
                        <select aria-label="Tingkat judul" value={b.level} onChange={(e) => ubah(b.key, { level: Number(e.target.value) as 2 | 3 } as Partial<EditorBlock>)} className={cn(kelasKotak, 'h-11 px-3 text-sm')}>
                          <option value={2}>Judul besar (H2)</option>
                          <option value={3}>Judul kecil (H3)</option>
                        </select>
                        <TeksBlok label="Teks judul bagian" maks={200} nilai={b.text} onUbah={(v) => ubah(b.key, { text: v } as Partial<EditorBlock>)} placeholder="Tulis judul bagian" />
                      </div>
                    ) : null}
                    {b.type === 'paragraph' || b.type === 'note' ? (
                      <TeksBlok label={b.type === 'note' ? 'Teks catatan' : 'Teks paragraf'} maks={b.type === 'note' ? 1000 : 5000} nilai={b.text} onUbah={(v) => ubah(b.key, { text: v } as Partial<EditorBlock>)} placeholder={b.type === 'note' ? 'Tulis catatan singkat' : 'Tulis paragraf'} />
                    ) : null}
                    {b.type === 'bullets' || b.type === 'steps' ? (
                      <>
                        <TeksBlok label={b.type === 'steps' ? 'Langkah bernomor' : 'Daftar poin'} nilai={b.items.join('\n')} onUbah={(v) => ubah(b.key, { items: v.split('\n').slice(0, 50) } as Partial<EditorBlock>)} placeholder={b.type === 'steps' ? 'Satu langkah per baris' : 'Satu butir per baris'} />
                        <p className="text-sm text-tinta-500">{b.type === 'steps' ? 'Satu langkah per baris.' : 'Satu butir per baris.'}</p>
                      </>
                    ) : null}
                    {b.type === 'dos_donts' ? <BolehJanganEditor blockKey={b.key} boleh={b.boleh} jangan={b.jangan} onUbah={(patch) => ubah(b.key, patch as Partial<EditorBlock>)} /> : null}
                    {b.type === 'link' ? (
                      <div className="flex flex-col gap-2">
                        <input aria-label="Alamat tautan (http:// atau https://)" inputMode="url" maxLength={2000} value={b.url} placeholder="https://" onChange={(e) => ubah(b.key, { url: e.target.value } as Partial<EditorBlock>)} className={cn(kelasKotak, 'h-12')} />
                        <input aria-label="Teks tautan" maxLength={200} value={b.label} placeholder="Teks tautan" onChange={(e) => ubah(b.key, { label: e.target.value } as Partial<EditorBlock>)} className={cn(kelasKotak, 'h-12')} />
                      </div>
                    ) : null}
                    {b.type === 'image' ? (
                      <div className="flex flex-col gap-2">
                        {b.url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={b.url} alt={b.alt || 'Pratinjau gambar'} className="max-h-48 rounded-r1-12 object-contain" />
                        ) : null}
                        <Tombol1
                          varian="garis"
                          disabled={mengunggah === b.key}
                          onClick={() => {
                            targetUnggah.current = b.key;
                            berkas.current?.click();
                          }}
                        >
                          {mengunggah === b.key ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Camera className="h-4 w-4" aria-hidden="true" />}
                          {mengunggah === b.key ? 'Mengunggah...' : b.url ? 'Ganti gambar' : 'Unggah gambar'}
                        </Tombol1>
                        <input aria-label="Teks alternatif gambar (wajib, untuk pembaca layar)" maxLength={300} value={b.alt} placeholder="Teks alternatif (wajib)" onChange={(e) => ubah(b.key, { alt: e.target.value } as Partial<EditorBlock>)} className={cn(kelasKotak, 'h-12')} />
                        <input aria-label="Keterangan gambar (opsional)" maxLength={300} value={b.caption ?? ''} placeholder="Keterangan (opsional)" onChange={(e) => ubah(b.key, { caption: e.target.value } as Partial<EditorBlock>)} className={cn(kelasKotak, 'h-12')} />
                      </div>
                    ) : null}
                    {masalah ? (
                      <p role="alert" className="mt-1 text-sm font-bold text-bahaya-600">
                        {masalah}
                      </p>
                    ) : null}
                  </div>
                </section>
              );
            })}
            {galatUnggah ? (
              <p role="alert" className="text-sm font-bold text-bahaya-600">
                {galatUnggah}
              </p>
            ) : null}
            <Tombol1 varian="garis" disabled={blok.length >= 100} onClick={() => setSheetBlok(true)}>
              Tambah blok
            </Tombol1>
          </>
        ) : (
          <>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-bold text-tinta-900">Jenis konten</legend>
              <div className="flex flex-wrap gap-2">
                {JENIS_PENGURUS.map((k) => (
                  <Chip1 key={k} aktif={kind === k} onClick={() => setKind(k)}>
                    {KNOWLEDGE_KIND_LABEL[k]}
                  </Chip1>
                ))}
              </div>
              <p className="text-sm text-tinta-500">FAQ hanya dikelola Admin pusat.</p>
            </fieldset>

            <div role="radiogroup" aria-label="Siapa yang boleh membaca" className="flex flex-col gap-2.5">
              <p className="text-sm font-bold text-tinta-900">Siapa yang boleh membaca</p>
              {(
                [
                  { v: 'KHUSUS_ANGGOTA', nama: 'Khusus anggota', ket: 'Hanya anggota yang sudah masuk aplikasi' },
                  { v: 'PUBLIK', nama: 'Publik', ket: 'Siapa pun bisa membaca di situs, tanpa masuk' }
                ] as { v: KnowledgeVisibility; nama: string; ket: string }[]
              ).map((o) => {
                const aktif = visibilitas === o.v;
                return (
                  <button
                    key={o.v}
                    type="button"
                    role="radio"
                    aria-checked={aktif}
                    onClick={() => setVisibilitas(o.v)}
                    className={cn('flex min-h-[44px] items-center gap-3 rounded-r1-16 p-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700', aktif ? 'border-2 border-daun-600 bg-daun-100' : 'border-[1.5px] border-pasir-200 bg-kartu')}
                  >
                    <span aria-hidden="true" className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-full', aktif ? 'bg-kartu' : 'border-2 border-tinta-500')}>
                      {aktif ? <span className="h-3 w-3 rounded-full bg-hutan-700" /> : null}
                    </span>
                    <span className="flex min-w-0 flex-col">
                      <span className="text-base font-bold text-tinta-900">{o.nama}</span>
                      <span className="text-sm text-tinta-500">{o.ket}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="pe-tag" className="text-sm font-bold text-tinta-900">
                Tag (dipisah koma)
              </label>
              <input id="pe-tag" value={tag} placeholder="pilah, dapur, organik" onChange={(e) => setTag(e.target.value)} className={cn(kelasKotak, 'h-[52px] rounded-r1-16')} />
            </div>

            <div className="flex flex-col gap-2">
              <p className="text-sm font-bold text-tinta-900">Terkait jenis sampah (opsional)</p>
              {kode.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {kode.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-label={`Lepas kode ${c}`}
                      onClick={() => setKode((p) => p.filter((x) => x !== c))}
                      className="inline-flex h-11 items-center gap-1.5 rounded-full bg-hutan-700 px-3.5 text-sm font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700 focus-visible:ring-offset-2"
                    >
                      {c} {namaKode.get(c) ?? ''}
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              ) : null}
              <Tombol1 varian="garis" onClick={() => setSheetKode(true)}>
                Tambah kode jenis
              </Tombol1>
            </div>

            <div className="flex flex-col gap-2">
              <p className="text-sm font-bold text-tinta-900">Sampul</p>
              <div className="relative flex h-[120px] items-start overflow-hidden rounded-r1-16 bg-limau-100 p-3" role="img" aria-label="Sampul: ilustrasi bawaan jenis konten">
                <span className="text-sm font-bold text-hutan-900">Ilustrasi bawaan jenis konten</span>
                <span aria-hidden="true" className="absolute right-3 top-3 h-8 w-8 rounded-full bg-limau-400" />
                <span aria-hidden="true" className="absolute -left-6 top-[72px] h-24 w-56 rounded-[50%] bg-hutan-900" />
                <span aria-hidden="true" className="absolute left-20 top-[62px] h-24 w-72 rounded-[50%] bg-daun-600" />
              </div>
            </div>
          </>
        )}
      </div>

      {terhapus ? (
        <div role="status" className="fixed inset-x-0 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-40 mx-auto flex h-14 w-[calc(100%-2rem)] max-w-[358px] items-center gap-2 rounded-r1-16 bg-hutan-900 py-1 pl-4 pr-1 shadow-r1-toast">
          <span className="min-w-0 flex-1 truncate text-sm text-krem-50">Blok {NAMA_BLOK[terhapus.blok.type]} dihapus</span>
          <button type="button" onClick={urungkan} className="flex h-11 min-w-[96px] items-center justify-center rounded-r1-12 text-sm font-bold text-limau-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-limau-400">
            Urungkan
          </button>
        </div>
      ) : null}

      <AksiBawah1>
        {langkah === 1 ? (
          <>
            <Tombol1 varian="garis" className="h-12 flex-1 px-4" disabled={sibuk} onClick={tekanSimpan}>
              {sibuk ? 'Menyimpan...' : labelSimpan}
            </Tombol1>
            <Tombol1 className="h-12 flex-1 px-4" disabled={sibuk} onClick={lanjut}>
              Lanjut
            </Tombol1>
          </>
        ) : (
          <div className="flex w-full flex-col gap-1">
            <div className="flex gap-2.5">
              <Tombol1 varian="garis" className="h-12 flex-1 px-4" disabled={sibuk} onClick={() => setLangkah(1)}>
                Kembali
              </Tombol1>
              {bisaTerbit ? (
                <Tombol1 className="h-12 flex-1 px-4" disabled={sibuk} onClick={() => (siapSimpan() ? setDialogTerbit(true) : undefined)}>
                  {sibuk ? 'Menyimpan...' : 'Terbitkan'}
                </Tombol1>
              ) : (
                <Tombol1 className="h-12 flex-1 px-4" disabled={sibuk} onClick={tekanSimpan}>
                  {sibuk ? 'Menyimpan...' : 'Simpan perubahan'}
                </Tombol1>
              )}
            </div>
            {bisaTerbit ? (
              <Tombol1 varian="teks" disabled={sibuk} onClick={tekanSimpan}>
                {labelSimpan}
              </Tombol1>
            ) : null}
          </div>
        )}
      </AksiBawah1>

      <SheetBawah1 buka={sheetBlok} onTutup={() => setSheetBlok(false)} judul="Tambah blok" deskripsi="Pilih jenis blok untuk bagian isi berikutnya">
        <div className="flex flex-col gap-2">
          {JENIS_BLOK.map((j) => (
            <button
              key={j.type}
              type="button"
              onClick={() => {
                setBlok((b) => [...b, emptyBlock(j.type)]);
                setSheetBlok(false);
              }}
              className="flex min-h-[44px] items-center gap-3 rounded-r1-16 border-[1.5px] border-pasir-200 bg-kartu p-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-daun-100 text-hutan-700">
                <IkonBlok type={j.type} />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-bold text-tinta-900">{j.nama}</span>
                <span className="text-xs text-tinta-500">{j.ket}</span>
              </span>
            </button>
          ))}
          <Tombol1 varian="garis" onClick={() => setSheetBlok(false)}>
            Tutup
          </Tombol1>
        </div>
      </SheetBawah1>

      <SheetBawah1 buka={sheetKode} onTutup={() => setSheetKode(false)} judul="Kode jenis sampah" deskripsi="Pilih jenis yang dibahas konten ini">
        <div className="flex flex-col gap-2">
          {katalog.isError ? (
            <p role="alert" className="text-sm font-bold text-bahaya-600">
              Katalog belum bisa dimuat.
            </p>
          ) : null}
          {katalog.isLoading ? <p className="text-sm text-tinta-500">Memuat katalog...</p> : null}
          {(katalog.data?.items ?? []).map((item) => {
            const aktif = kode.includes(item.sku);
            return (
              <button
                key={item.sku}
                type="button"
                aria-pressed={aktif}
                onClick={() => setKode((p) => (p.includes(item.sku) ? p.filter((x) => x !== item.sku) : [...p, item.sku]))}
                className={cn('flex min-h-[44px] items-center gap-3 rounded-r1-16 p-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700', aktif ? 'border-2 border-daun-600 bg-daun-100' : 'border-[1.5px] border-pasir-200 bg-kartu')}
              >
                <span className="rounded-r1-12 bg-krem-200 px-2 py-1 text-sm font-bold text-tinta-900">{item.sku}</span>
                <span className="min-w-0 flex-1 truncate text-base text-tinta-900">{item.name}</span>
                {aktif ? <Check className="h-6 w-6 shrink-0 text-tinta-900" aria-hidden="true" /> : null}
              </button>
            );
          })}
          <Tombol1 varian="garis" onClick={() => setSheetKode(false)}>
            Tutup
          </Tombol1>
        </div>
      </SheetBawah1>

      <DialogKonfirmasi1
        buka={dialogBuang}
        onTutup={() => setDialogBuang(false)}
        judul="Buang perubahan?"
        isi="Perubahan pada konten ini belum disimpan dan akan hilang."
        labelBatal="Tetap menulis"
        labelYa="Buang"
        sejajar
        aksiBahaya
        onYa={() => {
          setDialogBuang(false);
          onClose();
        }}
      />
      <DialogKonfirmasi1
        buka={dialogTerbit}
        onTutup={() => setDialogTerbit(false)}
        judul="Terbitkan konten ini?"
        isi={isiKonfirmasiTerbit1(judul.trim(), visibilitas)}
        labelBatal="Batal"
        labelYa="Ya, terbitkan"
        sejajar
        sibuk={sibuk}
        onYa={() => kirim('TAYANG')}
      />
    </div>
  );
}
