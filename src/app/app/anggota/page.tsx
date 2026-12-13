'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Check, ChevronLeft, ChevronRight, Clock, Info, Mail, Recycle, Search, UserPlus, Wallet, X } from 'lucide-react';
import { AppBar } from '@/components/app-shell/app-bar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { KOMUNITAS_ROLE_SHORT_LABEL, wasteTypeLabel } from '@/lib/labels';
import { depositDate } from '@/lib/contribution';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useApi } from '@/hooks/use-api';
import { DaftarAnggotaStaf1 } from '@/components/staf-1/anggota';
import { ApiError } from '@/lib/api-client';
import { useActiveMembership } from '@/hooks/use-active-membership';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { formatDate, formatKg, formatNumber } from '@/lib/format';
import { avatarColor, cn, displayName, initialsOf } from '@/lib/utils';
import { saveScannedMember } from '@/lib/scan-handoff';
import { anggotaProfileKey, WAITING_POLL_MS } from '@/lib/query-keys';
import type { AnggotaPublicProfile, KomunitasJoinRequestSummary, PaginatedData, WasteTransactionSummary } from '@green-community/types';

type TabKey = 'semua' | 'pengurus' | 'pencatat' | 'anggota' | 'permintaan';

interface MemberRow {
  id: string;
  role: 'PENGURUS' | 'PETUGAS' | 'ANGGOTA';
  memberCode: string | null;
  rtRw: string | null;
  status: string;
  joinedAt: string;
  user: { id: string; name: string; email: string };
}

interface Person {
  userId: string;
  user: { id: string; name: string; email: string };
  roles: MemberRow['role'][];
  memberships: MemberRow[];
  anggotaMembershipId?: string;
  joinedAt: string;
}

// E08: label peran dari satu peta di lib/labels.ts (bentuk pendek), bukan "Pencatat".
const ROLE_LABEL = KOMUNITAS_ROLE_SHORT_LABEL as Record<MemberRow['role'], string>;
const ROLE_BADGE_VARIANT: Record<MemberRow['role'], 'gold' | 'plastic' | 'default'> = {
  PENGURUS: 'gold',
  PETUGAS: 'plastic',
  ANGGOTA: 'default'
};
const ROLE_TEXT_COLOR: Record<MemberRow['role'], string> = { PENGURUS: 'text-gold-deep', PETUGAS: 'text-plastic', ANGGOTA: 'text-primary' };

/** Compact relative time for the join-request queue ("Baru saja", "3 jam lalu"); falls back to a full date past ~30 days. */
function timeAgo(iso: string): string {
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return 'Baru saja';
  if (min < 60) return `${min} menit lalu`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} jam lalu`;
  const day = Math.floor(hr / 24);
  if (day < 30) return `${day} hari lalu`;
  return formatDate(iso);
}

function groupByPerson(rows: MemberRow[]): Person[] {
  const byUser = new Map<string, Person>();
  for (const row of rows) {
    const existing = byUser.get(row.user.id);
    if (existing) {
      existing.memberships.push(row);
      if (row.role === 'ANGGOTA') existing.anggotaMembershipId = row.id;
      if (row.joinedAt < existing.joinedAt) existing.joinedAt = row.joinedAt;
    } else {
      byUser.set(row.user.id, {
        userId: row.user.id,
        user: row.user,
        roles: [],
        memberships: [row],
        anggotaMembershipId: row.role === 'ANGGOTA' ? row.id : undefined,
        joinedAt: row.joinedAt
      });
    }
  }
  for (const person of byUser.values()) {
    person.roles = Array.from(new Set(person.memberships.filter((m) => m.status === 'ACTIVE').map((m) => m.role)));
  }
  return Array.from(byUser.values());
}

function AnggotaPageLama() {
  const { data: session } = useSession();
  const api = useApi();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { membership } = useActiveMembership();
  const canManage = membership?.role === 'PENGURUS' || membership?.role === 'PETUGAS';
  const isPengurus = membership?.role === 'PENGURUS';
  const confirm = useConfirm();

  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<TabKey>('semua');
  const [showInactive, setShowInactive] = useState(false);
  // UG22: tautan "Petugas (N)" di Home Pengurus membuka tab Pencatat lewat ?tab=pencatat (dibaca sekali saat dibuka).
  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get('tab');
    if (fromUrl === 'pengurus' || fromUrl === 'pencatat' || fromUrl === 'anggota') setTab(fromUrl);
  }, []);
  const [reqTab, setReqTab] = useState<'pending' | 'rejected'>('pending');
  const [addOpen, setAddOpen] = useState(false);
  const [addRole, setAddRole] = useState<MemberRow['role']>('ANGGOTA');
  const [form, setForm] = useState({ email: '', name: '', phone: '', rtRw: '', password: '' });
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [selectedMember, setSelectedMember] = useState<Person | null>(null);

  const query = useQuery({
    queryKey: ['members', membership?.komunitasId, 'all'],
    queryFn: () =>
      api<{ items: MemberRow[]; total: number }>(`/komunitas/${membership?.komunitasId}/members`, { query: { pageSize: 300 } }),
    enabled: !!membership
  });

  const memberTxQuery = useQuery({
    queryKey: ['member-transactions', membership?.komunitasId, selectedMember?.anggotaMembershipId],
    queryFn: () =>
      api<PaginatedData<WasteTransactionSummary>>('/waste-transactions', {
        query: { komunitasId: membership?.komunitasId, anggotaMembershipId: selectedMember?.anggotaMembershipId, pageSize: 200 }
      }),
    enabled: !!membership?.komunitasId && !!selectedMember?.anggotaMembershipId
  });

  // UP08: angka ringkasan anggota satu sumber dengan profil /app/anggota/[id] (setoran terverifikasi, semua komunitas), bukan
  // jumlah semua status dari 200 baris komunitas ini.
  const memberProfileQuery = useQuery({
    queryKey: anggotaProfileKey(selectedMember?.anggotaMembershipId ?? undefined),
    queryFn: () => api<AnggotaPublicProfile>(`/leaderboard/anggota/${selectedMember?.anggotaMembershipId}/profile`),
    enabled: !!selectedMember?.anggotaMembershipId
  });

  const rows = query.data?.items ?? [];
  const people = useMemo(() => groupByPerson(rows), [query.data]);
  const pengurusCount = people.filter((p) => p.roles.includes('PENGURUS')).length;
  const pencatatCount = people.filter((p) => p.roles.includes('PETUGAS')).length;
  const anggotaCount = people.filter((p) => p.roles.includes('ANGGOTA')).length;
  const activeCountByRole: Record<MemberRow['role'], number> = {
    PENGURUS: rows.filter((m) => m.role === 'PENGURUS' && m.status === 'ACTIVE').length,
    PETUGAS: rows.filter((m) => m.role === 'PETUGAS' && m.status === 'ACTIVE').length,
    ANGGOTA: rows.filter((m) => m.role === 'ANGGOTA' && m.status === 'ACTIVE').length
  };
  // Keputusan tim No. 17 & 32: satu komunitas boleh punya lebih dari satu pengurus; pengurus bisa menentukan kata sandi warga saat membuat akun.
  const addMutation = useMutation({
    mutationFn: async () => {
      return api<{ invited?: boolean; membership?: MemberRow; tempPassword?: string }>(`/komunitas/${membership?.komunitasId}/members`, {
        method: 'POST',
        body: {
          email: form.email,
          name: form.name,
          phone: form.phone || undefined,
          rtRw: form.rtRw || undefined,
          password: form.password.trim() || undefined,
          role: addRole
        }
      });
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['members', membership?.komunitasId, 'all'] });
      queryClient.invalidateQueries({ queryKey: ['komunitas-invitations', membership?.komunitasId] });
      if (data.invited) {
        setAddOpen(false);
        toast.success('Undangan terkirim — akun yang sudah terdaftar harus menerima undangan lebih dulu');
      } else if (data.tempPassword) {
        setTempPassword(data.tempPassword);
        toast.success(`${ROLE_LABEL[addRole]} ditambahkan`);
      } else {
        setAddOpen(false);
        toast.success(`${ROLE_LABEL[addRole]} ditambahkan`);
      }
      setForm({ email: '', name: '', phone: '', rtRw: '', password: '' });
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : `Gagal menambahkan ${ROLE_LABEL[addRole].toLowerCase()}`)
  });

  const statusMutation = useMutation({
    mutationFn: ({ membershipId, status }: { membershipId: string; status: 'ACTIVE' | 'INACTIVE'; role: MemberRow['role'] }) =>
      api(`/komunitas/${membership?.komunitasId}/members/${membershipId}/status`, { method: 'PATCH', body: { status } }),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['members', membership?.komunitasId, 'all'] });
      toast.success(`${ROLE_LABEL[variables.role]} ${variables.status === 'ACTIVE' ? 'diaktifkan kembali' : 'dinonaktifkan'}`);
      setSelectedMember(null);
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : 'Gagal memperbarui status')
  });

  const deleteMutation = useMutation({
    mutationFn: ({ membershipId }: { membershipId: string; role: MemberRow['role'] }) =>
      api(`/komunitas/${membership?.komunitasId}/members/${membershipId}`, { method: 'DELETE' }),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['members', membership?.komunitasId, 'all'] });
      toast.success(`Dikeluarkan sebagai ${ROLE_LABEL[variables.role]} dari komunitas ini`);
      setSelectedMember(null);
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : 'Gagal mengeluarkan dari komunitas')
  });

  const promoteMutation = useMutation({
    mutationFn: async ({ person, role }: { person: Person; role: 'PENGURUS' | 'PETUGAS' }) => {
      await api(`/komunitas/${membership?.komunitasId}/members`, {
        method: 'POST',
        body: { name: person.user.name, email: person.user.email, role }
      });
      return { role };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['members', membership?.komunitasId, 'all'] });
      toast.success(`${ROLE_LABEL[data.role]} ditambahkan untuk anggota ini`);
      setSelectedMember(null);
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : 'Gagal menambahkan peran')
  });

  const joinRequestsQuery = useQuery({
    queryKey: ['join-requests', membership?.komunitasId],
    queryFn: () =>
      api<KomunitasJoinRequestSummary[]>(`/komunitas/${membership?.komunitasId}/join-requests`, { query: { status: 'PENDING' } }),
    enabled: isPengurus && !!membership,
    // UI02: permintaan bergabung baru dari calon anggota tampil tanpa pindah halaman.
    refetchInterval: WAITING_POLL_MS
  });

  const rejectedRequestsQuery = useQuery({
    queryKey: ['join-requests', membership?.komunitasId, 'rejected'],
    queryFn: () =>
      api<KomunitasJoinRequestSummary[]>(`/komunitas/${membership?.komunitasId}/join-requests`, { query: { status: 'REJECTED' } }),
    enabled: isPengurus && !!membership && tab === 'permintaan'
  });

  // Keputusan tim No. 16: daftar undangan masuk komunitas yang menunggu persetujuan calon anggota.
  const invitationsQuery = useQuery({
    queryKey: ['komunitas-invitations', membership?.komunitasId],
    queryFn: () =>
      api<{ id: string; email: string; role: MemberRow['role']; status: string; expiresAt: string; createdAt: string }[]>(
        `/komunitas/${membership?.komunitasId}/invitations`
      ),
    enabled: isPengurus && !!membership
  });

  const cancelInvitationMutation = useMutation({
    mutationFn: (invitationId: string) => api(`/komunitas/${membership?.komunitasId}/invitations/${invitationId}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['komunitas-invitations', membership?.komunitasId] });
      toast.success('Undangan dibatalkan');
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : 'Gagal membatalkan undangan')
  });

  const [rejectTarget, setRejectTarget] = useState<{ id: string; name: string } | null>(null);
  const [rejectPreset, setRejectPreset] = useState<string>('Di luar wilayah RT/RW komunitas');
  const [rejectCustom, setRejectCustom] = useState<string>('');

  const REJECT_PRESETS = [
    'Di luar wilayah RT/RW komunitas',
    'Kuota anggota sementara penuh',
    'Data pendaftaran belum lengkap',
    'Lainnya'
  ] as const;

  const resolveJoinRequestMutation = useMutation({
    mutationFn: ({ id, status, reason }: { id: string; status: 'APPROVED' | 'REJECTED'; reason?: string }) =>
      api(`/komunitas/${membership?.komunitasId}/join-requests/${id}`, {
        method: 'PATCH',
        body: { status, ...(reason ? { reason } : {}) }
      }),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['join-requests', membership?.komunitasId] });
      if (variables.status === 'APPROVED') {
        queryClient.invalidateQueries({ queryKey: ['members', membership?.komunitasId, 'all'] });
      }
      if (variables.status === 'REJECTED') {
        setRejectTarget(null);
        setRejectCustom('');
      }
      toast.success(variables.status === 'APPROVED' ? 'Permintaan diterima' : 'Permintaan ditolak');
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : 'Gagal memperbarui permintaan')
  });

  const TAB_ROLE: Record<'pengurus' | 'pencatat' | 'anggota', MemberRow['role']> = {
    pengurus: 'PENGURUS',
    pencatat: 'PETUGAS',
    anggota: 'ANGGOTA'
  };

  // UG16: orang yang semua perannya nonaktif disembunyikan dari "Semua" dan jumlah, kecuali diminta; tetap diberi lencana Nonaktif.
  const activePeople = people.filter((p) => p.roles.length > 0);
  const inactiveCount = people.length - activePeople.length;
  // UP07: pencarian sesuai placeholder: nama, RT/RW, kode anggota (dan email, seperti sebelumnya).
  const term = search.trim().toLowerCase();
  const matches = (p: Person) =>
    !term ||
    p.user.name.toLowerCase().includes(term) ||
    p.user.email.toLowerCase().includes(term) ||
    p.memberships.some((m) => (m.rtRw ?? '').toLowerCase().includes(term) || (m.memberCode ?? '').toLowerCase().includes(term));
  const items = (showInactive ? people : activePeople)
    .filter((p) => tab === 'semua' || tab === 'permintaan' || p.roles.includes(TAB_ROLE[tab]))
    .filter(matches);

  return (
    <div>
      <AppBar title="Anggota Komunitas" subtitle="Cari · Catat setoran · Kelola" />

      <div className="p-4">
        {canManage && tab !== 'permintaan' ? (
          <div className="mb-3 flex items-center gap-2.5 rounded-lg bg-primary-50 p-3.5">
            <div className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-sm bg-primary text-white">
              <Info className="h-4 w-4" />
            </div>
            <p className="text-[11px] leading-relaxed text-primary-600">
              <strong>Mode operasional:</strong> tap anggota untuk lihat detail.
            </p>
          </div>
        ) : null}

        {tab !== 'permintaan' ? (
          <div className="mb-3 flex items-center justify-between rounded-lg bg-surface px-4 py-3">
            <div>
              <div className="font-display text-lg font-extrabold text-ink">{activePeople.length} orang</div>
              <div className="text-xs text-muted">
                aktif di {membership?.komunitasName}
                {inactiveCount > 0 ? ` · ${inactiveCount} nonaktif` : ''}
              </div>
            </div>
            {/* D11: menambah anggota (POST members) khusus Pengurus di BE; Petugas tidak lagi melihat tombol yang selalu 403. */}
            {isPengurus ? (
              <Button
                size="sm"
                className="h-11"
                onClick={() => {
                  setAddRole(isPengurus && (tab === 'pengurus' || tab === 'pencatat' || tab === 'anggota') ? TAB_ROLE[tab] : 'ANGGOTA');
                  setAddOpen(true);
                }}
              >
                <UserPlus className="mr-1.5 h-4 w-4" /> Undang
              </Button>
            ) : null}
          </div>
        ) : null}

        {tab === 'permintaan' ? (
          <div className="flex flex-col gap-2.5">
            <button
              onClick={() => setTab('semua')}
              className="-ml-1 flex min-h-11 items-center gap-1 self-start rounded-md px-1 text-[13px] font-semibold text-muted transition-colors hover:text-ink"
            >
              <ChevronLeft className="h-4 w-4" /> Kembali ke daftar anggota
            </button>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-base font-extrabold text-ink">Permintaan bergabung</h2>
              {(joinRequestsQuery.data?.length ?? 0) > 0 ? (
                <span className="rounded-full bg-gold-soft px-2 py-0.5 text-[11px] font-bold text-gold-deep">
                  {joinRequestsQuery.data!.length}
                </span>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface p-1">
              {(
                [
                  ['pending', 'Menunggu', joinRequestsQuery.data?.length ?? 0],
                  ['rejected', 'Ditolak', rejectedRequestsQuery.data?.length ?? 0]
                ] as ['pending' | 'rejected', string, number][]
              ).map(([key, label, count]) => (
                <button
                  key={key}
                  onClick={() => setReqTab(key)}
                  className={cn(
                    'min-h-11 rounded-lg text-[13px] font-semibold transition-colors',
                    reqTab === key ? 'bg-card text-ink shadow-sm' : 'text-muted'
                  )}
                >
                  {label} ({count})
                </button>
              ))}
            </div>

            {reqTab === 'pending' ? (
              <>
                {joinRequestsQuery.isLoading ? <p className="py-8 text-center text-sm text-muted">Memuat permintaan...</p> : null}

                {(joinRequestsQuery.data ?? []).map((r) => (
                  <div key={r.id} className="rounded-xl border border-border bg-card p-3.5">
                    <div className="flex items-center gap-3">
                      <div
                        className={cn(
                          'flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white ring-2 ring-gold/25',
                          avatarColor(r.user.id)
                        )}
                      >
                        {initialsOf(r.user.name)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-bold text-ink">{displayName(r.user.name)}</div>
                        <div className="truncate text-[11px] text-muted">{r.user.email}</div>
                        <div className="mt-0.5 flex items-center gap-1 text-[11px] text-muted">
                          <Clock className="h-3 w-3" /> {timeAgo(r.requestedAt)}
                        </div>
                      </div>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={resolveJoinRequestMutation.isPending}
                        onClick={() => {
                          setRejectPreset('Di luar wilayah RT/RW komunitas');
                          setRejectCustom('');
                          setRejectTarget({ id: r.id, name: displayName(r.user.name) });
                        }}
                      >
                        Tolak
                      </Button>
                      <Button
                        size="sm"
                        disabled={resolveJoinRequestMutation.isPending}
                        onClick={async () => {
                          const { confirmed } = await confirm({
                            title: `Terima ${displayName(r.user.name)} sebagai Anggota?`,
                            description: 'Pemohon langsung menjadi Anggota komunitas ini dan bisa mencatat setoran.',
                            confirmLabel: 'Terima'
                          });
                          if (confirmed) resolveJoinRequestMutation.mutate({ id: r.id, status: 'APPROVED' });
                        }}
                      >
                        <Check className="mr-1 h-4 w-4" /> Terima
                      </Button>
                    </div>
                  </div>
                ))}

                {joinRequestsQuery.isSuccess && (joinRequestsQuery.data?.length ?? 0) === 0 ? (
                  <div className="flex flex-col items-center gap-2 py-12 text-center">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface text-muted">
                      <UserPlus className="h-5 w-5" />
                    </div>
                    <p className="text-sm font-semibold text-ink-2">Tidak ada permintaan menunggu</p>
                    <p className="max-w-[240px] text-[11px] leading-relaxed text-muted">
                      Permintaan bergabung dari warga akan muncul di sini untuk kamu tinjau.
                    </p>
                  </div>
                ) : null}
              </>
            ) : (
              <>
                {rejectedRequestsQuery.isLoading ? <p className="py-8 text-center text-sm text-muted">Memuat riwayat...</p> : null}

                {(rejectedRequestsQuery.data ?? []).map((r) => (
                  <div key={r.id} className="flex items-center gap-3 rounded-xl border border-border bg-surface/60 p-3.5">
                    <div
                      className={cn(
                        'flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white opacity-60 grayscale',
                        avatarColor(r.user.id)
                      )}
                    >
                      {initialsOf(r.user.name)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-bold text-ink-2">{displayName(r.user.name)}</div>
                      <div className="truncate text-[11px] text-muted">{r.user.email}</div>
                      <div className="mt-0.5 flex items-center gap-1 text-[11px] text-muted">
                        <Clock className="h-3 w-3" /> Ditolak {timeAgo(r.resolvedAt ?? r.requestedAt)}
                      </div>
                      {(r as { rejectionReason?: string | null }).rejectionReason ? (
                        <div className="mt-0.5 text-[11px] text-danger">
                          Alasan: {(r as { rejectionReason?: string | null }).rejectionReason}
                        </div>
                      ) : null}
                    </div>
                    <Badge variant="danger">Ditolak</Badge>
                  </div>
                ))}

                {rejectedRequestsQuery.isSuccess && (rejectedRequestsQuery.data?.length ?? 0) === 0 ? (
                  <div className="flex flex-col items-center gap-2 py-12 text-center">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface text-muted">
                      <X className="h-5 w-5" />
                    </div>
                    <p className="text-sm font-semibold text-ink-2">Belum ada permintaan ditolak</p>
                    <p className="max-w-[240px] text-[11px] leading-relaxed text-muted">
                      Permintaan yang kamu tolak akan tercatat di sini. Warga tetap bisa mengajukan ulang.
                    </p>
                  </div>
                ) : null}
              </>
            )}
          </div>
        ) : (
          <>
            <div className="mb-3 flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2.5">
              <Search className="h-4 w-4 text-muted" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, RT/RW, atau kode anggota..."
                aria-label="Cari anggota"
                className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted"
              />
            </div>

            {isPengurus && (joinRequestsQuery.data?.length ?? 0) > 0 ? (
              <button
                onClick={() => setTab('permintaan')}
                className="mb-3 flex w-full items-center gap-3 rounded-xl border border-gold/40 bg-gold-soft px-3.5 py-3 text-left transition-colors hover:bg-gold-soft/70"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold text-white">
                  <UserPlus className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-bold text-gold-deep">
                    {joinRequestsQuery.data!.length} permintaan bergabung
                  </span>
                  <span className="block text-[11px] text-gold-deep/80">Menunggu persetujuan kamu</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-gold-deep" />
              </button>
            ) : null}

            {isPengurus && (invitationsQuery.data ?? []).filter((i) => i.status === 'PENDING').length > 0 ? (
              <div className="mb-3 rounded-xl border border-primary/25 bg-primary-50/40 p-3">
                <div className="mb-2 text-xs font-bold text-ink">
                  Undangan Menunggu Tanggapan ({(invitationsQuery.data ?? []).filter((i) => i.status === 'PENDING').length})
                </div>
                <div className="flex flex-col gap-1.5">
                  {(invitationsQuery.data ?? [])
                    .filter((i) => i.status === 'PENDING')
                    .map((inv) => (
                      <div key={inv.id} className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs">
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-ink">{inv.email}</div>
                          <div className="text-[11px] text-muted">
                            Peran: {ROLE_LABEL[inv.role]} · berlaku s.d. {formatDate(inv.expiresAt)}
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs text-danger"
                          disabled={cancelInvitationMutation.isPending}
                          onClick={() => cancelInvitationMutation.mutate(inv.id)}
                        >
                          Batalkan
                        </Button>
                      </div>
                    ))}
                </div>
              </div>
            ) : null}

            <div className="mb-3 grid grid-cols-4 gap-1 rounded-xl bg-surface p-1">
              {(
                [
                  ['semua', 'Semua', activePeople.length],
                  ['pengurus', ROLE_LABEL.PENGURUS, pengurusCount],
                  ['pencatat', ROLE_LABEL.PETUGAS, pencatatCount],
                  ['anggota', ROLE_LABEL.ANGGOTA, anggotaCount]
                ] as [TabKey, string, number][]
              ).map(([key, label, count]) => (
                <button
                  key={key}
                  onClick={() => setTab(key)}
                  className={cn(
                    'flex flex-col items-center rounded-lg py-1.5 transition-colors',
                    tab === key ? 'bg-card shadow-sm' : 'hover:bg-card/40'
                  )}
                >
                  <span className={cn('font-display text-base font-extrabold leading-none', tab === key ? 'text-ink' : 'text-ink-2')}>
                    {count}
                  </span>
                  <span className={cn('mt-0.5 text-[11px] font-semibold', tab === key ? 'text-ink' : 'text-muted')}>{label}</span>
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-2">
              {items.map((p) => {
                const rtRw = p.memberships.find((m) => m.rtRw)?.rtRw;
                const codes = p.memberships
                  .map((m) => m.memberCode)
                  .filter(Boolean)
                  .join(' · ');
                return (
                  <button
                    key={p.userId}
                    type="button"
                    onClick={() => canManage && setSelectedMember(p)}
                    disabled={!canManage}
                    className={cn(
                      'flex items-center justify-between rounded-xl border border-border bg-card p-3.5 text-left transition-colors',
                      canManage ? 'active:bg-surface' : ''
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={cn(
                          'flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white',
                          avatarColor(p.userId)
                        )}
                      >
                        {initialsOf(p.user.name)}
                      </div>
                      <div>
                        <div className="text-sm font-bold text-ink">{displayName(p.user.name)}</div>
                        <div className="text-[11px] text-muted">
                          {codes} {rtRw ? `· ${rtRw}` : ''} · Sejak {formatDate(p.joinedAt)}
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {p.roles.map((role) => (
                        <Badge key={role} variant={ROLE_BADGE_VARIANT[role]}>
                          {ROLE_LABEL[role]}
                        </Badge>
                      ))}
                      {p.roles.length === 0 ? <Badge variant="muted">Nonaktif</Badge> : null}
                      {canManage ? <ChevronRight className="h-4 w-4 text-muted" /> : null}
                    </div>
                  </button>
                );
              })}
              {items.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted">{term ? `Tidak ada hasil untuk "${search.trim()}".` : 'Belum ada anggota.'}</p>
              ) : null}
              {inactiveCount > 0 && tab === 'semua' ? (
                <Button variant="outline" size="sm" className="mt-1 self-center" onClick={() => setShowInactive((v) => !v)}>
                  {showInactive ? 'Sembunyikan yang nonaktif' : `Tampilkan ${inactiveCount} orang nonaktif`}
                </Button>
              ) : null}
            </div>
          </>
        )}
      </div>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tambah {ROLE_LABEL[addRole]}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            {isPengurus ? (
              <div>
                <Label>Peran</Label>
                <div className="flex gap-2">
                  {(['ANGGOTA', 'PETUGAS', 'PENGURUS'] as MemberRow['role'][]).map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => setAddRole(role)}
                      className={`flex-1 rounded-lg border px-3 py-2 text-[13px] font-semibold transition-colors ${addRole === role ? 'border-ink bg-ink text-white' : 'border-border bg-surface text-muted'}`}
                    >
                      {ROLE_LABEL[role]}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            <div>
              <Label htmlFor="tambah-nama">Nama</Label>
              <Input id="tambah-nama" value={form.name} maxLength={120} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} />
            </div>
            <div>
              <Label htmlFor="tambah-email">Email</Label>
              <Input id="tambah-email" type="email" value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} />
              {form.email.trim() !== '' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()) ? (
                <p className="mt-1 text-[11px] text-danger">Format email tidak valid.</p>
              ) : null}
            </div>
            <div>
              <Label htmlFor="tambah-hp">Nomor HP (opsional)</Label>
              <Input
                id="tambah-hp"
                inputMode="numeric"
                value={form.phone}
                maxLength={20}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value.replace(/[^\d+]/g, '') }))}
              />
            </div>
            {addRole === 'ANGGOTA' ? (
              <div>
                <Label htmlFor="tambah-rtrw">RT/RW (opsional)</Label>
                <Input id="tambah-rtrw" value={form.rtRw} maxLength={20} onChange={(e) => setForm((p) => ({ ...p, rtRw: e.target.value }))} />
              </div>
            ) : null}
            <div>
              <Label htmlFor="tambah-sandi">Kata Sandi Akun Baru (opsional)</Label>
              <Input
                id="tambah-sandi"
                type="text"
                autoComplete="new-password"
                placeholder="Minimal 6 karakter (kosongkan untuk otomatis)"
                value={form.password}
                maxLength={72}
                onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
              />
              {form.password.trim() !== '' && form.password.trim().length < 6 ? (
                <p className="mt-1 text-[11px] text-danger">Kata sandi minimal 6 karakter.</p>
              ) : (
                <p className="mt-1 text-[11px] text-muted">
                  Untuk akun baru, warga dapat langsung masuk dengan sandi ini tanpa wajib menggantinya. Diabaikan jika email sudah terdaftar.
                </p>
              )}
            </div>
            <Button
              disabled={
                addMutation.isPending ||
                !form.name.trim() ||
                !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()) ||
                (form.password.trim() !== '' && form.password.trim().length < 6)
              }
              onClick={() => addMutation.mutate()}
            >
              {addMutation.isPending ? 'Menyimpan...' : 'Tambahkan'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!tempPassword} onOpenChange={(open) => !open && (setTempPassword(null), setAddOpen(false))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{ROLE_LABEL[addRole]} Ditambahkan</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted">Sandi untuk akun baru ini:</p>
          <div className="rounded-lg bg-surface p-3 text-center font-display text-lg font-bold tracking-wide text-ink">{tempPassword}</div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              if (!tempPassword) return;
              void navigator.clipboard?.writeText(tempPassword).then(() => toast.success('Sandi disalin'));
            }}
          >
            Salin Sandi
          </Button>
          <p className="text-xs text-muted">Bagikan sandi ini kepada warga agar dapat langsung masuk (tidak wajib mengganti sandi).</p>
        </DialogContent>
      </Dialog>

      <Dialog open={!!selectedMember} onOpenChange={(open) => !open && setSelectedMember(null)}>
        <DialogContent>
          {selectedMember ? (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-3">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white ${avatarColor(selectedMember.userId)}`}
                  >
                    {initialsOf(selectedMember.user.name)}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate">{displayName(selectedMember.user.name)}</div>
                    <div className="mt-0.5 flex flex-wrap gap-1">
                      {selectedMember.roles.map((role) => (
                        <Badge key={role} variant={ROLE_BADGE_VARIANT[role]}>
                          {ROLE_LABEL[role]}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </DialogTitle>
              </DialogHeader>

              <div className="flex flex-col gap-1.5 text-sm">
                <div className="flex items-center gap-2 text-ink-2">
                  <Mail className="h-4 w-4 text-muted" /> {selectedMember.user.email}
                </div>
                {selectedMember.memberships.map((m) => (
                  <div key={m.id} className="flex justify-between border-t border-border pt-1.5 text-xs">
                    <span className="text-muted">Kode {ROLE_LABEL[m.role]}</span>
                    <span className="font-semibold text-ink-2">
                      {m.memberCode ?? '—'} {m.rtRw ? `· ${m.rtRw}` : ''}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between text-xs">
                  <span className="text-muted">Bergabung</span>
                  <span className="font-semibold text-ink-2">{formatDate(selectedMember.joinedAt)}</span>
                </div>
              </div>

              {/* UG16/D20: Catat Setoran hanya untuk keanggotaan Anggota yang aktif. */}
              {selectedMember.anggotaMembershipId &&
              !selectedMember.memberships.some((m) => m.role === 'ANGGOTA' && m.status === 'ACTIVE') ? (
                <p className="mt-1 rounded-sm bg-surface p-2.5 text-xs text-muted">
                  Keanggotaan Anggota orang ini nonaktif. Aktifkan dulu untuk mencatat setoran.
                </p>
              ) : null}
              {selectedMember.memberships.some((m) => m.role === 'ANGGOTA' && m.status === 'ACTIVE') ? (
                <Button
                  className="mt-1"
                  onClick={() => {
                    const anggotaMembership = selectedMember.memberships.find((m) => m.role === 'ANGGOTA');
                    saveScannedMember({
                      membershipId: selectedMember.anggotaMembershipId!,
                      memberCode: anggotaMembership?.memberCode ?? null,
                      komunitasName: membership?.komunitasName ?? '',
                      isGuest: false,
                      name: selectedMember.user.name,
                      rtRw: anggotaMembership?.rtRw ?? null
                    });
                    router.push('/app/pendataan/catat');
                  }}
                >
                  <Recycle className="mr-1.5 h-4 w-4" /> Catat Setoran
                </Button>
              ) : null}

              {/* D12: profil anggota (Tabungan, Catat Penarikan) kini terjangkau dari daftar Anggota, bukan hanya dari Peringkat. */}
              {selectedMember.anggotaMembershipId ? (
                <Button variant="outline" onClick={() => router.push(`/app/anggota/${selectedMember.anggotaMembershipId}`)}>
                  <Wallet className="mr-1.5 h-4 w-4" /> Profil Anggota & Penarikan
                </Button>
              ) : null}

              {isPengurus ? (
                <>
                  {(['PENGURUS', 'PETUGAS'] as const).filter((r) => !selectedMember.memberships.some((m) => m.role === r)).length > 0 ? (
                    <div className="mt-1 flex flex-col gap-1.5">
                      {(['PENGURUS', 'PETUGAS'] as const)
                        .filter((r) => !selectedMember.memberships.some((m) => m.role === r))
                        .map((r) => (
                          <div key={r} className="rounded-lg border border-dashed border-border px-3 py-2.5">
                            <div className="flex items-center justify-between">
                              <span className={`text-xs font-bold ${ROLE_TEXT_COLOR[r]}`}>Jadikan {ROLE_LABEL[r]}</span>
                              <Button
                                size="sm"
                                variant="primary"
                                disabled={promoteMutation.isPending}
                                onClick={async () => {
                                  const { confirmed } = await confirm({
                                    title: `Jadikan ${selectedMember.user.name} ${ROLE_LABEL[r]}?`,
                                    description: `${selectedMember.user.name} akan mendapat akses ${ROLE_LABEL[r]} di komunitas ini tanpa menonaktifkan petugas yang sudah ada.`,
                                    confirmLabel: 'Tambahkan'
                                  });
                                  if (confirmed) promoteMutation.mutate({ person: selectedMember, role: r });
                                }}
                              >
                                Tambahkan
                              </Button>
                            </div>
                          </div>
                        ))}
                    </div>
                  ) : null}
                  <div className="mt-1 flex flex-col gap-1.5">
                    {selectedMember.memberships.map((m) => {
                      const isSelfPengurus = m.role === 'PENGURUS' && selectedMember.userId === session?.user?.id;
                      const isLastActivePengurus = m.role === 'PENGURUS' && m.status === 'ACTIVE' && activeCountByRole.PENGURUS <= 1;
                      const isLastActiveOther = m.role !== 'PENGURUS' && m.status === 'ACTIVE' && activeCountByRole[m.role] <= 1;
                      const otherActiveRoles = selectedMember.memberships
                        .filter((mm) => mm.role !== 'ANGGOTA' && mm.status === 'ACTIVE')
                        .map((mm) => mm.role);
                      const isAnggotaBlockedByOtherRoles = m.role === 'ANGGOTA' && m.status === 'ACTIVE' && otherActiveRoles.length > 0;
                      const disabledReason = isSelfPengurus
                        ? 'Anda tidak dapat menonaktifkan atau mengeluarkan peran Pengurus milik sendiri.'
                        : isLastActivePengurus
                        ? 'Komunitas harus punya minimal 1 Pengurus aktif. Tambahkan Pengurus baru dulu agar Pengurus ini bisa dinonaktifkan.'
                        : isLastActiveOther
                          ? `Komunitas harus punya minimal 1 ${ROLE_LABEL[m.role].toLowerCase()} aktif`
                          : isAnggotaBlockedByOtherRoles
                            ? `Nonaktifkan dulu peran ${otherActiveRoles.map((r) => ROLE_LABEL[r]).join(' & ')} sebelum menonaktifkan Anggota`
                            : undefined;
                      return (
                        <div key={m.id} className="rounded-lg bg-surface px-3 py-2.5">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className={`text-xs font-bold ${ROLE_TEXT_COLOR[m.role]}`}>Status {ROLE_LABEL[m.role]}</span>
                              <Badge variant={m.status === 'ACTIVE' ? 'default' : 'muted'}>
                                {m.status === 'ACTIVE' ? 'Aktif' : 'Nonaktif'}
                              </Badge>
                            </div>
                            <Button
                              size="sm"
                              variant={m.status === 'ACTIVE' ? 'danger' : 'primary'}
                              disabled={statusMutation.isPending || !!disabledReason}
                              onClick={async () => {
                                const deactivate = m.status === 'ACTIVE';
                                const { confirmed } = await confirm({
                                  title: `${deactivate ? 'Nonaktifkan' : 'Aktifkan'} ${selectedMember.user.name} sebagai ${ROLE_LABEL[m.role]}?`,
                                  description: deactivate
                                    ? `Akses ${ROLE_LABEL[m.role]} di komunitas ini dicabut sampai diaktifkan lagi. Riwayatnya tetap tersimpan.`
                                    : `Akses ${ROLE_LABEL[m.role]} di komunitas ini dipulihkan.`,
                                  destructive: deactivate,
                                  confirmLabel: deactivate ? 'Nonaktifkan' : 'Aktifkan'
                                });
                                if (confirmed) {
                                  statusMutation.mutate({ membershipId: m.id, status: deactivate ? 'INACTIVE' : 'ACTIVE', role: m.role });
                                }
                              }}
                            >
                              {m.status === 'ACTIVE' ? 'Nonaktifkan' : 'Aktifkan'}
                            </Button>
                          </div>
                          {disabledReason ? <p className="mt-1.5 text-[11px] leading-relaxed text-muted">{disabledReason}</p> : null}
                          <div className="mt-1.5 flex justify-end">
                            <button
                              type="button"
                              disabled={deleteMutation.isPending || !!disabledReason}
                              onClick={async () => {
                                const { confirmed } = await confirm({
                                  title: `Keluarkan ${selectedMember.user.name} sebagai ${ROLE_LABEL[m.role]}?`,
                                  description: `Kode dan riwayat yang terkait peran ${ROLE_LABEL[m.role]} di komunitas ini akan hilang. Akun ${selectedMember.user.name} secara keseluruhan tidak dihapus. Tindakan ini tidak bisa dibatalkan.`,
                                  destructive: true,
                                  confirmLabel: 'Keluarkan'
                                });
                                if (confirmed) deleteMutation.mutate({ membershipId: m.id, role: m.role });
                              }}
                              className="text-[11px] font-semibold text-danger underline-offset-2 hover:underline disabled:pointer-events-none disabled:opacity-40"
                            >
                              Keluarkan dari Komunitas
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : null}

              <div className="mt-1 flex items-center gap-2 border-t border-border pt-3 text-xs font-bold uppercase tracking-wide text-muted">
                <Recycle className="h-3.5 w-3.5" /> Riwayat Setoran
              </div>
              {memberTxQuery.isLoading ? (
                <p className="py-4 text-center text-sm text-muted">Memuat riwayat...</p>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-lg bg-surface p-3 text-center">
                      <div className="font-display text-base font-extrabold text-ink">
                        {memberProfileQuery.data ? formatNumber(memberProfileQuery.data.totalWeightKg) : '–'}
                        <small className="text-xs font-medium text-muted"> kg</small>
                      </div>
                      <div className="mt-0.5 text-[10px] text-muted">Setoran terverifikasi</div>
                    </div>
                    <div className="rounded-lg bg-surface p-3 text-center">
                      <div className="font-display text-base font-extrabold text-ink">
                        {memberProfileQuery.data ? formatNumber(memberProfileQuery.data.transactionCount) : '–'}
                      </div>
                      <div className="mt-0.5 text-[10px] text-muted">Transaksi terverifikasi</div>
                    </div>
                  </div>
                  <p className="text-[11px] text-muted">Angka di atas: setoran terverifikasi di semua komunitas. Daftar di bawah: 5 setoran terakhir di komunitas ini (semua status).</p>
                  <div className="flex flex-col gap-1.5">
                    {(memberTxQuery.data?.items ?? []).slice(0, 5).map((tx) => (
                      <div key={tx.id} className="flex items-center justify-between rounded-lg bg-surface px-3 py-2 text-xs">
                        {/* RGS12: tanggal timbang, nama jenis, dan format kg sama dengan Riwayat. */}
                        <span className="font-semibold text-ink-2">{formatDate(depositDate(tx))}</span>
                        <span className="text-muted">{wasteTypeLabel(tx)}</span>
                        <span className="font-bold text-ink">{formatKg(tx.totalWeightKg)} kg</span>
                      </div>
                    ))}
                    {memberTxQuery.data && memberTxQuery.data.items.length === 0 ? (
                      <p className="py-3 text-center text-xs text-muted">Belum ada setoran tercatat.</p>
                    ) : null}
                  </div>
                </>
              )}
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!rejectTarget}
        onOpenChange={(open) => {
          if (!open && !resolveJoinRequestMutation.isPending) {
            setRejectTarget(null);
            setRejectCustom('');
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tolak permintaan {rejectTarget?.name ?? ''}?</DialogTitle>
            <DialogDescription>
              Pilih alasan penolakan atau tulis alasan sendiri. Alasan ini akan ditampilkan ke pemohon.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              {REJECT_PRESETS.map((preset) => (
                <label
                  key={preset}
                  className={cn(
                    'flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium',
                    rejectPreset === preset ? 'border-primary bg-primary-50 text-ink' : 'border-border bg-card text-ink-2'
                  )}
                >
                  <input
                    type="radio"
                    name="reject-preset"
                    checked={rejectPreset === preset}
                    onChange={() => setRejectPreset(preset)}
                  />
                  <span>{preset === 'Lainnya' ? 'Lainnya (tulis sendiri)' : preset}</span>
                </label>
              ))}
            </div>
            <div>
              <Label htmlFor="reject-custom-reason">
                {rejectPreset === 'Lainnya' ? 'Tulis alasan penolakan' : 'Catatan tambahan (opsional)'}
              </Label>
              <Input
                id="reject-custom-reason"
                maxLength={300}
                value={rejectCustom}
                onChange={(e) => setRejectCustom(e.target.value)}
                placeholder={rejectPreset === 'Lainnya' ? 'Tulis alasan penolakan...' : 'Tambahan keterangan (opsional)'}
              />
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                disabled={resolveJoinRequestMutation.isPending}
                onClick={() => setRejectTarget(null)}
              >
                Batal
              </Button>
              <Button
                type="button"
                variant="danger"
                className="flex-1"
                disabled={
                  resolveJoinRequestMutation.isPending || (rejectPreset === 'Lainnya' && rejectCustom.trim().length === 0)
                }
                onClick={() => {
                  if (!rejectTarget) return;
                  const trimmed = rejectCustom.trim();
                  const finalReason =
                    rejectPreset === 'Lainnya' ? trimmed : trimmed ? `${rejectPreset} — ${trimmed}` : rejectPreset;
                  resolveJoinRequestMutation.mutate({ id: rejectTarget.id, status: 'REJECTED', reason: finalReason });
                }}
              >
                {resolveJoinRequestMutation.isPending ? 'Menolak...' : 'Tolak Permintaan'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Daftar anggota: PETUGAS dan PENGURUS memakai tampilan staf 1.0 (Petugas 1.0 Anggota 41331, Pengurus 1.0 Anggota 98219); peran lain tetap tampilan lama. */
export default function AnggotaPage() {
  const { membership } = useActiveMembership();
  return membership?.role === 'PETUGAS' || membership?.role === 'PENGURUS' ? <DaftarAnggotaStaf1 /> : <AnggotaPageLama />;
}
