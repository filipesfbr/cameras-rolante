// Regras de reconexão do vídeo ao vivo, sem DOM nem hls.js (CameraPlayer.tsx liga isto ao <video>).

export type PlayerState =
  | 'connecting'
  | 'live'
  | 'retrying' // caiu ou demora: mostra o último print e tenta em ritmo rápido
  | 'down' // muitas falhas seguidas: mesma coisa, em ritmo lento
  | 'blocked' // o aparelho não deixou tocar sozinho (economia de bateria)
  | 'unsupported';

export const isOffline = (s: PlayerState) => s === 'retrying' || s === 'down' || s === 'unsupported';

const FAST_TRIES = 10;
const FAST_MS = 3_000;
const SLOW_MS = 25_000; // com a conexão e os 10 s de prova, o vídeo volta em até 40 s
const PATIENCE_MS = 10_000; // sem imagem por tanto tempo = mostra o último print, sem cortar a tentativa
const START_MS = 30_000; // prazo da primeira imagem: conexão lenta precisa dele para baixar o primeiro trecho
const STALL_MS = 8_000; // já reproduzia e parou
const STABLE_MS = 10_000; // reprodução contínua que prova que o sinal voltou

export type Watch = { attempts: number; lastMove: number; movingSince: number | null };

export const newTry = (attempts: number, now: number): Watch => ({ attempts, lastMove: now, movingSince: null });

/** Uma falha: quantas já são, o que mostrar e quando tentar de novo. Nunca desiste. */
export function fail(attempts: number) {
  const n = attempts + 1;
  return n < FAST_TRIES
    ? { attempts: n, state: 'retrying' as const, delay: FAST_MS }
    : { attempts: n, state: 'down' as const, delay: SLOW_MS };
}

/**
 * Um passo do vigia. `moved` = o vídeo andou desde o passo anterior.
 * Depois de uma falha, só volta a "ao vivo" com STABLE_MS de reprodução: um stream congelado repete os
 * últimos segundos a cada recarga e, sem isso, apareceria como ao vivo.
 */
export function watch(w: Watch, now: number, moved: boolean): { w: Watch; state: PlayerState | null; failed: boolean } {
  if (moved) {
    const movingSince = w.movingSince ?? now;
    const stable = now - movingSince >= STABLE_MS;
    return {
      w: { attempts: stable ? 0 : w.attempts, lastMove: now, movingSince },
      state: stable || w.attempts === 0 ? 'live' : null,
      failed: false,
    };
  }
  const idle = now - w.lastMove;
  if (w.movingSince !== null) return { w, state: null, failed: idle > STALL_MS };
  return { w, state: w.attempts === 0 && idle > PATIENCE_MS ? 'retrying' : null, failed: idle > START_MS };
}

/** Texto do estado. `print` = "hoje, 20:34" do último print, quando houver. */
export function stateText(s: PlayerState, print?: string | null) {
  if (s === 'live') return 'Ao vivo';
  if (s === 'connecting') return 'Conectando…';
  if (s === 'blocked') return 'Toque na imagem para ver ao vivo';
  const what = s === 'retrying' ? 'Reconectando' : s === 'down' ? 'Sem sinal' : 'Vídeo não funciona neste navegador';
  return print ? `${what}. Último print: ${print}` : what;
}

/** Resumo do cabeçalho */
export function summary(states: PlayerState[]) {
  const n = states.length;
  const off = states.filter(isOffline).length;
  if (off) return n === 1 ? 'Câmera sem sinal' : `${off} de ${n} câmeras sem sinal`;
  if (states.includes('connecting')) return 'Conectando…';
  const cams = n === 1 ? '1 câmera' : `${n} câmeras`;
  return states.includes('blocked') ? cams : `${cams} ao vivo`;
}
