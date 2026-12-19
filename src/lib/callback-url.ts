/**
 * A09: validasi `callbackUrl` setelah login dan penerusannya ke alur MFA.
 * Dipisahkan ke modul murni (tanpa React/Next) supaya bisa diuji langsung di callback-url.spec.ts.
 */
const DUMMY_ORIGIN = 'https://local.invalid';
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

function isLoginRoute(pathname: string): boolean {
  return pathname === '/login' || pathname.startsWith('/login/');
}

/**
 * Memastikan nilai `callbackUrl` hanya jalur relatif internal aplikasi yang aman
 * (menolak URL eksternal, protocol-relative, backslash, karakter kontrol, traversal, dan rute /login*).
 */
export function sanitizeCallbackUrl(raw: string | null | undefined): string {
  if (!raw || raw !== raw.trim() || CONTROL_CHARS.test(raw)) return '/';
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\') || raw.includes('\\')) return '/';

  let parsed: URL;
  try {
    parsed = new URL(raw, DUMMY_ORIGIN);
  } catch {
    return '/';
  }
  if (parsed.origin !== DUMMY_ORIGIN) return '/';
  if (isLoginRoute(parsed.pathname)) return '/';

  try {
    const decodedPath = decodeURIComponent(parsed.pathname);
    if (decodedPath.includes('\\') || CONTROL_CHARS.test(decodedPath) || isLoginRoute(decodedPath)) return '/';
  } catch {
    return '/';
  }

  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}

/** Membaca `?callbackUrl=` dari query string (`window.location.search`) dan memvalidasinya. */
export function safeCallbackUrl(search: string): string {
  return sanitizeCallbackUrl(new URLSearchParams(search).get('callbackUrl'));
}

/** Membangun jalur halaman MFA sambil meneruskan `callbackUrl` yang sah (bila bukan '/'). */
export function mfaPathWithCallback(basePath: '/login/mfa' | '/login/mfa/enroll', search: string): string {
  const target = safeCallbackUrl(search);
  if (target === '/') return basePath;
  return `${basePath}?callbackUrl=${encodeURIComponent(target)}`;
}
