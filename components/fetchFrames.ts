import type { Frame } from '@/lib/storage';

/** Lista do /api/frames. `days` são os dias com print, em ordem crescente. */
export async function fetchFrames(cam: string, qs: string): Promise<{ frames: Frame[]; days: string[] }> {
  const r = await fetch(`/api/frames?cam=${encodeURIComponent(cam)}&${qs}`);
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}
