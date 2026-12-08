// What the audience sees: background, lyrics with a crossfade, and black.
// Used full-screen by the output window and small in the operator's preview.
import { useEffect, useRef, useState } from 'react';
import type { LiveState, SlideLayout } from '../../shared/types';
import { Background } from './Background';
import { ScaledSlide } from './SlideView';

let layerId = 0;

interface Layer {
  id: number;
  key: string;
  slide: SlideLayout | null;
  leaving: boolean;
}

export function LiveScreen({ live, preview = false }: { live: LiveState; preview?: boolean }) {
  const shown = live.textVisible && !live.black ? live.slide : null;
  const key = shown ? live.slideKey ?? 'slide' : 'none';
  const [layers, setLayers] = useState<Layer[]>([{ id: ++layerId, key, slide: shown, leaving: false }]);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    setLayers((prev) => {
      const top = prev[prev.length - 1];
      if (top && top.key === key) {
        // same slide, maybe new text (edited) or new style: update in place
        return [...prev.slice(0, -1), { ...top, slide: shown }];
      }
      return [...prev.filter((l) => !l.leaving).map((l) => ({ ...l, leaving: true })), { id: ++layerId, key, slide: shown, leaving: false }];
    });
    const t = window.setTimeout(() => setLayers((prev) => prev.filter((l) => !l.leaving)), live.transitionMs + 50);
    timers.current.push(t);
  }, [key, shown, live.transitionMs]);

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const fade = `${Math.max(0, live.transitionMs)}ms`;
  return (
    <div className="ln-screen">
      {live.backgroundVisible && !live.black && <Background bg={live.background} forceMute={preview} />}
      {layers.map((l) => (
        <div
          key={l.id}
          className={`ln-layer ${l.leaving ? 'leaving' : 'entering'}`}
          style={{ animationDuration: fade }}
        >
          <ScaledSlide slide={l.slide} style={live.style} />
        </div>
      ))}
      {live.black && <div className="ln-black" />}
    </div>
  );
}
