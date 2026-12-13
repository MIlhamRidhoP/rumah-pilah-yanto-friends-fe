'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { BookOpen, FilePlus2, Pencil, Trash2 } from 'lucide-react';
import { AppBar } from '@/components/app-shell/app-bar';
import { ArticleEditor, type AdminArticle } from '@/components/pengetahuan/article-editor';
import { KNOWLEDGE_KIND_LABEL } from '@/components/pengetahuan/labels';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import { formatDate } from '@/lib/format';
import { CATALOG_CATEGORY_LABEL } from '@/lib/labels';
import { cn } from '@/lib/utils';
import { PengetahuanKelolaStaf1 } from '@/components/staf-1/pengetahuan-kelola';
import type { KnowledgeKind, KnowledgeStatus, PaginatedData } from '@green-community/types';

interface MissingGuideItem {
  sku: string;
  name: string;
  category: string;
}

const STATUS_FILTERS: { label: string; value: KnowledgeStatus | undefined }[] = [
  { label: 'Semua', value: undefined },
  { label: 'Draft', value: 'DRAFT' },
  { label: 'Tayang', value: 'TAYANG' },
  { label: 'Arsip', value: 'ARSIP' }
];

const STATUS_LABEL: Record<KnowledgeStatus, string> = {
  DRAFT: 'Draft',
  TAYANG: 'Tayang',
  ARSIP: 'Arsip'
};

const STATUS_VARIANT: Record<KnowledgeStatus, 'gold' | 'organic' | 'muted'> = {
  DRAFT: 'gold',
  TAYANG: 'organic',
  ARSIP: 'muted'
};

/**
 * PDF Ilham 7, 7.1, 7.3 kanan (F3): Pengurus mengelola konten Pengetahuan komunitasnya
 * (tulis, ubah, tayang langsung, arsip, hapus permanen dari arsip) serta melihat daftar kode jenis
 * katalog komunitas yang belum memiliki Panduan tayang.
 */
function KelolaPengetahuanLama() {
  const api = useApi();
  const router = useRouter();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const { membership, memberships } = useActiveMembership();
  const pengurus = membership?.role === 'PENGURUS' ? membership : memberships.find((m) => m.role === 'PENGURUS');

  const [statusFilter, setStatusFilter] = useState<KnowledgeStatus | undefined>(undefined);
  const [editorState, setEditorState] = useState<{
    open: boolean;
    article: AdminArticle | null;
    initialKind?: KnowledgeKind;
    initialCodes?: string[];
  }>({ open: false, article: null });

  const articlesQuery = useQuery({
    queryKey: ['pengurus-articles', pengurus?.komunitasId, statusFilter],
    queryFn: () =>
      api<PaginatedData<AdminArticle>>('/knowledge-hub/articles', {
        query: { includeUnpublished: true, status: statusFilter, pageSize: 50 }
      }),
    enabled: !!pengurus,
    retry: 1
  });

  const missingQuery = useQuery({
    queryKey: ['missing-guide-codes', pengurus?.komunitasId],
    queryFn: () =>
      api<{ komunitasId: string | null; items: MissingGuideItem[] }>('/knowledge-hub/articles/missing-guide-codes', {
        query: { komunitasId: pengurus?.komunitasId }
      }),
    enabled: !!pengurus,
    retry: 1
  });

  function invalidateAll() {
    for (const key of ['pengurus-articles', 'missing-guide-codes', 'knowledge-list', 'knowledge-article', 'knowledge-guide-codes']) {
      void queryClient.invalidateQueries({ queryKey: [key] });
    }
  }

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: KnowledgeStatus }) =>
      api(`/knowledge-hub/articles/${id}/status`, { method: 'PATCH', body: { status } }),
    onSuccess: (_data, vars) => {
      invalidateAll();
      toast.success(
        vars.status === 'TAYANG' ? 'Konten ditayangkan' : vars.status === 'ARSIP' ? 'Konten diarsipkan' : 'Konten dikembalikan ke draft'
      );
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal mengubah status konten')
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api(`/knowledge-hub/articles/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      invalidateAll();
      toast.success('Konten dihapus permanen');
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal menghapus konten')
  });

  async function handleDelete(item: AdminArticle) {
    const { confirmed } = await confirm({
      title: `Hapus permanen "${item.title}"?`,
      description: 'Konten yang dihapus permanen dari arsip tidak dapat dikembalikan. Tindakan ini dicatat di log.',
      destructive: true,
      confirmLabel: 'Hapus Permanen'
    });
    if (confirmed) deleteMutation.mutate(item.id);
  }

  if (!pengurus) {
    return (
      <div>
        <AppBar title="Kelola Pengetahuan" onBack={() => router.push('/app/pengetahuan')} />
        <div className="flex flex-col items-center gap-2 p-8 text-center">
          <BookOpen className="h-8 w-8 text-muted" aria-hidden="true" />
          <p className="text-sm font-semibold text-ink">Khusus Pengurus</p>
          <p className="text-xs text-ink-2">Hanya Pengurus komunitas yang dapat menulis dan mengelola konten Pengetahuan.</p>
        </div>
      </div>
    );
  }

  const articles = (articlesQuery.data?.items ?? []).filter((a) => a.komunitasId === pengurus.komunitasId);
  const missingItems = missingQuery.data?.items ?? [];

  if (editorState.open) {
    return (
      <div className="pb-10">
        <AppBar
          title={editorState.article ? 'Edit Konten' : 'Tulis Konten'}
          subtitle={pengurus.komunitasName}
          onBack={() => setEditorState({ open: false, article: null })}
        />
        <div className="p-4">
          <ArticleEditor
            article={editorState.article}
            fixedKomunitasId={pengurus.komunitasId}
            fixedKomunitasName={pengurus.komunitasName}
            initialKind={editorState.initialKind}
            initialCodes={editorState.initialCodes}
            onClose={() => setEditorState({ open: false, article: null })}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="pb-10">
      <AppBar title="Kelola Pengetahuan" subtitle={pengurus.komunitasName} onBack={() => router.push('/app/pengetahuan')} />

      <div className="flex flex-col gap-5 p-4">
        <Button
          type="button"
          className="h-11 w-full"
          onClick={() => setEditorState({ open: true, article: null })}
        >
          <FilePlus2 className="mr-2 h-4 w-4" aria-hidden="true" />
          Tulis Konten Baru
        </Button>

        {/* Daftar konten komunitas pengurus */}
        <section className="flex flex-col gap-3" aria-label="Konten komunitas">
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Filter status konten">
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.label}
                type="button"
                aria-pressed={statusFilter === f.value}
                onClick={() => setStatusFilter(f.value)}
                className={cn(
                  'h-11 shrink-0 rounded-full px-4 text-xs font-semibold',
                  statusFilter === f.value ? 'bg-ink text-white' : 'bg-card text-ink-2'
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          {articlesQuery.isLoading ? <p className="py-4 text-center text-sm text-ink-2">Memuat konten...</p> : null}
          {articlesQuery.isError ? (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-border bg-card p-4 text-center">
              <p className="text-sm text-ink-2">Daftar konten belum bisa dimuat.</p>
              <Button size="sm" variant="outline" onClick={() => articlesQuery.refetch()}>
                Coba Lagi
              </Button>
            </div>
          ) : null}
          {!articlesQuery.isLoading && !articlesQuery.isError && articles.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-card p-6 text-center">
              <p className="text-sm font-semibold text-ink">Belum ada konten komunitas</p>
              <p className="mt-1 text-xs text-ink-2">
                Tulis panduan pemilahan, SOP, atau artikel khusus komunitas. Draft hanya terlihat oleh penulisnya dan admin.
              </p>
            </div>
          ) : null}

          {articles.map((item) => (
            <article key={item.id} className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-3.5 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant={STATUS_VARIANT[item.status]}>{STATUS_LABEL[item.status]}</Badge>
                  <Badge variant="muted">{KNOWLEDGE_KIND_LABEL[item.kind]}</Badge>
                  <span className="text-[11px] text-ink-2">
                    {item.visibility === 'PUBLIK' ? 'Publik' : 'Khusus anggota'}
                  </span>
                </div>
                <span className="shrink-0 text-[11px] text-ink-2">{formatDate(item.updatedAt)}</span>
              </div>

              <div>
                <h2 className="font-display text-sm font-bold text-ink">{item.title}</h2>
                {item.summary || item.excerpt ? (
                  <p className="mt-0.5 line-clamp-2 text-xs text-ink-2">{item.summary || item.excerpt}</p>
                ) : null}
              </div>

              {item.wasteTypes.length > 0 ? (
                <div className="flex flex-wrap gap-1">
                  {item.wasteTypes.map((w) => (
                    <span key={w.code} className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold text-ink-2">
                      {w.code} · {w.name}
                    </span>
                  ))}
                </div>
              ) : null}

              <div className="flex flex-wrap gap-2 border-t border-border pt-2.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-11 flex-1"
                  onClick={() => setEditorState({ open: true, article: item })}
                >
                  <Pencil className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  Edit
                </Button>
                {item.status !== 'TAYANG' ? (
                  <Button
                    type="button"
                    size="sm"
                    className="h-11 flex-1"
                    disabled={statusMutation.isPending}
                    onClick={() => statusMutation.mutate({ id: item.id, status: 'TAYANG' })}
                  >
                    Tayangkan
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-11 flex-1"
                    disabled={statusMutation.isPending}
                    onClick={() => statusMutation.mutate({ id: item.id, status: 'ARSIP' })}
                  >
                    Arsipkan
                  </Button>
                )}
                {item.status === 'ARSIP' ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="danger"
                    className="h-11"
                    disabled={deleteMutation.isPending}
                    onClick={() => handleDelete(item)}
                  >
                    <Trash2 className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                    Hapus
                  </Button>
                ) : null}
              </div>
            </article>
          ))}
        </section>

        {/* PDF Ilham 7.3 kanan: daftar kode katalog komunitas yang belum memiliki Panduan tayang */}
        <section className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-4 shadow-sm" aria-label="Kode katalog tanpa panduan">
          <div>
            <h2 className="font-display text-sm font-bold text-ink">Jenis sampah belum punya Panduan</h2>
            <p className="mt-0.5 text-xs text-ink-2">
              Kode di katalog komunitas ini yang belum tertaut ke Panduan tayang. Ketuk &quot;Tulis panduan&quot; untuk melengkapi tombol Cara memilah.
            </p>
          </div>

          {missingQuery.isLoading ? <p className="py-2 text-xs text-ink-2">Memeriksa katalog...</p> : null}
          {missingQuery.isError ? (
            <p className="py-2 text-xs text-danger">Daftar kode tanpa panduan belum bisa dimuat.</p>
          ) : null}
          {!missingQuery.isLoading && !missingQuery.isError && missingItems.length === 0 ? (
            <p className="rounded-lg bg-primary-50 px-3 py-2.5 text-xs font-semibold text-primary">
              Semua kode aktif di katalog komunitas ini sudah memiliki Panduan tayang.
            </p>
          ) : null}

          {missingItems.length > 0 ? (
            <div className="flex flex-col divide-y divide-border">
              {missingItems.map((item) => (
                <div key={item.sku} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-md bg-primary-50 px-2 py-0.5 text-[11px] font-bold text-primary-600">{item.sku}</span>
                      <span className="truncate text-xs font-semibold text-ink">{item.name}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-ink-2">{CATALOG_CATEGORY_LABEL[item.category] ?? item.category}</p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-11 shrink-0"
                    onClick={() =>
                      setEditorState({
                        open: true,
                        article: null,
                        initialKind: 'PANDUAN',
                        initialCodes: [item.sku]
                      })
                    }
                  >
                    Tulis panduan
                  </Button>
                </div>
              ))}
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}

/** PETUGAS/PENGURUS memakai Pengetahuan kelola staf 1.0 (Pengurus 1.0 section 26); KelolaPengetahuanLama dipertahankan untuk peran lain. */
export default function KelolaPengetahuanPage() {
  const { membership } = useActiveMembership();
  return membership?.role === 'PETUGAS' || membership?.role === 'PENGURUS' ? <PengetahuanKelolaStaf1 /> : <KelolaPengetahuanLama />;
}
