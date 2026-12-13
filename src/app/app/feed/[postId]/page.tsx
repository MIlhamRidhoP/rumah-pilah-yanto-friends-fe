'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import { toast } from 'sonner';
import { Flag, Heart, Pencil, Trash2 } from 'lucide-react';
import { AppBar } from '@/components/app-shell/app-bar';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import { formatDateTime } from '@/lib/format';
import { invalidateDomains } from '@/lib/query-keys';
import { cn } from '@/lib/utils';
import { FeedDetail1 } from '@/components/anggota-1/feed';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { CommentItem, type CommentData } from './_components/comment-item';

interface PostDetail {
  id: string;
  komunitasName: string | null;
  author: { id: string; name: string };
  content: string;
  mediaUrls: string[];
  likeCount: number;
  isLiked: boolean;
  editedAt?: string | null;
  createdAt: string;
  comments: CommentData[];
}

function PostDetailLama() {
  const params = useParams<{ postId: string }>();
  const { data: session, status } = useSession();
  const currentUserId = session?.user?.id;
  const api = useApi();
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data: post, isLoading } = useQuery({
    queryKey: ['feed-post', params.postId],
    queryFn: () => api<PostDetail>(`/community-feed/posts/${params.postId}`),
    enabled: status === 'authenticated'
  });

  const commentMutation = useMutation({
    mutationFn: (content: string) => api(`/community-feed/posts/${params.postId}/comments`, { method: 'POST', body: { content } }),
    onSuccess: () => {
      formik.resetForm();
      queryClient.invalidateQueries({ queryKey: ['feed-post', params.postId] });
    }
  });

  const likeMutation = useMutation({
    mutationFn: () => api(`/community-feed/posts/${params.postId}/like`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['feed-post', params.postId] })
  });

  const confirm = useConfirm();
  const [reported, setReported] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState('');

  const editMutation = useMutation({
    mutationFn: (content: string) => api(`/community-feed/posts/${params.postId}`, { method: 'PATCH', body: { content } }),
    onSuccess: () => {
      setEditing(false);
      toast.success('Postingan diperbarui');
      // E04: daftar memakai ['feed-posts'], bukan ['feed'].
      void invalidateDomains(queryClient, 'feed');
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal memperbarui postingan')
  });

  const deletePostMutation = useMutation({
    mutationFn: () => api(`/community-feed/posts/${params.postId}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Postingan dihapus');
      void invalidateDomains(queryClient, 'feed');
      router.push('/app/feed');
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal menghapus postingan')
  });

  async function handleDeletePost() {
    const { confirmed } = await confirm({
      title: 'Hapus postingan ini?',
      description: 'Postingan akan hilang dari feed komunitas. Tindakan ini tidak bisa dibatalkan.',
      destructive: true,
      confirmLabel: 'Hapus Postingan'
    });
    if (confirmed) deletePostMutation.mutate();
  }

  const reportMutation = useMutation({
    mutationFn: (reason: string) => api(`/community-feed/posts/${params.postId}/report`, { method: 'POST', body: { reason } }),
    onSuccess: () => {
      setReported(true);
      toast.success('Laporan terkirim, tim moderasi akan meninjau');
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal mengirim laporan')
  });

  const isOwnPost = !!post && !!currentUserId && post.author.id === currentUserId;

  async function handleReport() {
    if (isOwnPost || reported) return;
    const { confirmed, reason } = await confirm({
      title: 'Laporkan postingan ini?',
      description: 'Laporan akan ditinjau tim moderasi. Sebutkan alasannya.',
      destructive: true,
      confirmLabel: 'Kirim Laporan',
      reason: { label: 'Alasan laporan', required: true, placeholder: 'Misalnya: spam, ujaran kebencian, informasi menyesatkan' }
    });
    if (confirmed) reportMutation.mutate(reason);
  }

  const formik = useFormik({
    initialValues: { content: '' },
    validationSchema: Yup.object({ content: Yup.string().trim().min(1).required() }),
    onSubmit: (values) => commentMutation.mutate(values.content)
  });

  return (
    <div>
      <AppBar
        title="Post"
        action={
          isOwnPost ? null : (
            <button
              onClick={handleReport}
              disabled={reportMutation.isPending || reported}
              className="flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-surface disabled:opacity-40"
              aria-label={reported ? 'Sudah dilaporkan' : 'Laporkan postingan'}
            >
              <Flag className={cn('h-4 w-4', reported && 'fill-danger text-danger')} />
            </button>
          )
        }
      />
      <div className="flex flex-col gap-4 p-4">
        {isLoading ? <p className="text-sm text-muted">Memuat...</p> : null}
        {post ? (
          <Card>
            <CardContent className="flex flex-col gap-2 pt-5">
              <p className="text-xs font-bold text-ink">{post.author.name}</p>
              <p className="text-[11px] text-muted">
                {formatDateTime(post.createdAt)}
                {post.komunitasName ? ` · ${post.komunitasName}` : ''}
                {post.editedAt ? ' · diedit' : ''}
              </p>
              {editing ? (
                <div className="flex flex-col gap-2">
                  <Textarea
                    value={editContent}
                    maxLength={2000}
                    rows={5}
                    aria-label="Isi postingan"
                    aria-invalid={editContent.trim().length === 0}
                    aria-describedby={editContent.trim().length === 0 ? 'edit-post-error' : undefined}
                    onChange={(e) => setEditContent(e.target.value)}
                  />
                  {/* UA21: alasan tombol Simpan nonaktif ditampilkan, bukan hanya tombol yang mati. */}
                  {editContent.trim().length === 0 ? (
                    <p id="edit-post-error" role="alert" className="text-xs font-semibold text-danger">
                      Isi postingan tidak boleh kosong.
                    </p>
                  ) : null}
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" className="flex-1" onClick={() => setEditing(false)}>
                      Batal
                    </Button>
                    <Button
                      size="sm"
                      className="flex-1"
                      disabled={editMutation.isPending || editContent.trim().length === 0}
                      onClick={() => editMutation.mutate(editContent.trim())}
                    >
                      {editMutation.isPending ? 'Menyimpan...' : 'Simpan'}
                    </Button>
                  </div>
                </div>
              ) : (
                <p className="whitespace-pre-wrap text-sm text-ink-2">{post.content}</p>
              )}
              {post.mediaUrls.length > 0 ? (
                <div className="grid grid-cols-2 gap-1.5">
                  {post.mediaUrls.map((url) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={url} src={url} alt="" className="aspect-square w-full rounded-sm object-cover" />
                  ))}
                </div>
              ) : null}
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => likeMutation.mutate()}
                  disabled={likeMutation.isPending}
                  aria-label={`Suka (${post.likeCount})`}
                  aria-pressed={post.isLiked}
                  className={cn(
                    '-ml-2 flex min-h-11 w-fit min-w-11 items-center gap-1 px-2 text-xs text-muted hover:text-danger',
                    post.isLiked && 'text-danger'
                  )}
                >
                  <Heart className={cn('h-4 w-4', post.isLiked && 'fill-danger')} /> {post.likeCount}
                </button>
                {isOwnPost && !editing ? (
                  <div className="flex gap-1">
                    <button
                      onClick={() => {
                        setEditContent(post.content);
                        setEditing(true);
                      }}
                      className="flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-full px-3 text-xs font-semibold text-muted hover:bg-surface"
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button
                      onClick={handleDeletePost}
                      disabled={deletePostMutation.isPending}
                      className="flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-full px-3 text-xs font-semibold text-danger hover:bg-danger-soft disabled:opacity-40"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Hapus
                    </button>
                  </div>
                ) : null}
              </div>
            </CardContent>
          </Card>
        ) : null}

        <div>
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">Komentar</h3>
          <div className="flex flex-col gap-2">
            {post?.comments.map((comment) => (
              <CommentItem key={comment.id} postId={params.postId} comment={comment} currentUserId={currentUserId} threadRootId={comment.id} />
            ))}
          </div>
          <form onSubmit={formik.handleSubmit} className="mt-3 flex gap-2">
            <Input name="content" placeholder="Tulis komentar..." value={formik.values.content} onChange={formik.handleChange} />
            <Button type="submit" size="sm" disabled={commentMutation.isPending}>
              Kirim
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}

/** Peran aktif ANGGOTA memakai Feed detail 1.0 (frame 21455); Petugas/Pengurus tetap tampilan lama (moderasi, edit, hapus). */
export default function PostDetailPage() {
  const params = useParams<{ postId: string }>();
  const { membership } = useActiveMembership();
  // Petugas (dari Feed lihat saja) juga memakai detail 1.0: suka dan komentar diterima BE untuk anggota komunitas; tanpa buat post.
  return membership?.role === 'ANGGOTA' || membership?.role === 'PETUGAS' || membership?.role === 'PENGURUS' ? <FeedDetail1 postId={params.postId} /> : <PostDetailLama />;
}
