import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseShare, sharePath, whatsappUrl } from './link.ts';

const read = (path: string) => parseShare(Object.fromEntries(new URL(path, 'https://x').searchParams));

test('o link escrito é lido de volta igual', () => {
  assert.equal(sharePath('ponte-grassmann', '2026-12-16T164346'), '/?cam=ponte-grassmann&print=2026-12-16T164346');
  assert.deepEqual(read(sharePath('ponte-grassmann', '2026-12-16T164346')), { cam: 'ponte-grassmann', print: '2026-12-16T164346' });
  assert.deepEqual(read(sharePath('ponte-grassmann')), { cam: 'ponte-grassmann', print: null });
});

test('parâmetro ausente, repetido ou inválido abre a página normal', () => {
  assert.equal(parseShare({}), null);
  assert.equal(parseShare({ cam: '' }), null);
  assert.equal(parseShare({ cam: ['a', 'b'] }), null);
  assert.equal(parseShare({ print: '2026-12-16T164346' }), null);
  assert.equal(parseShare({ cam: 'a', print: 'lixo' }), null);
  assert.equal(parseShare({ cam: 'a', print: ['2026-12-16T164346', 'x'] }), null);
});

test('mensagem do WhatsApp leva a data completa e o link inteiro', () => {
  const cam = { name: 'Ponte do Grassmann', location: 'Rio Areia' };
  const url = 'https://x/?cam=ponte-grassmann&print=2026-12-16T164346';
  const text = (u: string) => new URL(u).searchParams.get('text');
  assert.equal(text(whatsappUrl(cam, { day: '2026-12-16', t: '164346' }, url)), `Ponte do Grassmann (Rio Areia), 16/12/2026 às 16:43: ${url}`);
  assert.equal(text(whatsappUrl(cam, null, 'https://x/?cam=a')), 'Ponte do Grassmann (Rio Areia), ao vivo: https://x/?cam=a');
});
