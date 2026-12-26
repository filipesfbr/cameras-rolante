// Dia e hora sempre em Brasília, independente do TZ do container.
const fmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit',
  hourCycle: 'h23',
});

/** day = AAAA-MM-DD, t = HHmmss (ambos em Brasília) */
export function stamp(d: Date = new Date()) {
  const p = Object.fromEntries(fmt.formatToParts(d).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, t: `${p.hour}${p.minute}${p.second}` };
}

/** cursor = AAAA-MM-DDTHHmmss */
export const cursorOf = (day: string, t: string) => `${day}T${t}`;

export function parseCursor(c: string | null | undefined) {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{6})$/.exec(c ?? '');
  return m ? { day: m[1], t: m[2] } : null;
}

export const isDay = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);

export const hhmm = (t: string) => `${t.slice(0, 2)}:${t.slice(2, 4)}`;
export const ddmm = (day: string) => `${day.slice(8)}/${day.slice(5, 7)}`;

const noon = (day: string) => new Date(`${day}T12:00:00Z`); // meio-dia UTC: somar ou tirar 24 h nunca pula um dia
const dayBefore = (day: string) => new Date(noon(day).getTime() - 86_400_000).toISOString().slice(0, 10);
const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', timeZone: 'UTC' });

/** "hoje", "ontem" ou "15/12" */
const dayWord = (day: string, today: string) => (day === today ? 'hoje' : day === dayBefore(today) ? 'ontem' : ddmm(day));

/** "hoje, 20:34", "ontem, 14:30" ou "15/12, 17:40" */
export const whenText = (f: { day: string; t: string }, today = stamp().day) => `${dayWord(f.day, today)}, ${hhmm(f.t)}`;

/** Opção do seletor de dia: "Hoje, 22/12", "Ontem, 21/12" ou "Terça, 15/12" */
export function dayOption(day: string, today = stamp().day) {
  const w = dayWord(day, today);
  const name = w === ddmm(day) ? weekday.format(noon(day)).split('-')[0] : w;
  return `${name[0].toUpperCase()}${name.slice(1)}, ${ddmm(day)}`;
}
