import { hhmm, parseCursor } from './time.ts';

/** Caminho que reabre a câmera (ao vivo) ou um print dela. `print` é o cursor que o /api/frames usa. */
export const sharePath = (cam: string, print?: string | null) => `/?${new URLSearchParams(print ? { cam, print } : { cam })}`;

/** Lê os parâmetros do link. null = sem link ou parâmetro inválido (a página abre normal). */
export function parseShare(q: Record<string, string | string[] | undefined>): { cam: string; print: string | null } | null {
  if (typeof q.cam !== 'string' || !q.cam) return null;
  if (q.print === undefined) return { cam: q.cam, print: null };
  return typeof q.print === 'string' && parseCursor(q.print) ? { cam: q.cam, print: q.print } : null;
}

type Cam = { name: string; location: string };

/** Data completa de propósito: quem recebe o link pode ler dias depois, e "hoje" estaria errado. */
export const printLabel = (f: { day: string; t: string }) => `${f.day.slice(8)}/${f.day.slice(5, 7)}/${f.day.slice(0, 4)} às ${hhmm(f.t)}`;

export const whatsappUrl = (cam: Cam, frame: { day: string; t: string } | null, url: string) =>
  `https://wa.me/?text=${encodeURIComponent(`${cam.name} (${cam.location}), ${frame ? printLabel(frame) : 'ao vivo'}: ${url}`)}`;
