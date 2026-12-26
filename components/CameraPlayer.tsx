'use client';

import Hls from 'hls.js';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { fail, isOffline, newTry, stateText, watch, type PlayerState } from '@/lib/player';
import type { Frame } from '@/lib/storage';
import { whenText } from '@/lib/time';
import type { PublicCamera } from './CamerasApp';
import { fetchFrames } from './fetchFrames';
import s from './CameraPlayer.module.css';
import ui from './ui.module.css';

const PRINT_POLL_MS = 60_000;

const onVisibility = (fn: () => void) => {
  document.addEventListener('visibilitychange', fn);
  return () => document.removeEventListener('visibilitychange', fn);
};
const usePageVisible = () => useSyncExternalStore(onVisibility, () => !document.hidden, () => true);

/**
 * Liga o <video> ao stream e reconecta sozinho. Desligado (`enabled` falso), não baixa nada.
 * O elemento é estado, não ref: ele troca de lugar entre o cartão e a tela ampliada, e o player o segue.
 */
function usePlayer(url: string, enabled: boolean, start: PlayerState) {
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const [state, setState] = useState(start);
  const tries = useRef(isOffline(start) ? 1 : 0); // falhas seguidas; sobrevive à pausa, senão um stream congelado voltaria como ao vivo

  useEffect(() => {
    if (!video || !enabled) return;

    let hls: Hls | null = null;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let trying = false; // falso entre tentativas e quando não há mais o que vigiar
    let w = newTry(tries.current, performance.now());
    let lastTime = 0;

    const stop = () => {
      trying = false;
      hls?.destroy();
      hls = null;
      video.removeAttribute('src');
      video.load();
    };
    const failed = () => {
      if (!trying) return;
      stop();
      const f = fail(tries.current);
      tries.current = f.attempts;
      setState(f.state);
      retry = setTimeout(load, f.delay);
    };
    const load = () => {
      w = newTry(tries.current, performance.now());
      lastTime = 0;
      trying = true;
      if (Hls.isSupported()) {
        hls = new Hls();
        hls.on(Hls.Events.ERROR, (_, data) => data.fatal && failed());
        hls.loadSource(url);
        hls.attachMedia(video);
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = url; // iPhone antigo: HLS nativo
      } else {
        trying = false;
        return setState('unsupported');
      }
      video.play().catch((e: Error) => {
        if (e.name !== 'NotAllowedError' || !trying) return;
        stop();
        setState('blocked');
      });
    };
    const tick = () => {
      if (!trying) return;
      const moved = !video.paused && video.readyState >= 2 && Math.abs(video.currentTime - lastTime) > 0.05;
      lastTime = video.currentTime;
      const r = watch(w, performance.now(), moved);
      w = r.w;
      tries.current = w.attempts;
      if (r.state) setState(r.state);
      if (r.failed) failed();
    };
    const onNativeError = () => !hls && failed(); // com hls.js, quem avisa é o evento ERROR dele

    setState((old) => (isOffline(old) ? old : 'connecting'));
    load();
    video.addEventListener('timeupdate', tick);
    video.addEventListener('error', onNativeError);
    const id = setInterval(tick, 1000); // travado não dispara timeupdate

    return () => {
      clearInterval(id);
      clearTimeout(retry);
      video.removeEventListener('timeupdate', tick);
      video.removeEventListener('error', onNativeError);
      stop();
    };
  }, [video, url, enabled]);

  return { setVideo, state };
}

/** Último print gravado, buscado só enquanto a câmera está sem sinal. */
function useLastPrint(cam: string, wanted: boolean) {
  const [print, setPrint] = useState<Frame | null>(null);
  useEffect(() => {
    if (!wanted) return;
    let alive = true;
    const get = () =>
      fetchFrames(cam, 'limit=1').then(
        (r) => alive && setPrint(r.frames[0] ?? null),
        () => {}, // sem resposta: fica o que já estava na tela e tenta na próxima volta
      );
    void get();
    const id = setInterval(get, PRINT_POLL_MS);
    return () => {
      alive = false;
      clearInterval(id);
      setPrint(null);
    };
  }, [cam, wanted]);
  return print;
}

export type Live = { setVideo: (el: HTMLVideoElement | null) => void; state: PlayerState; print: Frame | null };

/** Câmera ao vivo com o último print de reserva. `start` = estado que já se conhece dela (a tela cheia herda do cartão). */
export function useLive(cam: PublicCamera, enabled = true, start: PlayerState = 'connecting'): Live {
  const visible = usePageVisible();
  const { setVideo, state } = usePlayer(cam.streamUrl, enabled && visible, start);
  return { setVideo, state, print: useLastPrint(cam.id, enabled && isOffline(state)) };
}

/** Vídeo, ou o último print por cima dele enquanto não há sinal. Preenche o espaço de quem usa. */
export function LiveMedia({ live: { setVideo, state, print }, name }: { live: Live; name: string }) {
  return (
    <span className={s.media}>
      <video ref={setVideo} muted playsInline autoPlay aria-label={`${name}, ao vivo`} />
      {print ? <img src={print.full} alt={`${name}, último print: ${whenText(print)}`} /> : state !== 'live' && <span className={s.waiting}>{stateText(state)}</span>}
    </span>
  );
}

const DOT: Record<PlayerState, string> = {
  connecting: ui.idle,
  live: '',
  retrying: ui.bad,
  down: ui.bad,
  blocked: ui.idle,
  unsupported: ui.bad,
};
export const StateDot = ({ state }: { state: PlayerState }) => <i className={`${ui.dot} ${DOT[state]}`} />;

/** "Ao vivo", "Sem sinal. Último print: hoje, 20:34"… com a bolinha da cor do estado */
export function LiveText({ live: { state, print } }: { live: Live }) {
  return (
    <>
      <StateDot state={state} />
      {stateText(state, print && whenText(print))}
    </>
  );
}
