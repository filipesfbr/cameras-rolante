import { NextResponse, type NextRequest } from 'next/server';
import { legacyRedirect } from './lib/redirect.ts';
import { checkToken } from './lib/session.ts';

export async function proxy(req: NextRequest) {
  // domínio antigo do Render: 301 para o domínio próprio (menos /api, usado pelo health check)
  const legacy = legacyRedirect(req.headers.get('host'), req.nextUrl.pathname, req.nextUrl.search);
  if (legacy) return NextResponse.redirect(legacy, 301);

  const isAdmin = req.nextUrl.pathname === '/admin' || req.nextUrl.pathname.startsWith('/admin/');
  if (isAdmin) {
    if (await checkToken(process.env.ADMIN_PASSWORD ?? '', req.cookies.get('admin')?.value)) return NextResponse.next();
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    url.search = '';
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

// roda em tudo menos /api e /_next (assets estáticos não precisam de redirect nem de auth)
export const config = { matcher: ['/((?!api/|_next/).*)'] };
