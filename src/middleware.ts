import { NextResponse } from 'next/server';
import { auth } from '@/server/auth';

export default auth((req) => {
  const { nextUrl } = req;
  const isLoggedIn = !!req.auth && !req.auth.error;
  const isAdminRoute = nextUrl.pathname.startsWith('/admin');
  const isAppRoute = nextUrl.pathname.startsWith('/app');

  if (!isLoggedIn && nextUrl.pathname === '/ganti-sandi') {
    return NextResponse.redirect(new URL('/login', nextUrl));
  }

  if (!isLoggedIn && (isAdminRoute || isAppRoute)) {
    const loginUrl = new URL('/login', nextUrl);
    if (req.auth?.error && req.auth.endReason) {
      loginUrl.searchParams.set('sesi', req.auth.endReason);
    } else {
      loginUrl.searchParams.set('callbackUrl', nextUrl.pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  const user = req.auth?.user;

  // Sandi sementara: selama sesi menandai mustChangePassword, /app dan /admin dialihkan ke /ganti-sandi. Anti-loop: /ganti-sandi
  // sendiri TIDAK pernah dialihkan balik oleh middleware (hanya wajib masuk); layar itu menyegarkan sesi sendiri dan melanjutkan
  // bila BE sudah tidak menandainya. Logout bukan rute halaman (POST /auth/logout, dibolehkan BE), jadi tidak terpengaruh.
  if (isLoggedIn && user?.mustChangePassword && (isAdminRoute || isAppRoute)) {
    return NextResponse.redirect(new URL('/ganti-sandi', nextUrl));
  }

  // B40: halaman masuk/daftar untuk sesi yang masih sah dialihkan ke aplikasi. Sesi yang gagal diperbarui (`error`) tetap boleh
  // membuka /login supaya pesan "sesi berakhir" (UI06) terlihat.
  if (isLoggedIn && !req.auth?.error && (nextUrl.pathname === '/login' || nextUrl.pathname === '/register')) {
    return NextResponse.redirect(new URL(user?.globalRole && user.memberships.length === 0 ? '/admin/dashboard' : '/app', nextUrl));
  }

  if (isLoggedIn && isAdminRoute && !user?.globalRole) {
    return NextResponse.redirect(new URL('/app', nextUrl));
  }

  if (isLoggedIn && isAppRoute && user?.globalRole && user.memberships.length === 0) {
    return NextResponse.redirect(new URL('/admin/dashboard', nextUrl));
  }

  return NextResponse.next();
});

export const config = {
  matcher: ['/admin/:path*', '/app/:path*', '/login', '/register', '/ganti-sandi']
};
