import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fail, newTry, stateText, summary, watch, type PlayerState } from './player.ts';

/** roda o vigia de segundo em segundo; `moves(s)` diz se o vídeo andou no segundo s */
function run(attempts: number, seconds: number, moves: (s: number) => boolean) {
  let w = newTry(attempts, 0);
  const states: [number, PlayerState][] = [];
  for (let s = 1; s <= seconds; s++) {
    const r = watch(w, s * 1000, moves(s));
    w = r.w;
    if (r.state && states.at(-1)?.[1] !== r.state) states.push([s, r.state]);
    if (r.failed) return { states, failedAt: s, attempts: w.attempts };
  }
  return { states, failedAt: null, attempts: w.attempts };
}

test('primeira conexão: ao vivo assim que o vídeo anda', () => {
  assert.deepEqual(run(0, 20, (s) => s >= 2), { states: [[2, 'live']], failedAt: null, attempts: 0 });
});

test('conexão lenta: mostra o print aos 10 s, mas não corta a tentativa, e vira ao vivo quando a imagem chega', () => {
  assert.deepEqual(run(0, 40, (s) => s >= 20), { states: [[11, 'retrying'], [20, 'live']], failedAt: null, attempts: 0 });
});

test('sem imagem nenhuma: falha depois de 30 s', () => {
  assert.equal(run(0, 60, () => false).failedAt, 31);
});

test('travou no meio: falha 8 s depois de parar', () => {
  assert.equal(run(0, 60, (s) => s <= 20).failedAt, 29);
});

test('stream congelado: recarregar repete 6 s de vídeo e nunca volta a parecer ao vivo', () => {
  const r = run(1, 60, (s) => s <= 6);
  assert.deepEqual(r.states, []);
  assert.equal(r.attempts, 1); // o contador não zera, então chega ao ritmo lento
  assert.equal(r.failedAt, 15);
});

test('sinal voltou de verdade: ao vivo após 10 s contínuos e contador zerado', () => {
  assert.deepEqual(run(12, 30, () => true), { states: [[11, 'live']], failedAt: null, attempts: 0 });
});

test('nunca desiste: 9 falhas em ritmo rápido, depois a cada 25 s', () => {
  assert.deepEqual(fail(0), { attempts: 1, state: 'retrying', delay: 3000 });
  assert.deepEqual(fail(8), { attempts: 9, state: 'retrying', delay: 3000 });
  assert.deepEqual(fail(9), { attempts: 10, state: 'down', delay: 25_000 });
  assert.deepEqual(fail(500), { attempts: 501, state: 'down', delay: 25_000 });
});

test('stateText junta o último print só quando está sem sinal', () => {
  assert.equal(stateText('live', 'hoje, 20:34'), 'Ao vivo');
  assert.equal(stateText('down', 'hoje, 20:34'), 'Sem sinal. Último print: hoje, 20:34');
  assert.equal(stateText('retrying', null), 'Reconectando');
});

test('summary conta as câmeras', () => {
  assert.equal(summary(['live', 'live']), '2 câmeras ao vivo');
  assert.equal(summary(['live']), '1 câmera ao vivo');
  assert.equal(summary(['live', 'down']), '1 de 2 câmeras sem sinal');
  assert.equal(summary(['retrying']), 'Câmera sem sinal');
  assert.equal(summary(['live', 'connecting']), 'Conectando…');
  assert.equal(summary(['live', 'blocked']), '2 câmeras');
});
