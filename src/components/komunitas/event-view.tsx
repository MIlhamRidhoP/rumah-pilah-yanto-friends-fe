'use client';

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CalendarDays, CheckCircle2, ChevronRight, MapPin, Users } from 'lucide-react';
import { AppBar } from '@/components/app-shell/app-bar';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useApi } from '@/hooks/use-api';
import { ApiError } from '@/lib/api-client';
import { formatDateTime } from '@/lib/format';
import { useActiveMembership } from '@/hooks/use-active-membership';
import type { PaginatedData } from '@green-community/types';

interface EventItem {
  id: string;
  title: string;
  description: string;
  location: string | null;
  startsAt: string;
  endsAt: string | null;
  pointsReward: number;
  pointsAwardedAt?: string | null;
  capacity: number | null;
  participantCount: number;
  isRegistered: boolean;
}

interface EventParticipantRow {
  id: string;
  registeredAt: string;
  qualifiedAt?: string | null;
  membership: { id: string; memberCode: string | null; user: { name: string } };
}

interface EventDetailResponse {
  id: string;
  pointsAwardedAt?: string | null;
  participants: EventParticipantRow[];
}

/** Isi Event Komunitas. `embedded` = dipakai di tab Komunitas (tanpa AppBar sendiri). */
export function EventView({ embedded = false }: { embedded?: boolean }) {
  const { data: session } = useSession();
  const api = useApi();
  const queryClient = useQueryClient();
  const [when, setWhen] = useState<'upcoming' | 'past'>('upcoming');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { membership, memberships } = useActiveMembership();
  const isPengurus = membership?.role === 'PENGURUS';
  // UK11: poin event masuk ke dompet peserta, jadi pendaftaran memakai keanggotaan ANGGOTA orang ini di komunitas peran aktif
  // (bukan keanggotaan PENGURUS/PETUGAS yang dompetnya tidak tampil di mana pun). Server memetakan hal yang sama.
  const participantMembership =
    membership?.role === 'ANGGOTA'
      ? membership
      : memberships.find((m) => m.role === 'ANGGOTA' && m.komunitasId === membership?.komunitasId);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['events', when],
    queryFn: () => api<PaginatedData<EventItem>>('/events', { query: { when, pageSize: 30 } }),
    enabled: !!session
  });

  // Keputusan tim No. 37: pengurus komunitas melihat peserta dari komunitasnya dan mencentang yang memenuhi syarat poin.
  const pengurusDetailQuery = useQuery({
    queryKey: ['event-participants-pengurus', selectedId],
    queryFn: () => api<EventDetailResponse>(`/events/${selectedId}`),
    enabled: !!session && !!selectedId && isPengurus
  });

  const qualificationMutation = useMutation({
    mutationFn: ({ eventId, participantId, qualified }: { eventId: string; participantId: string; qualified: boolean }) =>
      api(`/events/${eventId}/participants/${participantId}/qualification`, { method: 'PATCH', body: { qualified } }),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['event-participants-pengurus', vars.eventId] });
      toast.success(vars.qualified ? 'Peserta ditandai memenuhi syarat' : 'Tanda memenuhi syarat dicabut');
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Gagal memperbarui status peserta')
  });

  // Derive the open event from the live list so it reflects registration changes, and the
  // dialog closes on its own if the event drops out of the current tab.
  const selected = data?.items.find((e) => e.id === selectedId) ?? null;

  const registerMutation = useMutation({
    mutationFn: (eventId: string) => api(`/events/${eventId}/register`, { method: 'POST', body: { membershipId: participantMembership?.membershipId } }),
    onSuccess: () => {
      toast.success('Berhasil daftar event');
      queryClient.invalidateQueries({ queryKey: ['events'] });
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Gagal daftar event');
    }
  });

  const cancelMutation = useMutation({
    mutationFn: (eventId: string) => api(`/events/${eventId}/register`, {
        method: 'DELETE',
        body: { membershipId: participantMembership?.membershipId ?? membership?.membershipId }
      }),
    onSuccess: () => {
      toast.success('Pendaftaran event dibatalkan');
      queryClient.invalidateQueries({ queryKey: ['events'] });
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Gagal membatalkan pendaftaran');
    }
  });

  return (
    <div>
      {embedded ? null : <AppBar title="Event Komunitas" subtitle="Ikuti kegiatan & workshop" />}
      <div className="px-4 pt-4">
        <Tabs value={when} onValueChange={(v) => setWhen(v as 'upcoming' | 'past')}>
          <TabsList>
            <TabsTrigger value="upcoming">Akan Datang</TabsTrigger>
            <TabsTrigger value="past">Selesai</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <div className="flex flex-col gap-3 p-4">
        {isLoading ? <p className="text-sm text-muted">Memuat event...</p> : null}
        {isError ? (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <p className="text-sm text-muted">Gagal memuat daftar event.</p>
            <Button size="sm" variant="outline" onClick={() => refetch()}>
              Coba Lagi
            </Button>
          </div>
        ) : null}
        {!isLoading && !isError && data?.items.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted">
            {when === 'upcoming' ? 'Belum ada event yang akan datang.' : 'Belum ada event yang selesai.'}
          </p>
        ) : null}
        {data?.items.map((event) => (
          <Card key={event.id}>
            <CardContent className="p-0">
              <button
                type="button"
                onClick={() => setSelectedId(event.id)}
                className="flex w-full items-start gap-2 p-5 text-left transition-colors active:bg-surface"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-ink">{event.title}</h3>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {event.isRegistered ? (
                        <Badge variant="default" className="flex items-center gap-1">
                          <CheckCircle2 className="h-3 w-3" /> Terdaftar
                        </Badge>
                      ) : null}
                      {event.pointsReward > 0 ? <Badge variant="gold">+{event.pointsReward} poin</Badge> : null}
                    </div>
                  </div>
                  <p className="line-clamp-2 text-xs text-muted">{event.description}</p>
                  <div className="flex flex-col gap-1 text-xs text-ink-2">
                    <span className="flex items-center gap-1.5">
                      <CalendarDays className="h-3.5 w-3.5 text-primary" /> {formatDateTime(event.startsAt)}
                    </span>
                    {event.location ? (
                      <span className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-primary" /> {event.location}
                      </span>
                    ) : null}
                    <span className="flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-primary" /> {event.participantCount}
                      {event.capacity ? ` / ${event.capacity}` : ''} peserta
                    </span>
                  </div>
                </div>
                <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
              </button>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelectedId(null)}>
        <DialogContent>
          {selected ? (
            <>
              <DialogHeader>
                <DialogTitle>{selected.title}</DialogTitle>
                <DialogDescription className="flex flex-wrap items-center gap-1.5">
                  {selected.isRegistered ? (
                    <Badge variant="default" className="flex items-center gap-1">
                      <CheckCircle2 className="h-3 w-3" /> Terdaftar
                    </Badge>
                  ) : null}
                  {selected.pointsReward > 0 ? <Badge variant="gold">+{selected.pointsReward} poin</Badge> : null}
                </DialogDescription>
              </DialogHeader>

              <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink-2">{selected.description}</p>

              <div className="mt-1 flex flex-col gap-2 rounded-lg bg-surface p-3 text-xs text-ink-2">
                <span className="flex items-center gap-1.5">
                  <CalendarDays className="h-3.5 w-3.5 text-primary" /> Mulai {formatDateTime(selected.startsAt)}
                </span>
                {selected.endsAt ? (
                  <span className="flex items-center gap-1.5">
                    <CalendarDays className="h-3.5 w-3.5 text-primary" /> Selesai {formatDateTime(selected.endsAt)}
                  </span>
                ) : null}
                {selected.location ? (
                  <span className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-primary" /> {selected.location}
                  </span>
                ) : null}
                <span className="flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-primary" /> {selected.participantCount}
                  {selected.capacity ? ` / ${selected.capacity}` : ''} peserta terdaftar
                </span>
              </div>

              {isPengurus ? (
                <div className="mt-2 rounded-lg border border-border bg-card p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-ink">Peserta Komunitas Anda</h4>
                    {pengurusDetailQuery.data ? (
                      <span className="text-[11px] font-semibold text-primary">
                        {pengurusDetailQuery.data.participants.filter((p) => !!p.qualifiedAt).length}/
                        {pengurusDetailQuery.data.participants.length} memenuhi syarat
                      </span>
                    ) : null}
                  </div>
                  {pengurusDetailQuery.isLoading ? (
                    <p className="py-2 text-center text-xs text-muted">Memuat daftar peserta...</p>
                  ) : pengurusDetailQuery.isError ? (
                    <p className="py-2 text-center text-xs text-muted">Gagal memuat daftar peserta.</p>
                  ) : (pengurusDetailQuery.data?.participants.length ?? 0) === 0 ? (
                    <p className="py-2 text-center text-xs text-muted">Belum ada anggota komunitas Anda yang mendaftar.</p>
                  ) : (
                    <ul className="flex max-h-48 flex-col divide-y divide-border overflow-y-auto">
                      {pengurusDetailQuery.data!.participants.map((p) => {
                        const checked = !!p.qualifiedAt;
                        const locked = !!(pengurusDetailQuery.data?.pointsAwardedAt ?? selected.pointsAwardedAt);
                        return (
                          <li key={p.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                            <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                              <input
                                type="checkbox"
                                className="h-4 w-4 accent-primary"
                                checked={checked}
                                disabled={locked || qualificationMutation.isPending}
                                onChange={(e) =>
                                  qualificationMutation.mutate({
                                    eventId: selected.id,
                                    participantId: p.id,
                                    qualified: e.target.checked
                                  })
                                }
                              />
                              <span className="truncate font-semibold text-ink">{p.membership.user.name}</span>
                            </label>
                            <span className={`shrink-0 text-[11px] font-semibold ${checked ? 'text-primary' : 'text-muted'}`}>
                              {checked ? 'Memenuhi syarat' : 'Belum dicentang'}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              ) : null}

              {(() => {
                const hasStarted = new Date(selected.startsAt).getTime() <= Date.now();
                if (selected.isRegistered) {
                  if (selected.pointsAwardedAt) {
                    return (
                      <p className="mt-3 rounded-lg bg-surface px-3 py-2 text-center text-xs text-muted">
                        Poin event ini sudah dibagikan, sehingga pendaftaran tidak dapat dibatalkan.
                      </p>
                    );
                  }
                  if (when === 'upcoming' && !hasStarted) {
                    return (
                      <Button
                        variant="danger"
                        className="mt-3 w-full"
                        disabled={cancelMutation.isPending}
                        onClick={() => cancelMutation.mutate(selected.id)}
                      >
                        Batalkan Pendaftaran
                      </Button>
                    );
                  }
                  return null;
                }
                if (hasStarted || when === 'past') {
                  return (
                    <p className="mt-3 rounded-lg bg-surface px-3 py-2 text-center text-xs text-muted">
                      Pendaftaran ditutup karena event sudah dimulai.
                    </p>
                  );
                }
                return (
                  <Button
                    className="mt-3 w-full"
                    disabled={registerMutation.isPending || !participantMembership}
                    onClick={() => registerMutation.mutate(selected.id)}
                  >
                    Daftar Event
                  </Button>
                );
              })()}
              {when === 'upcoming' && !membership ? (
                <p className="mt-2 text-center text-[11px] text-muted">Gabung komunitas dulu untuk mendaftar event.</p>
              ) : when === 'upcoming' && !participantMembership && !selected.isRegistered ? (
                <p className="mt-2 text-center text-[11px] text-muted">
                  Event diikuti sebagai Anggota, karena poin event masuk ke saldo poin Anggota. Akun ini belum terdaftar sebagai Anggota di{' '}
                  {membership?.komunitasName ?? 'komunitas ini'}, jadi belum bisa mendaftar.
                </p>
              ) : null}
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
