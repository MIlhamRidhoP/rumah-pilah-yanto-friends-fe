'use client';

import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import { BlockEditor, blockProblem, fromContent, toContent, type EditorBlock } from './block-editor';
import { BlockRenderer } from './block-renderer';
import { KNOWLEDGE_KINDS, KNOWLEDGE_KIND_LABEL } from './labels';
import type { KnowledgeContent, KnowledgeKind, KnowledgeStatus, KnowledgeVisibility, PaginatedData } from '@green-community/types';

/** Satu baris di daftar admin hub (respons `GET /knowledge-hub/articles?includeUnpublished=true`): ringan, tanpa isi penuh. */
export interface AdminArticle {
  id: string;
  title: string;
  slug: string;
  summary: string | null;
  /** Potongan paragraf pertama (dari server) untuk kartu daftar. */
  excerpt: string;
  kind: KnowledgeKind;
  visibility: KnowledgeVisibility;
  status: KnowledgeStatus;
  komunitasId: string | null;
  wasteTypes: { code: string; name: string }[];
  tags: string[];
  coverImageUrl: string | null;
  isPublished: boolean;
  updatedAt: string;
  createdAt: string;
}

/** Detail untuk editor (respons `GET /knowledge-hub/articles/:slug` oleh admin): baris daftar + isi penuh. */
export interface AdminArticleDetail extends AdminArticle {
  body: string;
  content: KnowledgeContent;
}

const selectClass = 'h-11 w-full rounded-sm border border-border bg-card px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30';

export interface ArticleEditorProps {
  article: AdminArticle | null;
  onClose: () => void;
  /** PDF Ilham 7 (F3): bila dipakai Pengurus, kunci komunitas pemilik dan sembunyikan FAQ. */
  fixedKomunitasId?: string;
  fixedKomunitasName?: string;
  /** PDF Ilham 7.3 kanan: isi awal saat membuka editor dari tombol "Tulis panduan". */
  initialKind?: KnowledgeKind;
  initialCodes?: string[];
}

/**
 * Editor konten Pengetahuan (admin global maupun Pengurus komunitas): jenis, visibilitas, komunitas pemilik, kode katalog, status, dan blok
 * (tambah, urut ulang, hapus, unggah gambar dengan teks alternatif wajib). Pratinjau memakai BlockRenderer yang SAMA dengan halaman baca.
 */
export function ArticleEditor({ article, onClose, fixedKomunitasId, fixedKomunitasName, initialKind, initialCodes }: ArticleEditorProps) {
  const api = useApi();
  // Daftar admin tidak membawa isi penuh: saat menyunting, isi dimuat dari detail (konten lama sudah dikembalikan server sebagai blok).
  const detail = useQuery({
    queryKey: ['admin-article-detail', article?.slug],
    queryFn: () => api<AdminArticleDetail>(`/knowledge-hub/articles/${encodeURIComponent(article?.slug ?? '')}`),
    enabled: !!article,
    retry: 1,
    gcTime: 0
  });
  if (!article) {
    return (
      <ArticleForm
        article={null}
        onClose={onClose}
        fixedKomunitasId={fixedKomunitasId}
        fixedKomunitasName={fixedKomunitasName}
        initialKind={initialKind}
        initialCodes={initialCodes}
      />
    );
  }
  // Periksa `data` DULU: bila penyegaran latar (fokus tab/sambung ulang) gagal setelah detail termuat, `data` lama tetap ada dan form yang
  // sedang diisi tidak boleh dibuang.
  if (detail.data) {
    return (
      <ArticleForm
        article={detail.data}
        onClose={onClose}
        fixedKomunitasId={fixedKomunitasId}
        fixedKomunitasName={fixedKomunitasName}
      />
    );
  }
  return (
    <div className="flex flex-col items-center gap-3 py-10 text-center">
      <p className="text-sm text-ink-2">{detail.isError ? 'Isi konten belum bisa dimuat.' : 'Memuat...'}</p>
      <div className="flex gap-2">
        {detail.isError ? (
          <Button size="sm" variant="outline" onClick={() => detail.refetch()}>
            Coba Lagi
          </Button>
        ) : null}
        <Button size="sm" variant="ghost" onClick={onClose}>
          Batal
        </Button>
      </div>
    </div>
  );
}

function ArticleForm({
  article,
  onClose,
  fixedKomunitasId,
  fixedKomunitasName,
  initialKind,
  initialCodes
}: {
  article: AdminArticleDetail | null;
  onClose: () => void;
  fixedKomunitasId?: string;
  fixedKomunitasName?: string;
  initialKind?: KnowledgeKind;
  initialCodes?: string[];
}) {
  const api = useApi();
  const queryClient = useQueryClient();
  const allowedKinds = fixedKomunitasId ? KNOWLEDGE_KINDS.filter((k) => k !== 'FAQ') : KNOWLEDGE_KINDS;
  const [title, setTitle] = useState(article?.title ?? '');
  const [summary, setSummary] = useState(article?.summary ?? '');
  const [kind, setKind] = useState<KnowledgeKind>(article?.kind ?? initialKind ?? 'ARTIKEL');
  const [visibility, setVisibility] = useState<KnowledgeVisibility>(article?.visibility ?? 'KHUSUS_ANGGOTA');
  const [komunitasId, setKomunitasId] = useState(fixedKomunitasId ?? article?.komunitasId ?? '');
  const [tags, setTags] = useState((article?.tags ?? []).join(', '));
  const [codes, setCodes] = useState<string[]>(article?.wasteTypes.map((w) => w.code) ?? initialCodes ?? []);
  // Konten lama (hanya `body`) sudah dikembalikan server sebagai blok paragraf di memori; baru menjadi `content` saat disimpan.
  const [blocks, setBlocks] = useState<EditorBlock[]>(() => fromContent(article?.content));
  const [preview, setPreview] = useState(false);

  const komunitasQuery = useQuery({
    queryKey: ['editor-komunitas'],
    queryFn: () => api<PaginatedData<{ id: string; name: string; verificationStatus?: string }>>('/komunitas', { query: { pageSize: 100 } }),
    enabled: !fixedKomunitasId,
    retry: 1
  });
  const catalogQuery = useQuery({
    queryKey: ['editor-katalog', fixedKomunitasId ?? 'acuan'],
    queryFn: () =>
      api<PaginatedData<{ sku: string; name: string }>>('/waste-catalog', {
        query: { komunitasId: fixedKomunitasId || undefined, pageSize: 200 }
      }),
    retry: 1
  });

  async function upload(file: File): Promise<string> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('folder', 'knowledge-hub');
    return (await api<{ url: string }>('/media/upload', { method: 'POST', body: formData })).url;
  }

  const problems = useMemo(() => {
    const list: string[] = [];
    if (!title.trim()) list.push('Judul wajib diisi');
    if (blocks.length === 0) list.push('Tambahkan minimal satu blok');
    blocks.forEach((b, i) => {
      const p = blockProblem(b);
      if (p) list.push(`Blok ${i + 1}: ${p}`);
    });
    return list;
  }, [title, blocks]);

  const save = useMutation({
    // `undefined` = pertahankan status yang ada (menyimpan perubahan tidak boleh diam-diam menarik konten tayang atau mengeluarkannya dari arsip).
    mutationFn: (status: KnowledgeStatus | undefined) => {
      const body = {
        title: title.trim(),
        summary: summary.trim(),
        kind,
        visibility,
        komunitasId, // '' = milik pusat
        wasteCodes: codes,
        tags: tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        content: toContent(blocks),
        status
      };
      return article
        ? api(`/knowledge-hub/articles/${article.id}`, { method: 'PATCH', body })
        : api('/knowledge-hub/articles', { method: 'POST', body });
    },
    onSuccess: (_data, status) => {
      for (const key of [
        'admin-articles',
        'admin-article-detail',
        'pengurus-articles',
        'missing-guide-codes',
        'knowledge-list',
        'knowledge-article',
        'knowledge-guide-codes'
      ]) {
        void queryClient.invalidateQueries({ queryKey: [key] });
      }
      toast.success(status === 'TAYANG' ? 'Konten ditayangkan' : status === 'DRAFT' ? 'Konten disimpan sebagai draft' : 'Perubahan disimpan');
      onClose();
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal menyimpan konten')
  });

  const toggleCode = (code: string) => setCodes((prev) => (prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]));

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-lg font-bold text-ink">{article ? 'Edit Konten' : 'Konten Baru'}</h2>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={() => setPreview((v) => !v)}>
            {preview ? 'Kembali ke editor' : 'Pratinjau'}
          </Button>
          <Button type="button" variant="ghost" onClick={onClose}>
            Batal
          </Button>
        </div>
      </div>

      {preview ? (
        <div className="rounded-lg border border-border bg-card p-4" aria-label="Pratinjau konten">
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-ink-2">{KNOWLEDGE_KIND_LABEL[kind]}</p>
          <h1 className="mb-2 font-display text-lg font-extrabold text-ink">{title || 'Tanpa judul'}</h1>
          {summary ? <p className="mb-3 text-sm leading-relaxed text-ink-2">{summary}</p> : null}
          <BlockRenderer content={toContent(blocks)} />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div>
            <Label htmlFor="ed-title">Judul</Label>
            <Input id="ed-title" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="ed-summary">Ringkasan (opsional, tampil di daftar dan pencarian)</Label>
            <Textarea id="ed-summary" maxLength={500} value={summary} onChange={(e) => setSummary(e.target.value)} className="min-h-16" />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <Label htmlFor="ed-kind">Jenis</Label>
              <select id="ed-kind" className={selectClass} value={kind} onChange={(e) => setKind(e.target.value as KnowledgeKind)}>
                {allowedKinds.map((k) => (
                  <option key={k} value={k}>
                    {KNOWLEDGE_KIND_LABEL[k]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="ed-vis">Visibilitas</Label>
              <select id="ed-vis" className={selectClass} value={visibility} onChange={(e) => setVisibility(e.target.value as KnowledgeVisibility)}>
                <option value="PUBLIK">Publik (tamu boleh membaca)</option>
                <option value="KHUSUS_ANGGOTA">Khusus anggota</option>
              </select>
            </div>
            <div>
              <Label htmlFor="ed-kom">Komunitas pemilik</Label>
              {fixedKomunitasId ? (
                <div
                  id="ed-kom"
                  className="flex h-11 items-center rounded-sm border border-border bg-surface px-3 text-sm font-semibold text-ink-2"
                >
                  {fixedKomunitasName ?? 'Komunitas Anda'}
                </div>
              ) : (
                <select id="ed-kom" className={selectClass} value={komunitasId} onChange={(e) => setKomunitasId(e.target.value)}>
                  <option value="">Pusat (semua komunitas)</option>
                  {/* UY13: hanya komunitas yang sudah disetujui; pemilik yang sedang terpilih tetap ditampilkan agar tidak hilang diam-diam. */}
                  {(komunitasQuery.data?.items ?? []).filter((k) => k.verificationStatus === 'APPROVED' || k.id === komunitasId).map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
          <div>
            <Label htmlFor="ed-tags">Tag (pisahkan dengan koma)</Label>
            <Input id="ed-tags" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="pemilahan, plastik" />
          </div>
          <fieldset>
            <legend className="mb-1 text-sm font-semibold text-ink">Jenis sampah terkait (kode katalog)</legend>
            <div className="flex max-h-48 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-border bg-card p-2">
              {(catalogQuery.data?.items ?? []).map((item) => (
                <button
                  key={item.sku}
                  type="button"
                  aria-pressed={codes.includes(item.sku)}
                  onClick={() => toggleCode(item.sku)}
                  className={`inline-flex min-h-11 items-center rounded-full border px-3 text-xs font-semibold ${codes.includes(item.sku) ? 'border-primary bg-primary text-white' : 'border-border bg-surface text-ink-2'}`}
                >
                  {item.sku} {item.name}
                </button>
              ))}
              {catalogQuery.isError ? <span className="text-xs text-danger">Katalog belum bisa dimuat.</span> : null}
            </div>
          </fieldset>
          <div>
            <h3 className="mb-2 text-sm font-semibold text-ink">Isi konten</h3>
            <BlockEditor blocks={blocks} onChange={setBlocks} upload={upload} />
          </div>
        </div>
      )}

      {problems.length > 0 ? (
        <ul className="list-disc space-y-0.5 pl-5 text-xs font-semibold text-danger" aria-label="Yang perlu diperbaiki">
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      ) : null}

      <div className="flex flex-wrap gap-2 border-t border-border pt-4">
        {article ? (
          <Button type="button" variant="outline" disabled={problems.length > 0 || save.isPending} onClick={() => save.mutate(undefined)}>
            {save.isPending ? 'Menyimpan...' : 'Simpan perubahan'}
          </Button>
        ) : (
          <Button type="button" variant="outline" disabled={problems.length > 0 || save.isPending} onClick={() => save.mutate('DRAFT')}>
            {save.isPending ? 'Menyimpan...' : 'Simpan sebagai draft'}
          </Button>
        )}
        {!article || article.status !== 'TAYANG' ? (
          <Button type="button" disabled={problems.length > 0 || save.isPending} onClick={() => save.mutate('TAYANG')}>
            {save.isPending ? 'Menyimpan...' : 'Simpan dan tayangkan'}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
