'use client';

import { useCallback, useState } from 'react';
import type { PlayerState } from '@/lib/player';
import type { Frame } from '@/lib/storage';
import CameraCard from './CameraCard';
import Clock from './Clock';
import GridView from './GridView';
import Icon from './Icon';
import s from './CamerasApp.module.css';
import ui from './ui.module.css';

export type PublicCamera = {
  id: string;
  name: string;
  location: string;
  streamUrl: string;
};

/** Link compartilhado já resolvido no servidor. `gone` = o print pedido não existe mais. */
export type SharedLink = { cam: string; frame: Frame | null; day: string | null; gone: boolean };

const toggleTheme = () => {
  const t = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  document.documentElement.dataset.theme = t;
  document.cookie = `theme=${t}; path=/; max-age=31536000; samesite=lax`;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'light' ? '#faf8f4' : '#26221d');
};

const GRID = '*'; // id de câmera é slug, nunca "*"

export default function CamerasApp({ cameras, historyBatch, notice, link }: { cameras: PublicCamera[]; historyBatch: number; notice?: string; link?: SharedLink | null }) {
  const [screen, setScreen] = useState<string | null>(link?.cam ?? null); // tela por cima da página: id da câmera ampliada ou GRID
  const [states, setStates] = useState<Record<string, PlayerState>>({});
  const onState = useCallback((id: string, state: PlayerState) => setStates((old) => ({ ...old, [id]: state })), []);

  return (
    <>
      <header className={s.header}>
        <div className={s.brand}>
          <svg width="26" height="34" viewBox="0 0 26 34" fill="none" aria-hidden="true">
            <rect x="2" y="2" width="22" height="30" rx="11" style={{ fill: 'var(--brand-bg)', stroke: 'var(--ink)' }} strokeWidth="1.8" />
            <path d="M7.5 13 V10.5 H10 M16 10.5 H18.5 V13 M7.5 21 V23.5 H10 M16 23.5 H18.5 V21" style={{ stroke: 'var(--ink)' }} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" opacity=".55" />
            <circle cx="13" cy="17" r="1.9" style={{ fill: 'var(--brand)' }} />
          </svg>
          <div>
            <h1 className={s.name}>
              Câmeras <span className={s.brandAccent}>Rolante</span>
            </h1>
            <p className={s.place}>Rios de Rolante/RS</p>
          </div>
        </div>
        <Clock />
        {cameras.length > 0 && (
          <button className={`${ui.ghost} ${s.wideOnly}`} onClick={() => setScreen(GRID)}>
            <Icon name="grid" />
            Tela cheia
          </button>
        )}
        <button className={`${ui.ghost} ${ui.square}`} onClick={toggleTheme} aria-label="Alternar tema claro/escuro">
          {/* o ícone sai do data-theme via CSS: sem estado, sem hydration mismatch */}
          <Icon name="sun" className={s.sun} />
          <Icon name="moon" className={s.moon} />
        </button>
      </header>

      {notice && (
        <div className={s.notice} role="status">
          {notice}
        </div>
      )}

      <main className={s.main}>
        {cameras.length === 0 ? (
          <p className={s.empty}>Nenhuma câmera ativa no momento.</p>
        ) : (
          <div className={`${s.grid} ${cameras.length === 1 ? s.solo : ''}`}>
            {cameras.map((c) => (
              <CameraCard
                key={c.id}
                cam={c}
                historyBatch={historyBatch}
                link={link?.cam === c.id ? link : undefined}
                open={screen === c.id}
                onOpenChange={(open) => setScreen(open ? c.id : null)}
                paused={screen !== null && screen !== c.id}
                onState={onState}
              />
            ))}
          </div>
        )}
      </main>

      {screen === GRID && <GridView cameras={cameras} states={states} onClose={() => setScreen(null)} />}
    </>
  );
}
