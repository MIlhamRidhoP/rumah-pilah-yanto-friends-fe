'use client';

import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { KnowledgeKind, KnowledgeStatus, KnowledgeVisibility, PaginatedData } from '@green-community/types';
import { useApi } from '@/hooks/use-api';
import { cn } from '@/lib/utils';
import { AreaIsian, DialogFormulir, DialogInformasi, Isian, KolomIsian, KotakDampak, Lencana, PilihanIsian, Tombol, tampilkanToastBerhasil } from '@/components/admin-1';
import { BlockEditor, blockProblem, fromContent, toContent, type EditorBlock } from '@/components/pengetahuan/block-editor';
import { BlockRenderer } from '@/components/pengetahuan/block-renderer';
import type { AdminArticle, AdminArticleDetail } from '@/components/pengetahuan/article-editor';
import { KNOWLEDGE_KINDS, KNOWLEDGE_KIND_LABEL } from '@/components/pengetahuan/labels';
import { Segmen } from '../hadiah/segmen';
import { LABEL_AKSES, LABEL_STATUS, muatUlangKonten, pesanGalat, URUTAN_AKSES, URUTAN_STATUS, VARIAN_STATUS, type KomunitasOpsi } from './data';

export interface AwalKonten {
  kind?: KnowledgeKind;
  codes?: string[];
}

/** Detail untuk editor: GET /knowledge-hub/articles/:slug (isi penuh). Daftar admin tidak membawa isi penuh. */
export function useDetailKonten(slug: string | undefined) {
  const api = useApi();
  return useQuery({
    queryKey: ['admin-article-detail', slug],
    queryFn: () => api<AdminArticleDetail>(`/knowledge-hub/articles/${encodeURIComponent(slug ?? '')}`),
    enabled: !!slug,
    retry: 1,
    gcTime: 0
  });
}

function MemuatDetail({ judul, query, onTutup }: { judul: string; query: ReturnType<typeof useDetailKonten>; onTutup: () => void }) {
  return (
    <DialogInformasi buka onBukaBerubah={(b) => !b && onTutup()} judul={judul} labelTutup="Batal">
      {query.isError ? (
        <div role="alert" className="flex flex-col items-center gap-3 py-4 text-center">
          <p className="text-sm text-tinta-700">{pesanGalat(query.error, 'Isi konten belum bisa dimuat.')}</p>
          <Tombol varian="sekunder" onClick={() => void query.refetch()}>
            Coba lagi
          </Tombol>
        </div>
      ) : (
        <p role="status" className="py-6 text-center text-sm text-tinta-700">
          Memuat isi konten…
        </p>
      )}
    </DialogInformasi>
  );
}

/**
 * Dialog Tulis konten pusat (node 178788), Ubah konten (180598), dan Tambah FAQ (184770). `artikel` kosong = baru.
 * `faq` = varian Tambah FAQ: pertanyaan, jawaban, akses, status (jenis FAQ dan pemilik pusat tetap).
 */
export function DialogKonten({ artikel, faq, awal, hanyaKomunitas, onTutup }: { artikel: AdminArticle | null; faq?: boolean; awal?: AwalKonten; /** Admin Wilayah: konten baru wajib milik komunitas di wilayahnya, bukan pusat. */ hanyaKomunitas?: boolean; onTutup: () => void }) {
  const detail = useDetailKonten(artikel?.slug);
  if (!artikel) return <FormKonten detail={null} faq={faq} awal={awal} hanyaKomunitas={hanyaKomunitas} onTutup={onTutup} />;
  // `data` diperiksa dulu: penyegaran latar yang gagal tidak boleh membuang isian yang sedang diketik.
  if (detail.data) return <FormKonten detail={detail.data} faq={faq || detail.data.kind === 'FAQ'} onTutup={onTutup} />;
  return <MemuatDetail judul={faq ? 'Ubah FAQ' : 'Ubah konten'} query={detail} onTutup={onTutup} />;
}

function FormKonten({ detail, faq, awal, hanyaKomunitas, onTutup }: { detail: AdminArticleDetail | null; faq?: boolean; awal?: AwalKonten; hanyaKomunitas?: boolean; onTutup: () => void }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const baru = !detail;
  const [judul, setJudul] = React.useState(detail?.title ?? '');
  const [ringkasan, setRingkasan] = React.useState(detail?.summary ?? '');
  const [jenis, setJenis] = React.useState<KnowledgeKind>(faq ? 'FAQ' : (detail?.kind ?? awal?.kind ?? 'ARTIKEL'));
  const [akses, setAkses] = React.useState<KnowledgeVisibility>(detail?.visibility ?? (faq ? 'PUBLIK' : 'KHUSUS_ANGGOTA'));
  const [status, setStatus] = React.useState<KnowledgeStatus>(detail?.status ?? 'DRAFT');
  const [pemilik, setPemilik] = React.useState(detail?.komunitasId ?? '');
  const [tag, setTag] = React.useState((detail?.tags ?? []).join(', '));
  const [kode, setKode] = React.useState<string[]>(detail?.wasteTypes.map((w) => w.code) ?? awal?.codes ?? []);
  const [blok, setBlok] = React.useState<EditorBlock[]>(() => fromContent(detail?.content));
  const [pratinjau, setPratinjau] = React.useState(false);
  const [galat, setGalat] = React.useState<string | undefined>();

  const komunitas = useQuery({
    queryKey: ['editor-komunitas'],
    queryFn: () => api<PaginatedData<KomunitasOpsi>>('/komunitas', { query: { pageSize: 100 } }),
    enabled: !faq,
    retry: 1
  });
  const katalog = useQuery({
    queryKey: ['editor-katalog', 'acuan'],
    queryFn: () => api<PaginatedData<{ sku: string; name: string }>>('/waste-catalog', { query: { pageSize: 200 } }),
    enabled: !faq,
    retry: 1
  });

  async function unggah(file: File): Promise<string> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('folder', 'knowledge-hub');
    return (await api<{ url: string }>('/media/upload', { method: 'POST', body: formData })).url;
  }

  const masalah = React.useMemo(() => {
    const daftar: string[] = [];
    if (hanyaKomunitas && !pemilik) daftar.push('Komunitas pemilik wajib dipilih');
    if (!judul.trim()) daftar.push(faq ? 'Pertanyaan wajib diisi' : 'Judul wajib diisi');
    if (blok.length === 0) daftar.push(faq ? 'Tulis jawaban minimal satu blok' : 'Tambahkan minimal satu blok isi');
    blok.forEach((b, i) => {
      const p = blockProblem(b);
      if (p) daftar.push(`Blok ${i + 1}: ${p}`);
    });
    return daftar;
  }, [judul, blok, faq, hanyaKomunitas, pemilik]);

  const simpan = useMutation({
    mutationFn: () => {
      const body = {
        title: judul.trim(),
        summary: faq ? (detail?.summary ?? '') : ringkasan.trim(),
        kind: jenis,
        visibility: akses,
        komunitasId: faq ? '' : pemilik, // '' = milik pusat
        wasteCodes: faq ? [] : kode,
        tags: faq
          ? (detail?.tags ?? [])
          : tag
              .split(',')
              .map((t) => t.trim())
              .filter(Boolean),
        content: toContent(blok),
        // Menyimpan perubahan tanpa mengubah status tidak boleh diam-diam menarik konten tayang atau mengeluarkannya dari arsip.
        status: baru || status !== detail.status ? status : undefined
      };
      return detail ? api(`/knowledge-hub/articles/${detail.id}`, { method: 'PATCH', body }) : api('/knowledge-hub/articles', { method: 'POST', body });
    },
    onSuccess: () => {
      muatUlangKonten(queryClient);
      tampilkanToastBerhasil(status === 'TAYANG' ? 'Konten ditayangkan' : baru && status === 'DRAFT' ? 'Konten disimpan sebagai draf' : 'Konten disimpan', 'Tercatat di jejak audit.');
      onTutup();
    },
    onError: (err) => setGalat(pesanGalat(err, 'Gagal menyimpan konten.'))
  });

  const judulDialog = faq ? (baru ? 'Tambah FAQ' : 'Ubah FAQ') : baru ? (hanyaKomunitas ? 'Tulis konten komunitas' : 'Tulis konten pusat') : 'Ubah konten';
  const objek = faq ? 'FAQ pusat' : baru ? (hanyaKomunitas ? 'Konten baru milik komunitas di wilayah Anda' : 'Konten baru milik pusat') : detail.title;
  const komunitasTersedia = (komunitas.data?.items ?? []).filter((k) => k.verificationStatus === 'APPROVED' || k.id === pemilik);
  const jenisPilihan = KNOWLEDGE_KINDS.filter((k) => !hanyaKomunitas || k !== 'FAQ').map((k) => ({ id: k, label: KNOWLEDGE_KIND_LABEL[k] }));
  const akan_diarsipkan = status === 'ARSIP' && detail?.status === 'TAYANG';

  return (
    <DialogFormulir
      buka
      lebar
      onBukaBerubah={(b) => !b && onTutup()}
      judul={judulDialog}
      objek={objek}
      labelSimpan={faq ? 'Simpan FAQ' : baru ? 'Simpan konten' : 'Simpan perubahan'}
      onSimpan={() => simpan.mutate()}
      simpanNonaktif={masalah.length > 0}
      sedangMemproses={simpan.isPending}
      galat={galat}
      aksiKiri={
        <Tombol varian="sekunder" aria-pressed={pratinjau} onClick={() => setPratinjau((p) => !p)}>
          {pratinjau ? 'Kembali ke isian' : 'Pratinjau'}
        </Tombol>
      }
    >
      {pratinjau ? (
        <div className="rounded-r1-12 bg-krem-50 p-4" aria-label="Pratinjau konten">
          <p className="mb-1 text-xs font-bold uppercase text-tinta-700">{KNOWLEDGE_KIND_LABEL[jenis]}</p>
          <h3 className="mb-2 text-base font-bold text-hutan-900">{judul || 'Tanpa judul'}</h3>
          {!faq && ringkasan ? <p className="mb-3 text-sm text-tinta-700">{ringkasan}</p> : null}
          <BlockRenderer content={toContent(blok)} />
        </div>
      ) : (
        <>
          {faq ? null : (
            <Isian id="konten-pemilik" label={hanyaKomunitas ? 'Pemilik (wajib)' : 'Pemilik (opsional)'}>
              <PilihanIsian id="konten-pemilik" value={pemilik} onChange={(e) => setPemilik(e.target.value)}>
                <option value="">{hanyaKomunitas ? 'Pilih komunitas' : 'Pusat (semua komunitas)'}</option>
                {komunitasTersedia.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.name}
                  </option>
                ))}
              </PilihanIsian>
            </Isian>
          )}
          <Isian id="konten-judul" label={faq ? 'Pertanyaan (wajib)' : 'Judul (wajib)'}>
            <KolomIsian id="konten-judul" maxLength={200} value={judul} onChange={(e) => setJudul(e.target.value)} placeholder={faq ? 'Contoh: Kapan jadwal setor berikutnya?' : 'Judul konten'} />
          </Isian>
          {faq ? null : (
            <>
              <div className="flex flex-col gap-1">
                <span id="konten-jenis-label" className="text-xs font-semibold text-tinta-700">
                  Jenis
                </span>
                <Segmen label="Jenis konten" peran="radio" opsi={jenisPilihan} nilai={jenis} onUbah={(id) => setJenis(id as KnowledgeKind)} />
              </div>
              <Isian id="konten-ringkasan" label="Ringkasan (opsional, tampil di daftar dan pencarian)">
                <AreaIsian id="konten-ringkasan" maxLength={500} value={ringkasan} onChange={(e) => setRingkasan(e.target.value)} className="min-h-[64px]" placeholder="Ringkasan singkat" />
              </Isian>
              <Isian id="konten-tag" label="Tag (opsional)" bantuan="Pisahkan dengan koma.">
                <KolomIsian id="konten-tag" value={tag} onChange={(e) => setTag(e.target.value)} placeholder="pemilahan, plastik" />
              </Isian>
              <fieldset className="flex flex-col gap-1">
                <legend className="mb-1 text-xs font-semibold text-tinta-700">Kode katalog (opsional)</legend>
                <div className="flex max-h-[140px] flex-wrap gap-2 overflow-y-auto rounded-r1-12 border border-krem-200 p-2">
                  {(katalog.data?.items ?? []).map((item) => {
                    const dipilih = kode.includes(item.sku);
                    return (
                      <button
                        key={item.sku}
                        type="button"
                        aria-pressed={dipilih}
                        onClick={() => setKode((p) => (p.includes(item.sku) ? p.filter((c) => c !== item.sku) : [...p, item.sku]))}
                        className={cn(
                          'inline-flex h-11 items-center rounded-r1-12 px-3 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hutan-700',
                          dipilih ? 'bg-hutan-900 text-white' : 'bg-krem-50 text-hutan-900 hover:bg-krem-200'
                        )}
                      >
                        {item.sku} {item.name}
                      </button>
                    );
                  })}
                  {katalog.isPending ? <span className="px-1 text-xs text-tinta-700">Memuat katalog…</span> : null}
                  {katalog.isError ? <span className="px-1 text-xs font-semibold text-bahaya-600">Katalog belum bisa dimuat.</span> : null}
                </div>
              </fieldset>
            </>
          )}
          <div className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-tinta-700">{faq ? 'Jawaban (wajib)' : 'Isi (wajib)'}</span>
            <BlockEditor blocks={blok} onChange={setBlok} upload={unggah} />
          </div>
          <div className="flex flex-wrap gap-4">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-tinta-700">Akses (opsional)</span>
              <Segmen label="Akses konten" peran="radio" opsi={URUTAN_AKSES.map((a) => ({ id: a, label: LABEL_AKSES[a] }))} nilai={akses} onUbah={(id) => setAkses(id as KnowledgeVisibility)} />
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-tinta-700">Status (opsional)</span>
              <Segmen label="Status konten" peran="radio" opsi={URUTAN_STATUS.map((s) => ({ id: s, label: LABEL_STATUS[s] }))} nilai={status} onUbah={(id) => setStatus(id as KnowledgeStatus)} />
            </div>
          </div>
          {akan_diarsipkan ? (
            <KotakDampak nada="kuning" judul="Konten diarsipkan">
              Konten tidak lagi tampil di Pengetahuan anggota maupun tamu. Anda bisa menayangkannya lagi kapan saja.
            </KotakDampak>
          ) : null}
          {faq ? <p className="text-xs text-tinta-700">FAQ milik pusat dan hanya dikelola Admin.</p> : null}
        </>
      )}
      {masalah.length > 0 && !pratinjau ? (
        <ul aria-label="Yang perlu diperbaiki" className="list-disc space-y-0.5 pl-5 text-xs font-semibold text-bahaya-600">
          {masalah.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      ) : null}
    </DialogFormulir>
  );
}

/** Dialog Lihat konten (node 186385): hanya baca, dipakai untuk konten milik komunitas. */
export function DialogLihatKonten({ artikel, namaPemilik, onTutup }: { artikel: AdminArticle; namaPemilik: string; onTutup: () => void }) {
  const detail = useDetailKonten(artikel.slug);
  return (
    <DialogInformasi buka onBukaBerubah={(b) => !b && onTutup()} judul="Lihat konten" objek={artikel.title}>
      <div className="flex flex-wrap gap-2">
        <span className="sr-only">Status</span>
        <StatusLencana status={artikel.status} />
      </div>
      <dl className="flex flex-col gap-2">
        {[
          ['Pemilik', namaPemilik],
          ['Jenis', KNOWLEDGE_KIND_LABEL[artikel.kind]],
          ['Akses', LABEL_AKSES[artikel.visibility]],
          ['Diubah', new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(artikel.updatedAt))]
        ].map(([k, v]) => (
          <div key={k} className="flex gap-3">
            <dt className="w-32 shrink-0 text-xs text-tinta-700">{k}</dt>
            <dd className="min-w-0 flex-1 text-sm font-semibold text-tinta-900">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="flex max-h-[240px] flex-col gap-2 overflow-y-auto rounded-r1-12 bg-krem-50 p-4">
        <p className="text-base font-bold text-hutan-900">{artikel.title}</p>
        {detail.data ? (
          <BlockRenderer content={detail.data.content} />
        ) : detail.isError ? (
          <div role="alert" className="flex items-center justify-between gap-3">
            <p className="text-sm text-bahaya-600">{pesanGalat(detail.error, 'Isi konten belum bisa dimuat.')}</p>
            <Tombol varian="sekunder" onClick={() => void detail.refetch()}>
              Coba lagi
            </Tombol>
          </div>
        ) : (
          <p role="status" className="text-sm text-tinta-700">
            Memuat isi konten…
          </p>
        )}
      </div>
      <p className="text-xs text-tinta-700">Konten milik komunitas. Di sini hanya dapat dibaca.</p>
    </DialogInformasi>
  );
}

export function StatusLencana({ status }: { status: KnowledgeStatus }) {
  return <Lencana varian={VARIAN_STATUS[status]}>{LABEL_STATUS[status]}</Lencana>;
}
