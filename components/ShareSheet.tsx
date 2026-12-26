'use client';

import { useState } from 'react';
import { printLabel, sharePath, whatsappUrl } from '@/lib/link';
import type { Frame } from '@/lib/storage';
import type { PublicCamera } from './CamerasApp';
import Icon from './Icon';
import Modal from './Modal';
import s from './ShareSheet.module.css';
import ui from './ui.module.css';

/** Link do print aberto, ou da câmera ao vivo quando não há print. */
export default function ShareSheet({ cam, frame, thumb, onClose }: { cam: PublicCamera; frame: Frame | null; thumb?: string; onClose: () => void }) {
  const [copied, setCopied] = useState('Copiar link');
  const url = location.origin + sharePath(cam.id, frame?.id);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url); // só existe em HTTPS ou localhost
      setCopied('Link copiado');
    } catch {
      setCopied('Selecione o link acima');
    }
  };

  return (
    <Modal label="Compartilhar" className={s.sheet} onClose={onClose}>
      {(close) => (
        <div className={s.body}>
          <div className={s.top}>
            <h2 className={s.title}>Compartilhar</h2>
            <button className={`${ui.button} ${ui.square}`} onClick={close} aria-label="Fechar">
              <Icon name="close" />
            </button>
          </div>
          <div className={s.preview}>
            {thumb && <img src={thumb} alt="" width={132} height={74} />}
            <div>
              <b>{cam.name}</b>
              <span>{frame ? `Print de ${printLabel(frame)}` : 'Ao vivo'}</span>
            </div>
          </div>
          <p className={s.url}>{url}</p>
          <a className={`${ui.button} ${s.main}`} href={whatsappUrl(cam, frame, url)} target="_blank" rel="noopener">
            Enviar no WhatsApp
          </a>
          <button className={ui.button} onClick={copy}>
            <Icon name="link" />
            <span role="status">{copied}</span>
          </button>
        </div>
      )}
    </Modal>
  );
}
