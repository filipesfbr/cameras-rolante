'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { isOffline, type PlayerState } from '@/lib/player';
import type { Frame } from '@/lib/storage';
import { dayOption, ddmm, hhmm, stamp, whenText } from '@/lib/time';
import { StateDot } from './CameraPlayer';
import { fetchFrames } from './fetchFrames';
import Icon from './Icon';
import s from './HistoryStrip.module.css';

const POLL_MS = 60_000;
const LIVE_EDGE_PX = 8; // "na ponta ao vivo" = scroll colado à esquerda (mais recente à esquerda)

type Props = {
  cam: string;
  batch: number;
  /** estado do vídeo, para o quadro fixo do começo da faixa, que volta ao presente */
  live: PlayerState;
  onLive: () => void;
  selected: Frame | null;
  /** dia escolhido no seletor; null = a partir do mais recente */
  day: string | null;
  onDay: (day: string | null) => void;
  onOpen: (f: Frame) => void;
  onFrames: (f: Frame[]) => void;
};

/**
 * Faixa horizontal: lote inicial de K thumbs, scroll infinito pra direita (mais antigos).
 * Print novo entra sozinho na esquerda, mas só se o usuário estiver na ponta ao vivo; num dia antigo, não entra.
 */
export default function HistoryStrip({ cam, batch, live, onLive, selected, day, onDay, onOpen, onFrames }: Props) {
  const [frames, setFrames] = useState<Frame[]>([]);
  const [days, setDays] = useState<string[]>([]);
  const buffer = useRef<Frame[]>([]); // chegaram enquanto o usuário estava no passado
  const [buffered, setBuffered] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [more, setMore] = useState(true);
  const scroller = useRef<HTMLDivElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const list = useRef(0); // número da lista atual: resposta de uma lista anterior (outro dia) é descartada
  const busy = useRef(false);
  const oldest = useRef<string | null>(null);
  const newest = useRef<string | null>(null);
  const picked = useRef<string | null>(null); // dia recém-escolhido: abre o print mais recente dele quando a lista chegar

  /** próximo lote mais antigo; o primeiro da lista substitui o que está na tela */
  const loadOlder = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    const mine = list.current;
    const first = oldest.current === null;
    const before = oldest.current ?? (day && `${day}T240000`); // T240000 = depois do último print do dia
    try {
      const got = await fetchFrames(cam, `${before ? `before=${before}&` : ''}limit=${batch}`);
      if (mine !== list.current) return;
      setDays(got.days);
      setFrames((f) => (first ? got.frames : [...f, ...got.frames]));
      if (got.frames.length) {
        oldest.current = got.frames[got.frames.length - 1].id;
        newest.current ??= got.frames[0].id;
        if (picked.current === got.frames[0].day) onOpen(got.frames[0]);
      }
      picked.current = null;
      setMore(got.frames.length >= batch);
      setStatus('ready');
    } catch {
      if (mine !== list.current) return;
      if (first) setFrames([]); // não deixa os prints de um dia embaixo do nome de outro
      setStatus('error');
      setMore(false);
    } finally {
      if (mine === list.current) busy.current = false;
    }
  }, [cam, batch, day, onOpen]);

  // lista nova ao montar e ao trocar de dia; a antiga fica na tela até a resposta chegar
  useEffect(() => {
    list.current++;
    busy.current = false;
    oldest.current = null;
    newest.current = null;
    buffer.current = [];
    setBuffered(0);
    setStatus('loading');
    setMore(true);
    scroller.current?.scrollTo({ left: 0 });
    void loadOlder();
  }, [loadOlder]);

  // o card navega pelas setas usando esta lista
  useEffect(() => onFrames(frames), [frames, onFrames]);

  // print aberto por link: carrega para trás até ele aparecer na faixa
  const last = frames.at(-1)?.id;
  useEffect(() => {
    if (status === 'ready' && more && selected && last && selected.id < last) void loadOlder();
  }, [status, more, selected, last, loadOlder]);

  // seta mudou o print: traz o thumb selecionado pra dentro da faixa (só rola a faixa, nunca a página).
  // Chegar na ponta direita também dispara o scroll infinito.
  const shown = selected && frames.some((f) => f.id === selected.id) ? selected.id : null;
  useEffect(() => {
    const sc = scroller.current;
    const el = sc?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!sc || !el) return;
    const a = el.getBoundingClientRect();
    const b = sc.getBoundingClientRect();
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    if (a.left < b.left) sc.scrollBy({ left: a.left - b.left - 8, behavior });
    else if (a.right > b.right) sc.scrollBy({ left: a.right - b.right + 8, behavior });
  }, [shown]);

  // scroll infinito: sentinela na ponta direita. Recria ao crescer a lista pra re-checar se ainda está visível.
  useEffect(() => {
    if (!more || status !== 'ready' || !sentinel.current) return;
    const io = new IntersectionObserver((e) => e[0].isIntersecting && void loadOlder(), {
      root: scroller.current,
      rootMargin: '0px 160px 0px 0px',
    });
    io.observe(sentinel.current);
    return () => io.disconnect();
  }, [more, status, frames.length, loadOlder]);

  const flush = useCallback(() => {
    const b = buffer.current;
    if (!b.length) return;
    buffer.current = [];
    setBuffered(0);
    setFrames((f) => [...b, ...f]);
  }, []);

  // polling de prints novos. Num dia antigo não roda: o `after` devolve os mais recentes de todos, não os
  // seguintes ao cursor, e os de hoje entrariam colados no dia antigo, com um buraco no meio.
  useEffect(() => {
    if (day) return;
    const id = setInterval(async () => {
      if (document.hidden) return;
      const mine = list.current;
      try {
        if (!newest.current) return void (await loadOlder()); // câmera ainda sem nenhum print
        const got = await fetchFrames(cam, `after=${newest.current}&limit=48`);
        if (!got.frames.length || mine !== list.current) return;
        setDays(got.days);
        newest.current = got.frames[0].id;
        const atLive = (scroller.current?.scrollLeft ?? 0) < LIVE_EDGE_PX;
        if (atLive) setFrames((f) => [...got.frames, ...f]);
        else {
          buffer.current = [...got.frames, ...buffer.current];
          setBuffered(buffer.current.length);
        }
      } catch {
        /* próxima volta tenta de novo */
      }
    }, POLL_MS);
    return () => clearInterval(id);
  }, [cam, day, loadOlder]);

  const pickDay = (d: string) => {
    const loaded = [...buffer.current, ...frames].find((f) => f.day === d); // a lista não tem buracos: é o mais recente do dia
    if (loaded) {
      flush();
      onOpen(loaded);
    } else {
      picked.current = d;
      onDay(d === recent ? null : d);
    }
  };

  const today = stamp().day;
  const recent = days.at(-1);

  return (
    <section className={s.panel} aria-label="Histórico de prints">
      <div className={s.head}>
        <h3 className={s.title}>Histórico</h3>
        {buffered > 0 && (
          <button
            className={s.news}
            onClick={() => {
              flush();
              scroller.current?.scrollTo({ left: 0 });
            }}
          >
            {buffered} {buffered === 1 ? 'novo' : 'novos'}
          </button>
        )}
        {recent && (
          <span className={s.day}>
            <select
              aria-label="Ir para o dia"
              value={(status === 'loading' ? null : selected?.day) ?? day ?? recent}
              onChange={(e) => pickDay(e.target.value)}
            >
              {[...days].reverse().map((d) => (
                <option key={d} value={d}>
                  {dayOption(d, today)}
                </option>
              ))}
            </select>
            <Icon name="down" />
          </span>
        )}
      </div>

      <div className={s.row}>
        <button
          className={`${s.item} ${s.live}`}
          aria-pressed={!selected}
          onClick={() => {
            scroller.current?.scrollTo({ left: 0 });
            onLive();
          }}
        >
          <span className={s.thumb}>
            <StateDot state={live} />
          </span>
          {isOffline(live) ? 'Sem sinal' : 'Ao vivo'}
        </button>
        {frames.length > 0 ? (
          <div ref={scroller} className={s.strip} onScroll={(e) => e.currentTarget.scrollLeft < LIVE_EDGE_PX && flush()}>
            {frames.map((f, i) => (
              <button key={f.id} className={s.item} aria-pressed={f.id === selected?.id} aria-label={`Print: ${whenText(f, today)}`} onClick={() => onOpen(f)}>
                <span className={s.thumb}>
                  <img src={f.thumb} alt="" loading="lazy" decoding="async" width={112} height={63} />
                  {(i === 0 ? f.day !== today : frames[i - 1].day !== f.day) && <span className={s.chip}>{ddmm(f.day)}</span>}
                </span>
                {hhmm(f.t)}
              </button>
            ))}
            {more && <div ref={sentinel} className={s.sentinel} />}
          </div>
        ) : (
          <p className={s.hint}>
            {status === 'loading' && 'Carregando…'}
            {status === 'ready' && 'Sem prints ainda para esta câmera.'}
            {status === 'error' && (
              <>
                Não foi possível carregar.{' '}
                <button
                  className={s.retry}
                  onClick={() => {
                    setStatus('loading');
                    setMore(true);
                    void loadOlder();
                  }}
                >
                  Tentar de novo
                </button>
              </>
            )}
          </p>
        )}
      </div>
    </section>
  );
}
