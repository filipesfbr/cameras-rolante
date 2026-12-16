// Domínio antigo do Render → domínio próprio. /api/ fica de fora para o health check e a API
// pública continuarem respondendo no endereço antigo; o resto vira 301 permanente.
export const LEGACY_HOST = 'cameras-rolante.onrender.com';
export const CANONICAL_ORIGIN = 'https://cameras.rolanters.com.br';

const hostname = (host: string | null | undefined) => (host ?? '').toLowerCase().replace(/:\d+$/, '');

export function legacyRedirect(host: string | null | undefined, pathname: string, search = ''): string | null {
  if (hostname(host) !== LEGACY_HOST) return null;
  if (pathname === '/api' || pathname.startsWith('/api/')) return null;
  return `${CANONICAL_ORIGIN}${pathname.startsWith('/') ? pathname : `/${pathname}`}${search}`;
}
