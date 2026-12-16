import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CANONICAL_ORIGIN, legacyRedirect } from './redirect.ts';

test('domínio antigo do Render redireciona para o domínio próprio preservando caminho e query', () => {
  assert.equal(legacyRedirect('cameras-rolante.onrender.com', '/'), `${CANONICAL_ORIGIN}/`);
  assert.equal(legacyRedirect('cameras-rolante.onrender.com', '/login', '?next=admin'), `${CANONICAL_ORIGIN}/login?next=admin`);
  // Host pode vir com maiúsculas ou porta
  assert.equal(legacyRedirect('Cameras-Rolante.onrender.com:443', '/admin'), `${CANONICAL_ORIGIN}/admin`);
});

test('domínio novo, localhost ou host ausente não redirecionam', () => {
  for (const host of ['cameras.rolanters.com.br', 'localhost:3000', '127.0.0.1:3000', '', null, undefined]) {
    assert.equal(legacyRedirect(host, '/'), null, String(host));
  }
});

test('domínio antigo não redireciona /api (health check e API pública continuam no endereço antigo)', () => {
  for (const p of ['/api', '/api/health', '/api/frames']) {
    assert.equal(legacyRedirect('cameras-rolante.onrender.com', p), null, p);
  }
  // Só o prefixo /api/ exato fica de fora
  assert.equal(legacyRedirect('cameras-rolante.onrender.com', '/apix'), `${CANONICAL_ORIGIN}/apix`);
});
