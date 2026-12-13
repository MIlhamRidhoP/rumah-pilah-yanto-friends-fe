'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Heart, MoreHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

export interface CommentData {
  id: string;
  parentId: string | null;
  author: { id: string; name: string };
  content: string;
  isDeleted: boolean;
  likeCount: number;
  isLiked: boolean;
  createdAt: string;
  editedAt: string | null;
  replies?: CommentData[];
}

interface CommentItemProps {
  postId: string;
  comment: CommentData;
  currentUserId?: string;
  /** parentId to attach a reply under — the root comment id for both top-level comments and their replies */
  threadRootId: string;
}

export function CommentItem({ postId, comment, currentUserId, threadRootId }: CommentItemProps) {
  const api = useApi();
  const queryClient = useQueryClient();
  const [isReplying, setIsReplying] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [replyValue, setReplyValue] = useState('');
  const [editValue, setEditValue] = useState(comment.content);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['feed-post', postId] });

  const replyMutation = useMutation({
    mutationFn: (content: string) => api(`/community-feed/posts/${postId}/comments`, { method: 'POST', body: { content, parentId: threadRootId } }),
    onSuccess: () => {
      setReplyValue('');
      setIsReplying(false);
      invalidate();
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal mengirim balasan')
  });

  const editMutation = useMutation({
    mutationFn: (content: string) => api(`/community-feed/comments/${comment.id}`, { method: 'PATCH', body: { content } }),
    onSuccess: () => {
      setIsEditing(false);
      invalidate();
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal menyimpan perubahan')
  });

  const deleteMutation = useMutation({
    mutationFn: () => api(`/community-feed/comments/${comment.id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setIsConfirmingDelete(false);
      invalidate();
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal menghapus komentar')
  });

  const likeMutation = useMutation({
    mutationFn: () => api(`/community-feed/comments/${comment.id}/like`, { method: 'POST' }),
    onSuccess: invalidate,
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal menyukai komentar')
  });

  const isOwner = currentUserId && comment.author.id === currentUserId;
  const wasEdited = !comment.isDeleted && comment.editedAt != null;

  return (
    <div className="rounded-sm bg-card p-3 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-ink">{comment.author.name}</p>
          <p className="text-[11px] text-muted">
            {formatDateTime(comment.createdAt)}
            {wasEdited ? ' · diedit' : ''}
          </p>
        </div>
        {isOwner && !comment.isDeleted && !isEditing ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="relative flex h-7 w-7 items-center justify-center rounded-full text-muted hover:bg-surface before:absolute before:-inset-2 before:content-['']" aria-label="Opsi komentar">
                <MoreHorizontal className="h-4 w-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                onClick={() => {
                  setEditValue(comment.content);
                  setIsEditing(true);
                }}
              >
                Edit
              </DropdownMenuItem>
              <DropdownMenuItem className="text-danger" onClick={() => setIsConfirmingDelete(true)}>
                Hapus
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>

      {comment.isDeleted ? (
        <p className="mt-1 text-sm italic text-muted">Pesan sudah dihapus</p>
      ) : isEditing ? (
        <div className="mt-1.5 flex flex-col gap-2">
          <Textarea rows={2} value={editValue} onChange={(e) => setEditValue(e.target.value)} />
          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={editMutation.isPending || editValue.trim().length === 0}
              onClick={() => editMutation.mutate(editValue.trim())}
            >
              Simpan
            </Button>
            <Button size="sm" variant="outline" onClick={() => setIsEditing(false)}>
              Batal
            </Button>
          </div>
        </div>
      ) : (
        <p className="mt-1 text-sm text-ink-2">{comment.content}</p>
      )}

      {isConfirmingDelete ? (
        <div className="mt-2 flex items-center gap-2 rounded-sm border border-danger/30 bg-danger/5 p-2">
          <p className="flex-1 text-xs text-ink-2">Hapus komentar ini?</p>
          <Button size="sm" variant="danger" disabled={deleteMutation.isPending} onClick={() => deleteMutation.mutate()}>
            Ya, hapus
          </Button>
          <Button size="sm" variant="outline" onClick={() => setIsConfirmingDelete(false)}>
            Batal
          </Button>
        </div>
      ) : null}

      {!comment.isDeleted && !isEditing ? (
        <div className="mt-1.5 flex items-center gap-3">
          <button
            onClick={() => likeMutation.mutate()}
            disabled={likeMutation.isPending}
            className={cn('flex items-center gap-1 text-xs text-muted hover:text-danger', comment.isLiked && 'text-danger')}
          >
            <Heart className={cn('h-3.5 w-3.5', comment.isLiked && 'fill-danger')} /> {comment.likeCount}
          </button>
          <button onClick={() => setIsReplying((v) => !v)} className="text-xs font-semibold text-primary hover:underline">
            Balas
          </button>
        </div>
      ) : null}

      {isReplying ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (replyValue.trim().length === 0) return;
            replyMutation.mutate(replyValue.trim());
          }}
          className="mt-2 flex gap-2"
        >
          <Input
            autoFocus
            placeholder={`Balas ${comment.author.name}...`}
            value={replyValue}
            onChange={(e) => setReplyValue(e.target.value)}
          />
          <Button type="submit" size="sm" disabled={replyMutation.isPending}>
            Kirim
          </Button>
        </form>
      ) : null}

      {comment.replies && comment.replies.length > 0 ? (
        <div className={cn('mt-3 flex flex-col gap-2 border-l-2 border-border pl-3')}>
          {comment.replies.map((reply) => (
            <CommentItem key={reply.id} postId={postId} comment={reply} currentUserId={currentUserId} threadRootId={threadRootId} />
          ))}
        </div>
      ) : null}
    </div>
  );
}
