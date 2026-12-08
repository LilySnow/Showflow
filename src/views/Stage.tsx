// The stage display, for singers and the band: current and next slide as plain
// text, a clock, the countdown and a message from the operator.
import { useEffect, useState } from 'react';
import type { LiveState, SlideLayout } from '../../shared/types';
import { EMPTY_LIVE } from '../../shared/defaults';
import { api } from '../api';
import { formatSeconds, remaining } from '../lib/timer';
import { useRemoteKeys } from './remoteKeys';

function SlideText({ slide, dim = false }: { slide: SlideLayout | null; dim?: boolean }) {
  if (!slide || !slide.rows.length) return <div className="stage-empty">—</div>;
  return (
    <div className={`stage-text ${dim ? 'dim' : ''}`}>
      {slide.rows
        .filter((r) => r.role !== 'spacer')
        .map((r, i) => (
          <div key={i} className={`stage-row role-${r.role}`}>
            {r.text}
          </div>
        ))}
    </div>
  );
}

export function useNow(intervalMs = 250) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(t);
  }, [intervalMs]);
  return now;
}

export function Stage({ live: given }: { live?: LiveState } = {}) {
  const [received, setReceived] = useState<LiveState>(EMPTY_LIVE);
  useEffect(() => {
    if (given) return;
    void api().live.get().then(setReceived);
    return api().live.onState(setReceived);
  }, [given]);
  useRemoteKeys(!given);
  const live = given ?? received;
  const now = useNow();
  const left = remaining(live.timer, now);
  const timerClass = left < 0 ? 'over' : left <= 60 && live.timer.running ? 'warn' : '';

  return (
    <div className="stage-root">
      <header className="stage-top">
        <div className="stage-clock">
          {new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </div>
        <div className="stage-label">
          {live.songTitle ?? ''}
          {live.sectionName ? ` · ${live.sectionName}` : ''}
          {live.black ? ' · BLACK' : !live.textVisible ? ' · TEXT CLEARED' : ''}
        </div>
        <div className={`stage-timer ${timerClass}`}>{formatSeconds(left)}</div>
      </header>
      {live.message && <div className="stage-message">{live.message}</div>}
      <section className="stage-current">
        <SlideText slide={live.slide} />
      </section>
      <section className="stage-next">
        <div className="stage-next-label">NEXT</div>
        <SlideText slide={live.next} dim />
      </section>
    </div>
  );
}
