'use client';

import { useEffect, useState } from 'react';
import { hhmm, stamp } from '@/lib/time';
import s from './Clock.module.css';

/** Hora de Brasília, a mesma dos prints. */
export default function Clock() {
  const [now, setNow] = useState<{ day: string; t: string } | null>(null); // só preenche no cliente: evita hydration mismatch
  useEffect(() => {
    const tick = () => setNow(stamp());
    tick();
    const i = setInterval(tick, 1000);
    return () => clearInterval(i);
  }, []);
  return (
    <div className={s.time}>
      <span className={s.date}>{now ? now.day.split('-').reverse().join('/') : '--/--/----'}</span> {now ? hhmm(now.t) : '--:--'}
    </div>
  );
}
