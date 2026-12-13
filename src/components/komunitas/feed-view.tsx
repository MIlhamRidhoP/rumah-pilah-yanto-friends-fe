'use client';

import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Heart, MessageCircle, Plus } from 'lucide-react';
import { AppBar } from '@/components/app-shell/app-bar';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useApi } from '@/hooks/use-api';
import { formatDateTime } from '@/lib/format';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { cn, initialsOf } from '@/lib/utils';
import type { PaginatedData } from '@green-community/types';

interface FeedPost {
  id: string;
  komunitasId: string | null;
  komunitasName: string | null;
  author: { id: string; name: string; avatarUrl: string | null };
  content: string;
  mediaUrls: string[];
  likeCount: number;
  commentCount: number;
  isLiked: boolean;
  editedAt?: string | null;
  createdAt: string;
}

/** Isi Feed Komunitas. `embedded` = dipakai di tab Komunitas (tanpa AppBar sendiri, tombol "Buat post" tampil sebagai baris aksi). */
export function FeedView({ embedded = false }: { embedded?: boolean }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const { membership } = useActiveMembership();

  const { data, isLoading } = useQuery({
    queryKey: ['feed-posts', membership?.komunitasId],
    queryFn: () =>
      api<PaginatedData<FeedPost>>('/community-feed/posts', { query: { komunitasId: membership?.komunitasId, pageSize: 30 } }),
    enabled: !!membership?.komunitasId
  });

  const likeMutation = useMutation({
    mutationFn: (postId: string) => api(`/community-feed/posts/${postId}/like`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['feed-posts'] })
  });

  return (
    <div>
      {embedded ? (
        <div className="flex justify-end px-4 pt-4">
          {/* UR11: satu elemen interaktif (tautan bergaya tombol), bukan <button> di dalam <a>. */}
          <Button asChild size="sm" variant="secondary">
            <Link href="/app/feed/compose">
              <Plus className="mr-1 h-4 w-4" /> Buat post
            </Link>
          </Button>
        </div>
      ) : (
        <AppBar
          title="Feed Komunitas"
          subtitle={membership?.komunitasName}
          action={
            <Button asChild size="icon" variant="secondary">
              <Link href="/app/feed/compose" aria-label="Buat post">
                <Plus className="h-4 w-4" />
              </Link>
            </Button>
          }
        />
      )}
      <div className={cn('flex flex-col gap-3 p-4', embedded && 'pt-3')}>
        {isLoading ? <p className="text-sm text-muted">Memuat feed...</p> : null}
        {!isLoading && data?.items.length === 0 ? <p className="text-sm text-muted">Belum ada postingan. Jadilah yang pertama!</p> : null}
        {data?.items.map((post) => (
          <Card key={post.id}>
            <CardContent className="flex flex-col gap-2 pt-5">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-gradient text-xs font-bold text-white">
                  {initialsOf(post.author.name)}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-ink">{post.author.name}</p>
                  <p className="truncate text-[11px] text-muted">
                    {formatDateTime(post.createdAt)}
                    {post.editedAt ? ' · diedit' : ''}
                  </p>
                </div>
              </div>
              <Link href={`/app/feed/${post.id}`}>
                <p className="line-clamp-4 text-sm text-ink-2">{post.content}</p>
              </Link>
              {post.mediaUrls.length > 0 ? (
                <div className="grid grid-cols-2 gap-1.5">
                  {post.mediaUrls.map((url) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={url} src={url} alt="" className="aspect-square w-full rounded-sm object-cover" />
                  ))}
                </div>
              ) : null}
              <div className="flex items-center gap-4 pt-1 text-xs text-muted">
                {/* B12/UR15: nama aksesibel, status suka (aria-pressed), dan target sentuh 44px. */}
                <button
                  type="button"
                  onClick={() => likeMutation.mutate(post.id)}
                  disabled={likeMutation.isPending}
                  aria-label={`Suka (${post.likeCount})`}
                  aria-pressed={post.isLiked}
                  className={cn('-ml-2 flex min-h-11 min-w-11 items-center gap-1 px-2 hover:text-danger', post.isLiked && 'text-danger')}
                >
                  <Heart className={cn('h-4 w-4', post.isLiked && 'fill-danger')} /> {post.likeCount}
                </button>
                <Link
                  href={`/app/feed/${post.id}`}
                  aria-label={`Komentar (${post.commentCount})`}
                  className="flex min-h-11 min-w-11 items-center gap-1 px-2"
                >
                  <MessageCircle className="h-4 w-4" /> {post.commentCount}
                </Link>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
