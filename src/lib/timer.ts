import type { LiveTimer } from '../../shared/types';

/** Seconds left on the countdown (negative once it runs over). */
export function remaining(t: LiveTimer, now = Date.now()): number {
  return t.running && t.endsAt ? (t.endsAt - now) / 1000 : t.remainingSec;
}

/** 5:07, 1:02:03, or -0:42 when over time. */
export function formatSeconds(sec: number): string {
  const neg = sec < 0;
  const s = Math.abs(neg ? Math.floor(sec) : Math.ceil(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const body = h ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`;
  return (neg ? '-' : '') + body;
}

export const startTimer = (t: LiveTimer): LiveTimer =>
  t.running ? t : { ...t, running: true, endsAt: Date.now() + t.remainingSec * 1000 };

export const pauseTimer = (t: LiveTimer): LiveTimer =>
  t.running ? { ...t, running: false, endsAt: null, remainingSec: remaining(t) } : t;

export const resetTimer = (t: LiveTimer, durationSec = t.durationSec): LiveTimer => ({
  durationSec, running: false, endsAt: null, remainingSec: durationSec,
});
