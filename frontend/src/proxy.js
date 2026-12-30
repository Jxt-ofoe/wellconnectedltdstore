import { NextResponse } from 'next/server';

const ADMIN_COOKIE_NAME = 'wc_admin_session';

export function proxy(request) {
  const { pathname } = request.nextUrl;
  const isProtectedAdminRoute =
    pathname.startsWith('/admin/dashboard') || pathname === '/admin/change-password';

  if (isProtectedAdminRoute) {
    const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
    if (!token) {
      const loginUrl = new URL('/admin/login', request.url);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/dashboard/:path*', '/admin/change-password'],
};
