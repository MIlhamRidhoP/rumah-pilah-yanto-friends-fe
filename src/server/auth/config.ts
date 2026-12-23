import type { NextAuthConfig, Session, User } from 'next-auth';
import type { JWT } from 'next-auth/jwt';
import Credentials from 'next-auth/providers/credentials';
import type { ApiResponse, AuthUser, MfaChallenge } from '@green-community/types';
import { API_BASE } from '@/lib/api-url';
import { getJwtExpiryMs } from '@/lib/jwt';
import { headers as nextHeaders } from 'next/headers';

/**
 * Pengurus tahap 4 (keputusan No. 10): login dan refresh dipanggil dari server Next, jadi user-agent dan IP perangkat asli diteruskan
 * lewat x-client-user-agent dan x-client-ip agar daftar "Perangkat yang masuk" menampilkan perangkat sebenarnya. Sumber: header
 * permintaan yang sedang dilayani (login lewat `request`, refresh lewat next/headers). Di luar konteks permintaan: tanpa header.
 */
async function clientDeviceHeaders(req?: Request): Promise<Record<string, string>> {
  let source: Pick<Headers, 'get'> | null = req?.headers ?? null;
  if (!source) {
    try {
      source = await nextHeaders();
    } catch {
      source = null;
    }
  }
  const out: Record<string, string> = {};
  if (!source) return out;
  const ua = source.get('user-agent')?.trim();
  if (ua) out['x-client-user-agent'] = ua.slice(0, 512);
  const ip = (source.get('x-forwarded-for')?.split(',')[0] ?? source.get('x-real-ip') ?? '').trim();
  if (ip) out['x-client-ip'] = ip;
  return out;
}

/**
 * B34 (proaktif): token akses diperbarui bila sisa umurnya kurang dari ini. Bersama `refetchInterval` SessionProvider (4 menit,
 * src/app/providers.tsx), token 15 menit sudah diperbarui sebelum kedaluwarsa selama tab terbuka. Sisanya ditangani useApi (401 ->
 * perbarui sekali -> ulangi).
 */
const REFRESH_MARGIN_MS = 5 * 60_000;

interface LoginResponseData {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

/**
 * Cheap session re-sync: the backend's JwtStrategy re-reads role + active memberships
 * from the DB on every request, so GET /auth/me already returns live data. Use it to
 * pick up a just-approved komunitas membership (or a role/status change) without
 * rotating the refresh token. Falls back to a full token refresh when the access token
 * is stale, or when /auth/me rejects it (expired or tokenVersion bumped).
 */
async function pullAuthUser(token: JWT): Promise<JWT> {
  if (Date.now() >= token.accessTokenExpires - REFRESH_MARGIN_MS) {
    return refreshAccessToken(token);
  }
  try {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: { Authorization: `Bearer ${token.accessToken}` }
    });
    if (!res.ok) return refreshAccessToken(token);
    const json = (await res.json()) as ApiResponse<AuthUser>;
    if (!json.success) return refreshAccessToken(token);
    return { ...token, authUser: json.data, error: undefined, endReason: undefined };
  } catch {
    // Transient network failure — keep the last good session and retry on the next trigger.
    return token;
  }
}

/** Untuk admin global, lengkapi `regionScope` dan `isSuperAdmin` dari GET /auth/me (tidak disimpan di JWT BE). */
async function hydrateAdminScope(user: AuthUser, accessToken: string, fallback?: AuthUser): Promise<AuthUser> {
  if (!user.globalRole) return user;
  try {
    const meRes = await fetch(`${API_BASE}/auth/me`, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    if (meRes.ok) {
      const meJson = (await meRes.json()) as ApiResponse<AuthUser>;
      if (meJson.success) return meJson.data;
    }
  } catch {
    // Abaikan gangguan jaringan sementara; pertahankan metadata terakhir bila tersedia.
  }
  return {
    ...user,
    ...(fallback?.regionScope !== undefined ? { regionScope: fallback.regionScope } : {}),
    ...(fallback?.isSuperAdmin !== undefined ? { isSuperAdmin: fallback.isSuperAdmin } : {})
  };
}

const REFRESH_CACHE_TTL_MS = 5_000;
const inFlightRefreshes = new Map<string, Promise<JWT>>();
const recentRefreshResults = new Map<string, { result: JWT; expiresAt: number }>();

async function runRefreshAccessToken(token: JWT): Promise<JWT> {
  try {
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(await clientDeviceHeaders()) },
      body: JSON.stringify({ refreshToken: token.refreshToken })
    });
    if (res.status === 401) {
      // UI06: BE menolak refresh token. Bila token itu belum kedaluwarsa, sesi dicabut (akun dinonaktifkan/dihapus, tokenVersion naik
      // karena peran/keanggotaan/sandi berubah atau keluar di perangkat lain); bila sudah, sesi memang habis umurnya.
      const endReason = Date.now() >= getJwtExpiryMs(token.refreshToken) ? 'kedaluwarsa' : 'dicabut';
      return { ...token, error: 'RefreshFailed', endReason };
    }
    const json = (await res.json()) as ApiResponse<LoginResponseData>;
    if (!res.ok || !json.success) throw new Error(json.message ?? 'Refresh failed');
    const authUser = await hydrateAdminScope(json.data.user, json.data.accessToken, token.authUser);

    return {
      ...token,
      accessToken: json.data.accessToken,
      refreshToken: json.data.refreshToken,
      accessTokenExpires: getJwtExpiryMs(json.data.accessToken),
      authUser,
      error: undefined,
      endReason: undefined
    };
  } catch {
    return { ...token, error: 'RefreshFailed' };
  }
}

async function refreshAccessToken(token: JWT): Promise<JWT> {
  const key = token.refreshToken;
  if (!key) return { ...token, error: 'RefreshFailed' };

  const now = Date.now();
  for (const [cachedKey, entry] of recentRefreshResults) {
    if (entry.expiresAt <= now) recentRefreshResults.delete(cachedKey);
  }
  const cached = recentRefreshResults.get(key);
  if (cached && cached.expiresAt > now) {
    return {
      ...token,
      accessToken: cached.result.accessToken,
      refreshToken: cached.result.refreshToken,
      accessTokenExpires: cached.result.accessTokenExpires,
      authUser: cached.result.authUser,
      error: cached.result.error,
      endReason: cached.result.endReason
    };
  }

  const existing = inFlightRefreshes.get(key);
  if (existing) {
    const shared = await existing;
    return {
      ...token,
      accessToken: shared.accessToken,
      refreshToken: shared.refreshToken,
      accessTokenExpires: shared.accessTokenExpires,
      authUser: shared.authUser,
      error: shared.error,
      endReason: shared.endReason
    };
  }

  const promise = runRefreshAccessToken(token)
    .then((result) => {
      if (!result.error) {
        recentRefreshResults.set(key, { result, expiresAt: Date.now() + REFRESH_CACHE_TTL_MS });
      }
      return result;
    })
    .finally(() => {
      inFlightRefreshes.delete(key);
    });
  inFlightRefreshes.set(key, promise);
  return promise;
}

export const authConfig: NextAuthConfig = {
  trustHost: true,
  providers: [
    Credentials({
      credentials: {
        email: { label: 'Email', type: 'text' },
        password: { label: 'Kata sandi', type: 'password' },
        // Set instead of email/password once a login challenge (MFA) has already been
        // satisfied client-side and the backend has minted the real session tokens.
        preAuthAccessToken: { label: 'preAuthAccessToken', type: 'text' },
        preAuthRefreshToken: { label: 'preAuthRefreshToken', type: 'text' }
      },
      authorize: async (credentials, request) => {
        // Path 2 — pre-authenticated: tokens already issued by /auth/mfa/*, just hydrate the
        // session from /auth/me so the user object stays the single source of truth.
        if (credentials?.preAuthAccessToken && credentials?.preAuthRefreshToken) {
          const accessToken = credentials.preAuthAccessToken as string;
          const refreshToken = credentials.preAuthRefreshToken as string;
          const meRes = await fetch(`${API_BASE}/auth/me`, { headers: { Authorization: `Bearer ${accessToken}` } });
          const meJson = (await meRes.json()) as ApiResponse<AuthUser>;
          if (!meRes.ok || !meJson.success) return null;
          return { ...meJson.data, accessToken, refreshToken } satisfies User;
        }

        // Path 1 — password. The backend may answer with a session OR an MFA challenge;
        // the challenge is handled by the /login/mfa pages, not by NextAuth.
        const res = await fetch(`${API_BASE}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...(await clientDeviceHeaders(request)) },
          body: JSON.stringify({ email: credentials?.email, password: credentials?.password })
        });
        // The backend answers with either a session or an MFA challenge ({ mfa, mfaToken }).
        // A challenge is finished on the /login/mfa pages, not by NextAuth — so bail here
        // and let the login page route the user there.
        const json = (await res.json()) as ApiResponse<LoginResponseData | MfaChallenge>;
        if (!res.ok || !json.success || 'mfa' in json.data) return null;

        const authUser = await hydrateAdminScope(json.data.user, json.data.accessToken);
        return {
          ...authUser,
          accessToken: json.data.accessToken,
          refreshToken: json.data.refreshToken
        } satisfies User;
      }
    })
  ],
  session: { strategy: 'jwt' },
  pages: { signIn: '/login' },
  callbacks: {
    jwt: async ({ token, user, trigger, session }) => {
      if (user) {
        const authUser = user as User;
        return {
          ...token,
          accessToken: authUser.accessToken,
          refreshToken: authUser.refreshToken,
          accessTokenExpires: getJwtExpiryMs(authUser.accessToken),
          authUser: {
            id: authUser.id ?? '',
            email: authUser.email ?? '',
            name: authUser.name ?? '',
            avatarUrl: authUser.avatarUrl ?? null,
            globalRole: authUser.globalRole,
            memberships: authUser.memberships,
            ...(authUser.regionScope !== undefined ? { regionScope: authUser.regionScope } : {}),
            ...(authUser.isSuperAdmin !== undefined ? { isSuperAdmin: authUser.isSuperAdmin } : {}),
            // Keanggotaan nonaktif: pemiliknya tetap bisa membaca saldo/riwayatnya sendiri (mode baca-saja di FE).
            inactiveMemberships: authUser.inactiveMemberships ?? [],
            // Sandi sementara: middleware dan layar /ganti-sandi membacanya dari sesi (login, refresh, dan /auth/me mengirimnya).
            mustChangePassword: authUser.mustChangePassword
          }
        };
      }

      if (trigger === 'update' && session && typeof session === 'object') {
        const next = { ...token.authUser };
        let changed = false;
        if ('avatarUrl' in session) {
          next.avatarUrl = (session as { avatarUrl: string | null }).avatarUrl;
          changed = true;
        }
        if ('name' in session && typeof (session as { name?: unknown }).name === 'string') {
          next.name = (session as { name: string }).name;
          changed = true;
        }
        // Hanya boleh menurunkan ke false (setelah PATCH /auth/change-password); BE tetap sumber kebenaran lewat pullAuthUser.
        if ('mustChangePassword' in session && (session as { mustChangePassword: unknown }).mustChangePassword === false) {
          next.mustChangePassword = false;
          changed = true;
        }
        if (changed) return { ...token, authUser: next };
      }

      // Client asked for a fresh pull (e.g. just approved into a komunitas) — re-read
      // memberships/role from the backend so the shell switches views without a re-login.
      if (trigger === 'update' && session && typeof session === 'object' && 'refresh' in session) {
        return pullAuthUser(token);
      }

      if (Date.now() < token.accessTokenExpires - REFRESH_MARGIN_MS) {
        return token;
      }

      return refreshAccessToken(token);
    },
    session: async ({ session, token }: { session: Session; token: JWT }) => {
      session.accessToken = token.accessToken;
      session.error = token.error;
      session.endReason = token.endReason;
      session.user = token.authUser;
      return session;
    }
  }
};
