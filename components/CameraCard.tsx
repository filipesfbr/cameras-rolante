'use client';

import { useEffect, useRef, useState } from 'react';
import { sharePath } from '@/lib/link';
import { isOffline, type PlayerState } from '@/lib/player';
import type { Frame } from '@/lib/storage';
import { whenText } from '@/lib/time';
import type { PublicCamera, SharedLink } from './CamerasApp';
import { LiveMedia, LiveText, useLive } from './CameraPlayer';
import HistoryStrip from './HistoryStrip';
import Icon from './Icon';
import Overlay from './Overlay';
import ShareSheet from './ShareSheet';
import s from './CameraCard.module.css';
import ui from './ui.module.css';

type Props = {
  cam: PublicCamera;
  historyBatch: number;
  /** o que o link compartilhado pediu desta câmera */
  link?: SharedLink;
  /** tela ampliada desta câmera aberta */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** outra tela está por cima: não baixa vídeo */
  paused: boolean;
  onState: (id: string, state: PlayerState) => void;
};

export default function CameraCard({ cam, historyBatch, link, open, onOpenChange, paused, onState }: Props) {
  const live = useLive(cam, !paused);
  const [frame, setFrame] = useState<Frame | null>(link?.frame ?? null); // print aberto; null = ao vivo
  const [day, setDay] = useState<string | null>(link?.day ?? null); // dia escolhido no histórico; null = do mais recente
  const [frames, setFrames] = useState<Frame[]>([]); // lista carregada pela faixa (mais recente primeiro)
  const [gone, setGone] = useState(link?.gone ?? false);
  const [sharing, setSharing] = useState(false);
  const photo = useRef<HTMLButtonElement>(null);

  useEffect(() => onState(cam.id, live.state), [cam.id, live.state, onState]);

  // a barra de endereço acompanha o que está aberto, sem criar entradas no histórico do navegador
  const path = frame || open ? sharePath(cam.id, frame?.id) : '/';
  const shownPath = useRef(path);
  useEffect(() => {
    if (shownPath.current === path) return;
    shownPath.current = path;
    window.history.replaceState(null, '', path);
  }, [path]);

  const goLive = () => {
    setFrame(null);
    setDay(null);
  };
  const idx = frame ? frames.findIndex((f) => f.id === frame.id) : -1;
  const to = (f?: Frame) => (f ? () => setFrame(f) : null);
  // null = ponta da lista. Do print mais recente, avançar volta ao vivo; num dia antigo, para no último do dia.
  const newer = idx > 0 ? to(frames[idx - 1]) : idx === 0 && !day ? goLive : null;
  const older = frame && idx < 0 ? null : to(frames[idx + 1]);

  // no cartão, estes botões somem ao voltar ao vivo: o foco vai para a imagem em vez de se perder
  const leaving = (fn: () => void) => () => {
    fn();
    if (fn === goLive) photo.current?.focus({ preventScroll: true });
  };

  const when = frame && `Print: ${whenText(frame)}`;
  const status = frame ? (
    <>
      <i className={`${ui.dot} ${ui.past}`} />
      {when}
    </>
  ) : (
    <LiveText live={live} />
  );

  return (
    <>
      <article
        className={s.card}
        onKeyDown={(e) => {
          if (!frame || e.target instanceof HTMLSelectElement) return; // no seletor de dia, as setas são dele
          if (e.key === 'ArrowLeft' && newer) leaving(newer)(); // esquerda = mais recente, igual à faixa
          else if (e.key === 'ArrowRight') older?.();
        }}
      >
        <div className={s.media}>
          <button ref={photo} className={s.photo} onClick={() => onOpenChange(true)} aria-label={`Ampliar ${cam.name}`}>
            {/* ampliada, o vídeo está lá: um stream só por câmera */}
            {!open && <LiveMedia live={live} name={cam.name} />}
            {/* o vídeo segue rodando por baixo: voltar ao vivo é instantâneo */}
            {frame && <img src={frame.full} alt="" className={s.frame} />}
          </button>
          {frame && (
            <>
              <button className={`${s.nav} ${s.prev}`} onClick={newer ? leaving(newer) : undefined} aria-disabled={!newer} aria-label="Mais recente">
                <Icon name="left" />
              </button>
              <button className={`${s.nav} ${s.next}`} onClick={older ?? undefined} aria-disabled={!older} aria-label="Mais antigo">
                <Icon name="right" />
              </button>
            </>
          )}
        </div>

        {/* o estado fica embaixo da imagem, nunca por cima: a régua do rio não pode ser coberta */}
        <div className={s.label}>
          <div className={s.info}>
            <h2 className={s.name}>
              {cam.name} <span className={`${s.river} ${frame ? s.word : ''}`}>{cam.location}</span>
            </h2>
            <p role="status" className={`${s.status} ${frame ? s.past : isOffline(live.state) ? s.down : ''}`}>
              {status}
            </p>
          </div>
          {frame && (
            <button className={s.back} onClick={leaving(goLive)} aria-label="Voltar ao vivo">
              <span className={s.word}>Voltar ao vivo</span>
              <span className={s.short}>Ao vivo</span>
            </button>
          )}
          <button className={ui.ghost} onClick={() => setSharing(true)} aria-label="Compartilhar" title="Compartilhar">
            <Icon name="share" />
            <span className={s.word}>Compartilhar</span>
          </button>
          <button className={ui.ghost} onClick={() => onOpenChange(true)} aria-label="Ampliar" title="Ampliar">
            <Icon name="expand" />
            <span className={s.word}>Ampliar</span>
          </button>
        </div>

        <HistoryStrip cam={cam.id} batch={historyBatch} selected={frame} day={day} onDay={setDay} onOpen={setFrame} onFrames={setFrames} />
      </article>

      {/* fora do <article>: evento do React sobe pela árvore de componentes, e a seta andaria dois prints */}
      {open && (
        <Overlay
          title={cam.name}
          status={status}
          note={gone && !frame ? 'O print deste link não está mais disponível.' : null}
          onNewer={newer}
          onOlder={older}
          onLive={goLive}
          onShare={() => setSharing(true)}
          onClose={() => {
            setGone(false);
            onOpenChange(false);
          }}
        >
          {frame ? <img src={frame.full} alt={`${cam.name}, ${when}`} /> : <LiveMedia live={live} name={cam.name} />}
        </Overlay>
      )}
      {sharing && <ShareSheet cam={cam} frame={frame} thumb={(frame ?? live.print ?? frames[0])?.thumb} onClose={() => setSharing(false)} />}
    </>
  );
}
