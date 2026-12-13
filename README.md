# Rumah Pilah v2 — Frontend

Frontend aplikasi **Rumah Pilah v2**, platform komunitas pilah sampah. Dibangun dengan:

- Next.js 14 (App Router) dan React 18
- next-auth 5 beta (`5.0.0-beta.25`) dengan provider Credentials
- TanStack Query untuk pengambilan data
- Radix UI dan Tailwind CSS
- PWA lewat `@ducanh2912/next-pwa`
- `html5-qrcode` (pemindai QR) dan `leaflet` / `react-leaflet` (peta)

**Asal kode:** basis kode berasal dari repo `satriavilly`, lalu dikembangkan oleh tim **Yanto & Friends PROTEIN**. Repo ini **privat**.

## Prasyarat

- Node.js >= 20
- pnpm 9.15.0 (`corepack enable` lalu `corepack prepare pnpm@9.15.0 --activate`)
- Backend dari repo `yanto-friends-rumah-pilah-be`. Jalankan BE **lebih dulu** di `http://localhost:3333` sesuai README BE, baru jalankan FE.

## Langkah pasang

```bash
pnpm install          # sekaligus membangun packages/types lewat postinstall
cp .env.example .env.local
# isi AUTH_SECRET di .env.local (lihat di bawah)
pnpm dev              # http://localhost:3000
```

### Variabel `.env.local`

| Variabel | Wajib | Keterangan |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | Tidak | Alamat dasar backend. Bawaan `http://localhost:3333` (lihat `src/lib/api-url.ts`). FE menambahkan `/api` sendiri. |
| `AUTH_SECRET` | **Ya** | Rahasia untuk next-auth v5. Tanpa ini, `/api/auth/error` menampilkan "Server error, problem with the server configuration". |

Membuat `AUTH_SECRET` acak:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

`AUTH_URL` / `AUTH_TRUST_HOST` tidak perlu diisi untuk lokal: `src/server/auth/config.ts` sudah memakai `trustHost: true`. (Untuk deploy produksi, periksa kebutuhan `AUTH_URL` sesuai hosting.)

## Integrasi dengan backend

- **Alamat API** = `NEXT_PUBLIC_API_URL` + `/api` (`API_BASE` di `src/lib/api-url.ts`).
- **CORS:** backend harus mengizinkan origin FE lewat variabel `CORS_ORIGIN` di BE (mis. `http://localhost:3000`; bisa lebih dari satu, dipisah koma).
- **Alur login:** provider Credentials next-auth memanggil `POST /api/auth/login` di BE, lalu menyimpan *access token* dan *refresh token* di sesi JWT. Token diperbarui otomatis lewat `/api/auth/refresh`, dan data peran/keanggotaan disinkronkan lewat `/api/auth/me`. Bila akun memakai MFA, BE membalas tantangan MFA yang diselesaikan di halaman `/login/mfa`. Lihat `src/server/auth/config.ts`.
- **Pemanggilan API:** `src/lib/api-client.ts` (`apiFetch`, membawa header `Authorization: Bearer`) dan hook `src/hooks/use-api.ts`.
- **Guard rute** (`src/middleware.ts`) hanya berlaku untuk `/admin/*` dan `/app/*`:
  - belum login → diarahkan ke `/login?callbackUrl=...`;
  - akses `/admin/*` tanpa peran global → diarahkan ke `/app`;
  - akses `/app/*` oleh admin global yang tidak punya keanggotaan komunitas → diarahkan ke `/admin/dashboard`.
  - Arah setelah login (`src/lib/post-login-path.ts`): punya keanggotaan → `/app`; hanya peran global → `/admin/dashboard`.

## Peran dan rute

| Area | Peran | Folder |
| --- | --- | --- |
| Publik | Siapa saja | `src/app/page.tsx`, `src/app/(auth)/` (`login`, `register`, `forgot-password`, `daftar-komunitas`) |
| `/app` | Anggota, Petugas, Pengurus (peran keanggotaan komunitas; tampilan mengikuti peran tertinggi) | `src/app/app/`: `akun`, `anggota`, `daftar-harga`, `event`, `faq`, `feed`, `gabung-komunitas`, `hub`, `komunitas`, `level`, `level-komunitas`, `linkage`, `notifikasi`, `pendataan`, `peringkat`, `profil`, `qr-saya`, `rating`, `riwayat`, `saldo`, `scan-qr`, `setor` |
| `/admin` | Admin (peran global: Super Admin dan Admin Wilayah) | `src/app/admin/`: `anggota`, `aturan-poin`, `dashboard`, `event`, `hadiah`, `hub`, `katalog`, `komunitas`, `laporan`, `moderasi`, `pengaturan`, `pengguna`, `peringkat`, `transaksi` |

## Akun untuk mencoba di lokal

Akun contoh dibuat oleh *seed* di repo BE (perintah `pnpm db:seed` / `pnpm db:seed:demo` di sana). Lihat README repo BE; password seed untuk database asli tidak ditulis di sini.

### Akun uji lokal

Daftar akun uji database lokal `rumahpilah_test` beserta sandinya tidak disimpan di repo. Minta ke pengelola proyek; di mesin pengembang tersimpan di luar repo.

## Skrip

| Skrip | Fungsi |
| --- | --- |
| `pnpm dev` | Server pengembangan di port 3000 |
| `pnpm build` | Build produksi (didahului build `packages/types`) |
| `pnpm start` | Menjalankan hasil build di port 3000 |
| `pnpm lint` | ESLint lewat `next lint` |
| `pnpm type-check` | Pemeriksaan tipe TypeScript (`tsc --noEmit`) |

> **PWA:** service worker hanya dibuat pada build produksi (`pnpm build` lalu `pnpm start`). Saat `pnpm dev`, PWA nonaktif (`disable` saat `NODE_ENV=development` di `next.config.js`).

## Struktur folder

```
src/
  app/         Halaman dan rute (App Router), termasuk /api/auth untuk next-auth
  components/  Komponen UI (ui, admin-shell, app-shell, scan, charts, dll.)
  hooks/       Hook React (use-api, dll.)
  lib/         Utilitas, klien API, format, helper auth
  server/      Konfigurasi next-auth (server/auth)
  types/       Augmentasi tipe (next-auth.d.ts)
packages/
  types/       @green-community/types — tipe bersama FE/BE
  config/      tsconfig dasar
```

`packages/types` adalah **salinan terpisah** dari paket tipe di repo BE. Setiap perubahan tipe harus disamakan di kedua repo.

## Pemecahan masalah

- **Halaman "Server error, problem with the server configuration"** (`/api/auth/error`): `AUTH_SECRET` belum diisi di `.env.local`.
- **Pesan gagal terhubung / data tidak termuat:** BE belum berjalan, atau `NEXT_PUBLIC_API_URL` salah (tanpa `/api`, mis. `http://localhost:3333`).
- **Galat CORS di konsol browser:** tambahkan origin FE (mis. `http://localhost:3000`) ke `CORS_ORIGIN` di BE, lalu jalankan ulang BE.
- **Mengubah `.env.local`:** hentikan server dev (Ctrl+C) lalu jalankan ulang `pnpm dev`; perubahan tidak terbaca otomatis.
- **Data kosong di lokal:** data hanya muncul bila BE lokal sudah di-*seed*.

## Alur kerja tim

- Buat cabang baru dari `staging`, lalu buka **Pull Request ke `staging`**.
- Tidak ada push langsung ke `staging` maupun `main`.
- **Dilarang** meng-commit `.env.local` (sudah ada di `.gitignore`); pakai `.env.example` sebagai acuan.
