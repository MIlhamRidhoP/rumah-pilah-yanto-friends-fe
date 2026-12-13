'use client';

import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Pencil, Star, Trash2 } from 'lucide-react';
import { AppBar } from '@/components/app-shell/app-bar';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { formatDate, formatKg } from '@/lib/format';
import { cn } from '@/lib/utils';
import { RatingAnggota1 } from '@/components/anggota-1/profil-rating';

interface RatingItem {
  id: string;
  score: number;
  comment: string | null;
  createdAt: string;
  author: { id: string; name: string };
}

interface RatingListResponse {
  items: RatingItem[];
  total: number;
  page: number;
  pageSize: number;
  averageScore: number;
}

function RatingLama() {
  const api = useApi();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const { membership } = useActiveMembership();
  const komunitasId = membership?.komunitasId;
  const myId = session?.user?.id;
  const confirm = useConfirm();

  // Keputusan tim No. 72: bintang awal kosong (0), pengguna memilih nilai sendiri sebelum mengirim.
  const [score, setScore] = useState(0);
  const [comment, setComment] = useState('');
  const [prefilled, setPrefilled] = useState(false);

  const { data } = useQuery({
    queryKey: ['ratings', komunitasId],
    queryFn: () => api<RatingListResponse>('/community-feed/ratings', { query: { komunitasId, pageSize: 20 } }),
    enabled: !!komunitasId
  });

  const myRating = (data?.items ?? []).find((r) => r.author.id === myId);

  // Prefill the form once with the viewer's existing rating so submitting again updates it.
  useEffect(() => {
    if (myRating && !prefilled) {
      setScore(myRating.score);
      setComment(myRating.comment ?? '');
      setPrefilled(true);
    }
  }, [myRating, prefilled]);

  const submitRating = useMutation({
    mutationFn: () => api('/community-feed/ratings', { method: 'POST', body: { komunitasId, score, comment: comment || undefined } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ratings', komunitasId] });
      toast.success(myRating ? 'Rating Anda diperbarui' : 'Terima kasih atas penilaian Anda');
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal mengirim rating')
  });

  const deleteRating = useMutation({
    mutationFn: (id: string) => api(`/community-feed/ratings/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ratings', komunitasId] });
      toast.success('Rating Anda dihapus');
      setScore(0);
      setComment('');
      setPrefilled(false);
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal menghapus rating')
  });

  async function handleDeleteRating(id: string) {
    const { confirmed } = await confirm({
      title: 'Hapus rating Anda?',
      description: 'Ulasan Anda untuk komunitas ini akan dihapus. Anda bisa memberi rating lagi nanti.',
      destructive: true,
      confirmLabel: 'Hapus Rating'
    });
    if (confirmed) deleteRating.mutate(id);
  }

  return (
    <div>
      <AppBar title="Beri Rating Komunitas" subtitle={membership?.komunitasName} />

      <div className="p-4">
        <Card className="mb-4">
          <CardContent className="flex items-center justify-between p-4">
            <div>
              <div className="text-xs text-muted">Rata-rata Rating Komunitas</div>
              <div className="font-display text-2xl font-extrabold text-ink">{formatKg(data?.averageScore ?? 0)} / 5</div>
            </div>
            <div className="text-xs text-muted">{data?.total ?? 0} ulasan</div>
          </CardContent>
        </Card>

        <Card className="mb-4">
          <CardContent className="p-4">
            <p className="mb-3 text-sm font-bold text-ink">
              {myRating ? 'Perbarui penilaian Anda untuk komunitas ini' : 'Bagaimana pengalaman Anda dengan komunitas ini?'}
            </p>
            {/* UR09: tiap bintang bertarget 44px dan menyatakan pilihan (aria-pressed). */}
            <div className="mb-2 flex justify-center gap-1" role="group" aria-label="Nilai bintang">
              {[1, 2, 3, 4, 5].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setScore(s)}
                  aria-label={`${s} bintang`}
                  aria-pressed={s === score}
                  className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-surface"
                >
                  <Star className={cn('h-8 w-8', s <= score ? 'fill-gold text-gold' : 'text-border')} />
                </button>
              ))}
            </div>
            {score < 1 ? (
              <p className="mb-3 text-center text-xs text-muted">Pilih jumlah bintang terlebih dahulu</p>
            ) : (
              <div className="mb-3" />
            )}
            <Textarea
              value={comment}
              maxLength={500}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Tulis komentar tentang layanan komunitas (opsional)"
              className="mb-3"
            />
            <Button className="w-full" disabled={score < 1 || submitRating.isPending} onClick={() => submitRating.mutate()}>
              {submitRating.isPending ? 'Mengirim...' : myRating ? 'Perbarui Rating' : 'Kirim Rating'}
            </Button>
            {myRating ? (
              <Button
                variant="ghost"
                className="mt-2 w-full text-danger"
                disabled={deleteRating.isPending}
                onClick={() => handleDeleteRating(myRating.id)}
              >
                <Trash2 className="mr-1.5 h-4 w-4" /> Hapus Rating Saya
              </Button>
            ) : null}
          </CardContent>
        </Card>

        <h3 className="mb-2 font-display text-sm font-bold text-ink">Ulasan Terbaru</h3>
        <div className="flex flex-col gap-2">
          {(data?.items ?? []).map((r) => (
            <Card key={r.id}>
              <CardContent className="p-3.5">
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-sm font-bold text-ink">
                    {r.author.name}
                    {r.author.id === myId ? <span className="ml-1 text-[11px] font-normal text-primary">(Anda)</span> : null}
                  </span>
                  <span className="text-xs text-muted">{formatDate(r.createdAt)}</span>
                </div>
                <div className="mb-1 flex gap-0.5">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star key={s} className={cn('h-3.5 w-3.5', s <= r.score ? 'fill-gold text-gold' : 'text-border')} />
                  ))}
                </div>
                {r.comment ? <p className="text-sm text-ink-2">{r.comment}</p> : null}
                {r.author.id === myId ? (
                  <div className="mt-2 flex gap-1">
                    <button
                      onClick={() => {
                        setScore(r.score);
                        setComment(r.comment ?? '');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-full px-3 text-xs font-semibold text-muted hover:bg-surface"
                    >
                      <Pencil className="h-3 w-3" /> Edit
                    </button>
                    <button
                      onClick={() => handleDeleteRating(r.id)}
                      disabled={deleteRating.isPending}
                      className="flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-full px-3 text-xs font-semibold text-danger hover:bg-danger-soft disabled:opacity-40"
                    >
                      <Trash2 className="h-3 w-3" /> Hapus
                    </button>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ))}
          {(data?.items.length ?? 0) === 0 ? <p className="py-6 text-center text-sm text-muted">Belum ada ulasan.</p> : null}
        </div>
      </div>
    </div>
  );
}

/** Peran aktif ANGGOTA memakai Rating Anggota 1.0; peran lain tetap layar lama. */
export default function RatingPage() {
  const { membership } = useActiveMembership();
  return membership?.role === 'ANGGOTA' ? <RatingAnggota1 /> : <RatingLama />;
}
