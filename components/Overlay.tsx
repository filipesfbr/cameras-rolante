'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Icon from './Icon';
import Modal from './Modal';
import s from './Overlay.module.css';
import ui from './ui.module.css';

type Props = {
  title: string;
  status?: ReactNode;
  /** aviso no topo, ex.: link de um print que já foi apagado */
  note?: string | null;
  children: ReactNode;
  /** navegação entre prints: undefined = sem botões; null = chegou na ponta */
  onNewer?: (() => void) | null;
  onOlder?: (() => void) | null;
  onLive?: () => void;
  onShare?: () => void;
  onClose: () => void;
};

/** Imagem ou vídeo ampliado. No celular em pé a imagem ocupa a altura e rola para os lados; "Ver inteira" alterna. */
export default function Overlay({ title, status, note, children, onNewer, onOlder, onLive, onShare, onClose }: Props) {
  const [near, setNear] = useState(true);
  // ponytail: 40% da largura é onde fica a régua nas duas câmeras de hoje; câmera com a régua em outro lugar pede um campo na config
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // roda depois do showModal() do Modal: antes disso o palco não tem largura
    const el = stage.current;
    if (el) el.scrollLeft = el.scrollWidth * 0.4 - el.clientWidth / 2;
  }, [near]);

  return (
    <Modal
      label={title}
      className={s.overlay}
      onClose={onClose}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') onNewer?.();
        else if (e.key === 'ArrowRight') onOlder?.();
      }}
    >
      {(close) => (
        <>
          <div className={s.top}>
            <div>
              <h2 className={s.title}>{title}</h2>
              {status && (
                <p className={s.status} role="status">
                  {status}
                </p>
              )}
              {note && <p className={s.note}>{note}</p>}
            </div>
            <button className={ui.button} onClick={close}>
              <Icon name="close" />
              Fechar
            </button>
          </div>
          <div ref={stage} className={`${s.stage} ${near ? s.near : ''}`}>
            <div className={s.media}>{children}</div>
          </div>
          <div>
            <p className={s.tip}>{near ? 'Arraste para os lados ou vire o celular' : 'Vire o celular para ver maior'}</p>
            <div className={s.controls}>
              {onNewer !== undefined && (
                <button className={ui.button} onClick={onNewer ?? undefined} aria-disabled={!onNewer}>
                  <Icon name="left" />
                  Mais recente
                </button>
              )}
              {onOlder !== undefined && (
                <button className={ui.button} onClick={onOlder ?? undefined} aria-disabled={!onOlder}>
                  Mais antigo
                  <Icon name="right" />
                </button>
              )}
              {onLive && (
                <button className={`${ui.button} ${s.small}`} onClick={onLive}>
                  <Icon name="live" />
                  Ao vivo
                </button>
              )}
              <button className={`${ui.button} ${s.small} ${s.zoom}`} onClick={() => setNear(!near)}>
                <Icon name="expand" />
                {near ? 'Ver inteira' : 'Aproximar'}
              </button>
              {onShare && (
                <button className={`${ui.button} ${s.small}`} onClick={onShare}>
                  <Icon name="share" />
                  Compartilhar
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </Modal>
  );
}
