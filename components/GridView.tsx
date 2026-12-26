'use client';

import type { PlayerState } from '@/lib/player';
import { LiveMedia, LiveText, useLive } from './CameraPlayer';
import type { PublicCamera } from './CamerasApp';
import Icon from './Icon';
import Modal from './Modal';
import s from './GridView.module.css';
import o from './Overlay.module.css';
import ui from './ui.module.css';

function Tile({ cam, start }: { cam: PublicCamera; start?: PlayerState }) {
  const live = useLive(cam, true, start);
  return (
    <figure className={s.tile}>
      <div className={s.video}>
        <LiveMedia live={live} name={cam.name} />
      </div>
      <figcaption className={s.caption}>
        <b>{cam.name}</b>
        <span>
          <LiveText live={live} />
        </span>
      </figcaption>
    </figure>
  );
}

/** Todas as câmeras na tela inteira. */
export default function GridView({ cameras, states, onClose }: { cameras: PublicCamera[]; states: Record<string, PlayerState>; onClose: () => void }) {
  // colunas conforme a contagem; a última linha incompleta fica centralizada
  const cols = Math.ceil(Math.sqrt(cameras.length));
  const rows = Math.ceil(cameras.length / cols);

  return (
    <Modal label="Todas as câmeras" className={`${o.overlay} ${s.root}`} onClose={onClose}>
      {(close) => (
        <>
          <div className={o.top}>
            <h2 className={o.title}>Todas as câmeras</h2>
            <button className={ui.button} onClick={close}>
              <Icon name="close" />
              Fechar
            </button>
          </div>
          <div className={s.grid} style={{ '--cols': cols, '--rows': rows } as React.CSSProperties}>
            {cameras.map((c) => (
              <Tile key={c.id} cam={c} start={states[c.id]} />
            ))}
          </div>
        </>
      )}
    </Modal>
  );
}
