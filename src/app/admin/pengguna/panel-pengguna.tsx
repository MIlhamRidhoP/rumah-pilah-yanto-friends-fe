'use client';

import { formatDate } from '@/lib/format';
import { GLOBAL_ROLE_LABEL, KOMUNITAS_ROLE_LABEL } from '@/lib/labels';
import { Lencana, PanelSamping, Tombol } from '@/components/admin-1';
import { KomunitasRole, type UserSummary } from '@green-community/types';
import { keanggotaanPerKomunitas, kodeAnggota, LABEL_STATUS, labelPeran, teksJenjang, VARIAN_STATUS, type KeanggotaanKomunitas } from './data';
import type { AksiAkun } from './dialog-aksi';

function Rincian({ label, nilai }: { label: string; nilai: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-tinta-700">{label}</dt>
      <dd className="text-sm font-semibold text-tinta-900">{nilai || '—'}</dd>
    </div>
  );
}

/**
 * Panel samping pengguna (frame 270348, lebar 480 sampai 520): akun, peran berjenjang per komunitas ("Pengurus · juga Petugas & Anggota"),
 * peran global, dan aksi. Tombol Sebelumnya dan Berikutnya berpindah antar baris di halaman tabel yang sedang tampil.
 */
export function PanelPengguna({
  u,
  superAdmin,
  diri,
  indeks,
  jumlah,
  onSebelumnya,
  onBerikutnya,
  onTutup,
  onPeran,
  onProfil,
  onAksi,
  onUbahPeranKomunitas
}: {
  u: UserSummary | null;
  superAdmin: boolean;
  diri: boolean;
  indeks: number;
  jumlah: number;
  onSebelumnya?: () => void;
  onBerikutnya?: () => void;
  onTutup: () => void;
  onPeran: () => void;
  onProfil: () => void;
  onAksi: (a: AksiAkun) => void;
  onUbahPeranKomunitas: (k: KeanggotaanKomunitas) => void;
}) {
  if (!u) return null;
  const bisaUbah = superAdmin || !u.globalRole;
  const bisaRisiko = bisaUbah && !diri;
  const p = labelPeran(u);
  const komunitas = keanggotaanPerKomunitas(u);
  const punyaStaf = komunitas.some((k) => k.role !== KomunitasRole.ANGGOTA);
  const jenjangUtama = komunitas.length > 0 && !u.globalRole ? teksJenjang(komunitas[0].role) : null;
  return (
    <PanelSamping
      buka
      onBukaBerubah={(b) => !b && onTutup()}
      judul={u.name}
      keterangan={[kodeAnggota(u) ?? u.email, u.memberships.length > 0 ? `${u.memberships.length} keanggotaan` : null].filter(Boolean).join(' · ')}
      lencana={
        <div className="flex flex-wrap items-center gap-2">
          {p ? <Lencana varian={p.varian}>{jenjangUtama ? `${p.label} · ${jenjangUtama}` : p.label}</Lencana> : null}
          <Lencana varian={VARIAN_STATUS[u.status] ?? 'nonaktif'}>{LABEL_STATUS[u.status] ?? u.status}</Lencana>
          {punyaStaf ? <Lencana varian="netral">Pemisahan tugas</Lencana> : null}
        </div>
      }
      footer={
        <>
          <div className="mr-auto flex items-center gap-2" role="group" aria-label="Pindah pengguna">
            <Tombol varian="sekunder" disabled={!onSebelumnya} onClick={onSebelumnya} aria-label="Pengguna sebelumnya">
              Sebelumnya
            </Tombol>
            <span className="text-xs text-tinta-700" aria-live="polite">
              {indeks + 1} dari {jumlah}
            </span>
            <Tombol varian="sekunder" disabled={!onBerikutnya} onClick={onBerikutnya} aria-label="Pengguna berikutnya">
              Berikutnya
            </Tombol>
          </div>
          {bisaRisiko ? <Tombol onClick={onPeran}>Ubah penempatan dan peran</Tombol> : null}
        </>
      }
    >
      <div className="flex flex-col gap-6">
        <dl className="grid grid-cols-2 gap-4">
          <Rincian label="Email" nilai={u.email} />
          <Rincian label="Telepon" nilai={u.phone} />
          <Rincian label="Bergabung" nilai={formatDate(u.createdAt)} />
          <Rincian label="Terakhir aktif" nilai={u.lastActiveAt ? formatDate(u.lastActiveAt) : 'Belum pernah'} />
        </dl>

        {komunitas.some((k) => k.role === KomunitasRole.PENGURUS) ? (
          <div className="flex gap-3 rounded-r1-12 bg-krem-50 p-3">
            <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-hutan-900 text-xs font-bold text-white">
              i
            </span>
            <div className="flex flex-col gap-0.5">
              <p className="text-sm font-semibold text-tinta-900">Bisa beralih ke tampilan {KOMUNITAS_ROLE_LABEL.PETUGAS}</p>
              <p className="text-xs text-tinta-700">
                Informasi saja. {KOMUNITAS_ROLE_LABEL.PENGURUS} otomatis juga {KOMUNITAS_ROLE_LABEL.PETUGAS} dan {KOMUNITAS_ROLE_LABEL.ANGGOTA}; Admin tidak mengubah tampilan ini.
              </p>
            </div>
          </div>
        ) : null}

        <section aria-label="Keanggotaan per komunitas" className="flex flex-col gap-3">
          <h3 className="text-sm font-bold text-hutan-900">Keanggotaan per komunitas</h3>
          {komunitas.length === 0 ? (
            <p className="text-sm text-tinta-700">{u.memberships.length > 0 ? 'Semua keanggotaan nonaktif.' : 'Belum tergabung di komunitas.'}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {komunitas.map((k) => {
                const jenjang = teksJenjang(k.role);
                const staf = k.role !== KomunitasRole.ANGGOTA;
                return (
                  <li key={k.komunitasId} className="flex flex-col gap-2 rounded-r1-12 bg-krem-50 p-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-tinta-900">{k.komunitasName}</p>
                        {k.memberCode ? <p className="text-xs text-tinta-700">Kode {k.memberCode}</p> : null}
                      </div>
                      {bisaRisiko ? (
                        <Tombol varian="sekunder" aria-label={`Ubah peran ${u.name} di ${k.komunitasName}`} onClick={() => onUbahPeranKomunitas(k)}>
                          Ubah peran
                        </Tombol>
                      ) : null}
                    </div>
                    <div>
                      <Lencana varian={k.role === KomunitasRole.PENGURUS ? 'hutan' : k.role === KomunitasRole.PETUGAS ? 'daun' : 'netral'}>
                        {KOMUNITAS_ROLE_LABEL[k.role] ?? k.role}
                        {jenjang ? ` · ${jenjang}` : ''}
                      </Lencana>
                    </div>
                    {staf ? (
                      <p className="text-xs text-tinta-700">Pemisahan tugas: tidak memverifikasi setoran yang ia catat sendiri. Admin global bebas dari aturan ini, alasan tetap wajib.</p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {u.globalRole ? (
          <section aria-label="Peran global" className="flex flex-col gap-1">
            <h3 className="text-sm font-bold text-hutan-900">Peran global</h3>
            <p className="text-sm text-tinta-900">
              {GLOBAL_ROLE_LABEL[u.globalRole] ?? u.globalRole}
              {u.regionScope ? ` · wilayah ${u.regionScope}` : ''}
            </p>
          </section>
        ) : null}

        {!bisaUbah ? (
          <p className="text-xs text-tinta-700">Akun admin hanya dapat diubah Super Admin.</p>
        ) : (
          <section aria-label="Tindakan akun" className="flex flex-col gap-3 border-t border-krem-200 pt-4">
            <h3 className="text-sm font-bold text-hutan-900">Tindakan akun</h3>
            {diri ? <p className="text-xs text-tinta-700">Status, penempatan, dan penghapusan tidak berlaku untuk akun Anda sendiri.</p> : null}
            <div className="flex flex-wrap gap-2">
              <Tombol varian="sekunder" onClick={onProfil}>
                Ubah profil
              </Tombol>
              {bisaRisiko ? (
                <Tombol varian="sekunder" onClick={() => onAksi({ jenis: 'status', user: u, ke: u.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' })}>
                  {u.status === 'ACTIVE' ? 'Nonaktifkan akun' : 'Aktifkan kembali'}
                </Tombol>
              ) : null}
              <Tombol varian="sekunder" onClick={() => onAksi({ jenis: 'sandi', user: u })}>
                Atur kata sandi
              </Tombol>
              {bisaRisiko ? (
                <Tombol varian="bahayaGaris" onClick={() => onAksi({ jenis: 'hapus', user: u })}>
                  Hapus akun…
                </Tombol>
              ) : null}
            </div>
          </section>
        )}
      </div>
    </PanelSamping>
  );
}
