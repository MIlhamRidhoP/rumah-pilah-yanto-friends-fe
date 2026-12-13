'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { BookOpen, Building2, Camera, ChevronRight, LogOut, Loader2, Package, Store, Trash2 } from 'lucide-react';
import { AppBar } from '@/components/app-shell/app-bar';
import { DeleteAccountDialog } from '@/components/account/delete-account-dialog';
import { PintuPasangAkun1 } from '@/components/pwa-1/pasang';
import { MfaSettingsCard } from '@/components/account/mfa-settings-card';
import { RoleSwitcherChip } from '@/components/app-shell/role-switcher-chip';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useMarketSummary } from '@/hooks/use-market';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { ApiError } from '@/lib/api-client';
import { useApi } from '@/hooks/use-api';
import { logout } from '@/lib/session-end';
import { initialsOf } from '@/lib/utils';
import { useActiveMembership, useTanpaKomunitas } from '@/hooks/use-active-membership';
import { KOMUNITAS_ROLE_LABEL as ROLE_LABEL } from '@/lib/labels';
import { Medal, tierForPoints } from '@/components/badges/rank-badges';
import type { MyContactInfo, PointsBalance } from '@green-community/types';
import { AkunAnggota1 } from '@/components/anggota-1/akun';

function AkunSayaLama() {
  const { data: session, update, status: sessionStatus } = useSession();
  const api = useApi();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [pendingPhoto, setPendingPhoto] = useState<{ file: File; preview: string } | null>(null);
  const { membership, memberships } = useActiveMembership();
  const isAnggota = membership?.role === 'ANGGOTA';
  const { data: market } = useMarketSummary();
  const isPengurus = membership?.role === 'PENGURUS';
  const confirm = useConfirm();
  const [deleteOpen, setDeleteOpen] = useState(false);

  // Keputusan tim No. 73: anggota boleh keluar sendiri dari komunitas bila saldo tabungan nol.
  const hasStaffRoleInActiveKomunitas =
    !!membership &&
    memberships.some((m) => m.komunitasId === membership.komunitasId && (m.role === 'PENGURUS' || m.role === 'PETUGAS'));
  const canLeaveActiveKomunitas = isAnggota && !!membership && !hasStaffRoleInActiveKomunitas;
  const leaveKomunitasMutation = useMutation({
    mutationFn: (komunitasId: string) => api(`/komunitas/${komunitasId}/membership/mine`, { method: 'DELETE' }),
    onSuccess: async () => {
      toast.success(`Anda telah keluar dari ${membership?.komunitasName ?? 'komunitas'}`);
      await update();
      window.location.href = '/app';
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : 'Gagal keluar dari komunitas')
  });

  async function handleLeaveKomunitas() {
    if (!membership) return;
    const { confirmed } = await confirm({
      title: `Keluar dari ${membership.komunitasName}?`,
      description:
        'Anda hanya dapat keluar bila saldo tabungan Anda di komunitas ini sudah nol dan tidak ada pesanan Pasar yang berjalan. Riwayat setoran Anda tetap tersimpan.',
      confirmLabel: 'Keluar dari Komunitas',
      destructive: true
    });
    if (confirmed) leaveKomunitasMutation.mutate(membership.komunitasId);
  }

  async function handleSignOut() {
    const { confirmed } = await confirm({
      title: 'Keluar dari perangkat ini?',
      description: 'Hanya sesi di perangkat ini yang ditutup. Perangkat lain yang sedang masuk tetap aktif.',
      confirmLabel: 'Keluar'
    });
    // Keputusan tim No. 30: keluar dari satu perangkat saja.
    if (confirmed) void logout('/', 'device');
  }

  async function handleSignOutAll() {
    const { confirmed } = await confirm({
      title: 'Keluar dari semua perangkat?',
      description: 'Semua sesi aktif di HP dan komputer lain juga akan ditutup. Anda perlu masuk kembali di setiap perangkat.',
      confirmLabel: 'Keluar Semua Perangkat',
      destructive: true
    });
    if (confirmed) void logout('/', 'all');
  }
  const { data: balance } = useQuery({
    queryKey: ['points-balance', membership?.membershipId],
    queryFn: () => api<PointsBalance>(`/points-wallet/${membership?.membershipId}/balance`),
    enabled: !!membership?.membershipId && isAnggota
  });
  const currentTier = tierForPoints(balance?.lifetimePoints ?? balance?.balance ?? 0);

  const canBeContact = memberships.some((m) => m.role === 'PENGURUS' || m.role === 'PETUGAS');

  const contactQuery = useQuery({
    queryKey: ['my-contact'],
    queryFn: () => api<MyContactInfo>('/auth/me/contact'),
    enabled: sessionStatus === 'authenticated'
  });
  const [phone, setPhone] = useState('');
  const [phonePublic, setPhonePublic] = useState(false);
  useEffect(() => {
    if (contactQuery.data) {
      setPhone(contactQuery.data.phone ?? '');
      setPhonePublic(contactQuery.data.phonePublic);
    }
  }, [contactQuery.data]);

  const contactDirty =
    !!contactQuery.data && (phone.trim() !== (contactQuery.data.phone ?? '') || phonePublic !== contactQuery.data.phonePublic);

  const saveContactMutation = useMutation({
    mutationFn: () => api('/auth/me', { method: 'PATCH', body: { phone: phone.trim() || null, phonePublic } }),
    onSuccess: () => {
      toast.success('Kontak diperbarui');
      queryClient.invalidateQueries({ queryKey: ['my-contact'] });
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : 'Gagal menyimpan kontak')
  });
  const name = session?.user?.name ?? '';
  const avatarUrl = session?.user?.avatarUrl;
  // E09: inisial avatar satu sumber.
  const initials = initialsOf(name);

  // Selecting a file only stages a local preview — nothing is uploaded until "Simpan".
  function handlePhotoSelect(file: File) {
    setPendingPhoto({ file, preview: URL.createObjectURL(file) });
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function cancelPendingPhoto() {
    if (pendingPhoto) URL.revokeObjectURL(pendingPhoto.preview);
    setPendingPhoto(null);
  }

  async function savePendingPhoto() {
    if (!pendingPhoto) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', pendingPhoto.file);
      formData.append('folder', 'avatars');
      const { url } = await api<{ url: string }>('/media/upload', { method: 'POST', body: formData });
      await api('/auth/me', { method: 'PATCH', body: { avatarUrl: url } });
      await update({ avatarUrl: url });
      toast.success('Foto profil berhasil diperbarui');
      cancelPendingPhoto();
    } catch {
      toast.error('Gagal mengunggah foto, silakan coba lagi');
    } finally {
      setUploading(false);
    }
  }

  async function removePhoto() {
    const { confirmed } = await confirm({
      title: 'Hapus foto profil?',
      description: 'Foto profil Anda akan kembali ke inisial nama.',
      destructive: true,
      confirmLabel: 'Hapus Foto'
    });
    if (!confirmed) return;
    setUploading(true);
    try {
      await api('/auth/me', { method: 'PATCH', body: { avatarUrl: null } });
      await update({ avatarUrl: null });
      toast.success('Foto profil dihapus');
    } catch {
      toast.error('Gagal menghapus foto');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div>
      <AppBar title="Akun Saya" />
      <div className="p-4">
        <div className="relative flex flex-col items-center gap-3 overflow-hidden rounded-lg bg-brand-gradient p-6 text-center text-white shadow-lg">
          <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-white/10 blur-2xl" />
          <div className="pointer-events-none absolute -left-10 bottom-0 h-28 w-28 rounded-full bg-white/5" />
          <div className="relative z-10">
            {/* UA27: pratinjau diperbesar dan diberi keterangan, terpisah dari tombol Batal/Simpan di bawahnya. */}
            <div
              className={`flex items-center justify-center overflow-hidden rounded-full bg-white/15 font-display text-lg font-bold text-white backdrop-blur-sm ${pendingPhoto ? 'h-24 w-24' : 'h-16 w-16'}`}
            >
              {pendingPhoto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={pendingPhoto.preview} alt="Pratinjau foto" className="h-full w-full object-cover" />
              ) : avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarUrl} alt={name} className="h-full w-full object-cover" />
              ) : (
                initials
              )}
            </div>
            {!pendingPhoto ? (
              <button
                type="button"
                aria-label="Ganti foto profil"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white/40 bg-gold text-[#0F1F14] shadow-sm before:absolute before:-inset-2.5 before:content-['']"
              >
                {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
              </button>
            ) : null}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handlePhotoSelect(file);
              }}
            />
          </div>

          {pendingPhoto ? <p className="relative z-10 text-[11px] text-white/80">Pratinjau foto, belum disimpan</p> : null}
          {pendingPhoto ? (
            <div className="relative z-10 flex gap-2">
              <Button
                size="sm"
                variant="outline"
                className="border-white/40 bg-white/15 text-white hover:bg-white/25"
                disabled={uploading}
                onClick={cancelPendingPhoto}
              >
                Batal
              </Button>
              <Button size="sm" className="bg-gold text-[#0F1F14] hover:bg-gold/90" disabled={uploading} onClick={savePendingPhoto}>
                {uploading ? 'Menyimpan...' : 'Simpan Foto'}
              </Button>
            </div>
          ) : avatarUrl ? (
            <button
              type="button"
              disabled={uploading}
              onClick={removePhoto}
              className="relative z-10 inline-flex min-h-11 items-center px-3 text-xs font-semibold text-white/80 underline underline-offset-2 disabled:opacity-40"
            >
              Hapus foto profil
            </button>
          ) : null}
          <div className="relative z-10">
            <div className="font-display text-lg font-extrabold">{name}</div>
            <div className="text-xs opacity-80">{session?.user?.email}</div>
          </div>
          {membership ? (
            <div className="relative z-10 mt-1 flex flex-col items-center gap-1 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 font-bold text-gold backdrop-blur-sm">
                {ROLE_LABEL[membership.role] ?? membership.role}
              </span>
              <span className="opacity-80">{membership.komunitasName}</span>
            </div>
          ) : null}
        </div>

        {membership?.role === 'PENGURUS' ? (
          <div className="mt-6">
            <h3 className="mb-2 text-sm font-bold text-ink">{ROLE_LABEL.PENGURUS}</h3>
            <div className="overflow-hidden rounded-lg border border-border bg-card">
              <Link href="/app/pasar/kelola" className="flex min-h-[56px] items-center gap-3 p-3.5 transition-colors active:bg-surface">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-primary-50 text-primary">
                  <Store className="h-[18px] w-[18px]" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-ink">Kelola Pasar</div>
                  <div className="text-xs text-muted">Pesanan masuk, produk, dan stok</div>
                </div>
                {(market?.pendingToProcess ?? 0) > 0 ? (
                  <span role="status" aria-label={`${market?.pendingToProcess} pesanan menunggu`} className="flex h-6 min-w-6 items-center justify-center rounded-full bg-gold px-1.5 text-xs font-extrabold text-ink">
                    {market?.pendingToProcess}
                  </span>
                ) : null}
                <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
              </Link>
            </div>
          </div>
        ) : null}

        {isAnggota ? (
          <div className="mt-6">
            <h3 className="mb-2 text-sm font-bold text-ink">Aktivitas saya</h3>
            <div className="overflow-hidden rounded-lg border border-border bg-card">
              <Link href="/app/riwayat?tab=pesanan" className="flex min-h-[56px] items-center gap-3 border-b border-border p-3.5 transition-colors active:bg-surface">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-primary-50 text-primary">
                  <Package className="h-[18px] w-[18px]" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-ink">Pesanan saya</div>
                  <div className="text-xs text-muted">Pesanan dari Pasar</div>
                </div>
                {(market?.activeOrders ?? 0) > 0 ? <span role="status" aria-label={`${market?.activeOrders} pesanan berjalan`} className="flex h-6 min-w-6 items-center justify-center rounded-full bg-gold px-1.5 text-xs font-extrabold text-ink">{market?.activeOrders}</span> : null}
                <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
              </Link>
{market?.ownsProducts ? (
              <Link href="/app/produk-saya" className="flex min-h-[56px] items-center gap-3 border-b border-border p-3.5 transition-colors active:bg-surface">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-primary-50 text-primary">
                  <Store className="h-[18px] w-[18px]" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-ink">Produk saya</div>
                  <div className="text-xs text-muted">Produk atas namamu (hanya baca)</div>
                </div>
                
                <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
              </Link>
) : null}
              <Link href="/app/pengetahuan" className="flex items-center gap-3 p-3.5 transition-colors active:bg-surface">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-gold/15 text-gold-deep">
                  <BookOpen className="h-[18px] w-[18px]" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-ink">Pengetahuan</div>
                  <div className="text-xs text-muted">Panduan, SOP, dan artikel</div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
              </Link>
            </div>
          </div>
        ) : null}

        <div className="mt-6 rounded-lg border border-border bg-card p-4">
          <div className="text-sm font-bold text-ink">Kontak</div>
          <p className="mt-0.5 text-xs text-muted">
            {canBeContact
              ? 'Nomor WhatsApp Anda. Jika Anda menjadi narahubung komunitas, nomor ini bisa ditampilkan di profil publik komunitas.'
              : 'Nomor WhatsApp Anda.'}
          </p>
          <div className="mt-3 flex flex-col gap-3">
            <div>
              <Label>Nomor WhatsApp</Label>
              <Input type="tel" inputMode="tel" placeholder="08xxxxxxxxxx" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            {/* UY07: narahubung hanya bisa Pengurus/Petugas (BE dan pemilih di Profil Komunitas), jadi sakelar disembunyikan bagi Anggota. */}
            {canBeContact ? (
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div id="contact-public-label" className="text-[13px] font-semibold text-ink-2">
                    Tampilkan sebagai narahubung komunitas
                  </div>
                  <div id="contact-public-hint" className="text-[11px] text-muted">
                    {/* UP16: alasan sakelar nonaktif disebut (WCAG 3.3.2). */}
                    {phone.trim()
                      ? 'Nomor hanya muncul di komunitas jika Anda dipilih sebagai narahubung.'
                      : 'Isi nomor WhatsApp dulu untuk mengaktifkan pilihan ini.'}
                  </div>
                </div>
                <Switch
                  checked={phonePublic}
                  disabled={!phone.trim()}
                  onCheckedChange={setPhonePublic}
                  aria-labelledby="contact-public-label"
                  aria-describedby="contact-public-hint"
                />
              </div>
            ) : null}
            {/* UY14: berbeda dengan sakelar fasilitas (langsung tersimpan), kontak baru berlaku setelah Simpan Kontak; katakan itu. */}
            {contactDirty ? <p className="text-[11px] font-semibold text-gold-deep">Perubahan kontak belum tersimpan.</p> : null}
            {contactDirty ? (
              <Button size="sm" className="w-full" disabled={saveContactMutation.isPending} onClick={() => saveContactMutation.mutate()}>
                {saveContactMutation.isPending ? 'Menyimpan...' : 'Simpan Kontak'}
              </Button>
            ) : null}
          </div>
        </div>

        {membership ? (
          <Link
            href={isPengurus || membership.role === 'PETUGAS' ? '/app/kelola/pengaturan' : `/app/komunitas/${membership.komunitasId}`}
            className="mt-6 flex items-center gap-3 rounded-lg border border-border bg-card p-3.5 transition-colors active:bg-surface"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-primary-50 text-primary">
              <Building2 className="h-[18px] w-[18px]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold text-ink">Profil Komunitas</div>
              <div className="text-xs text-muted">
                {isPengurus ? 'Kelola detail & jenis sampah aktif' : 'Detail & jenis sampah aktif komunitas'}
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
          </Link>
        ) : null}

        {isAnggota ? (
          <Link
            href="/app/level"
            className="mt-6 flex items-center gap-3 rounded-lg border border-border bg-card p-3.5 transition-colors active:bg-surface"
          >
            <Medal tier={currentTier} scale={0.16} />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-bold text-ink">{currentTier.name}</div>
              <div className="text-xs text-muted">Lihat semua level</div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted" />
          </Link>
        ) : null}

        {memberships.length >= 2 ? (
          <div className="mt-6">
            {/* UX14: pemilih ini mengganti keanggotaan (komunitas dan/atau peran), bukan hanya peran. */}
            <div className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">
              Ganti Keanggotaan ({memberships.length} keanggotaan)
            </div>
            <RoleSwitcherChip />
          </div>
        ) : null}

        <PintuPasangAkun1 className="mt-6" />

        <MfaSettingsCard />

        <div className="mt-6 flex flex-col gap-2">
          <Button
            variant="outline"
            className="w-full hover:border-danger hover:bg-danger hover:text-white"
            onClick={handleSignOut}
          >
            <LogOut className="mr-2 h-4 w-4" /> Keluar dari Perangkat Ini
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="w-full text-xs text-muted hover:text-danger"
            onClick={handleSignOutAll}
          >
            Keluar dari Semua Perangkat
          </Button>
        </div>

        <div className="mt-8 rounded-lg border border-danger/30 bg-danger/5 p-4">
          <div className="text-sm font-bold text-danger">Zona Berbahaya</div>
          {canLeaveActiveKomunitas ? (
            <div className="mt-2 border-b border-danger/20 pb-3">
              <p className="text-xs text-muted">
                Keluar dari <strong>{membership.komunitasName}</strong> hanya bisa dilakukan bila saldo tabungan Anda di komunitas ini sudah
                nol.
              </p>
              <Button
                variant="outline"
                className="mt-2 w-full border-danger/40 text-danger hover:bg-danger/10"
                disabled={leaveKomunitasMutation.isPending}
                onClick={handleLeaveKomunitas}
              >
                {leaveKomunitasMutation.isPending ? 'Memproses...' : `Keluar dari ${membership.komunitasName}`}
              </Button>
            </div>
          ) : null}
          <p className="mt-2 text-xs text-muted">
            Akun akan langsung dinonaktifkan dan masih dapat dipulihkan melalui Super Admin dalam 30 hari. Setelah 30 hari, data pribadi
            dianonimkan secara permanen.
          </p>
          <Button
            variant="outline"
            className="mt-3 w-full border-danger/40 text-danger hover:bg-danger/10"
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 className="mr-2 h-4 w-4" /> Hapus Akun
          </Button>
        </div>
      </div>

      <DeleteAccountDialog open={deleteOpen} onOpenChange={setDeleteOpen} />
    </div>
  );
}

/** ANGGOTA, PETUGAS, dan PENGURUS memakai Akun 1.0 (Anggota 23530, Petugas 45479, Pengurus 100237); tanpa peran tetap layar lama. */
export default function AkunSayaPage() {
  const { membership } = useActiveMembership();
  const tanpaKomunitas = useTanpaKomunitas();
  return tanpaKomunitas || membership?.role === 'ANGGOTA' || membership?.role === 'PETUGAS' || membership?.role === 'PENGURUS' ? <AkunAnggota1 /> : <AkunSayaLama />;
}
