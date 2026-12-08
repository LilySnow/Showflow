// Right column: what the audience sees, the stage display, timer and message.
import { useState } from 'react';
import type { LiveState, LiveTimer } from '../../shared/types';
import { LiveScreen } from './LiveScreen';
import { Stage, useNow } from '../views/Stage';
import { formatSeconds, pauseTimer, remaining, resetTimer, startTimer } from '../lib/timer';

interface Props {
  live: LiveState;
  timer: LiveTimer;
  onTimer(t: LiveTimer): void;
  message: string;
  onMessage(m: string): void;
  onPrev(): void;
  onNext(): void;
}

export function LivePanel(p: Props) {
  const now = useNow(500);
  const [draft, setDraft] = useState('');
  const [minutes, setMinutes] = useState(String(Math.round(p.timer.durationSec / 60)));
  const left = remaining(p.timer, now);

  return (
    <aside className="op-live">
      <section className="panel">
        <div className="panel-head">
          <h2>Audience</h2>
          <span className="muted small">
            {p.live.black ? 'Black' : p.live.sectionName ?? (p.live.background ? 'Background' : 'Nothing')}
          </span>
        </div>
        <div className="preview-box">
          <LiveScreen live={p.live} preview />
        </div>
        <div className="nav-buttons">
          <button onClick={p.onPrev} title="Previous slide (← or PageUp)">
            ◀ Previous
          </button>
          <button className="primary" onClick={p.onNext} title="Next slide (→, space or PageDown)">
            Next ▶
          </button>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>Stage display</h2>
        </div>
        <div className="preview-box stage-preview">
          <Stage live={p.live} />
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>Countdown</h2>
          <span className={`timer-readout ${left < 0 ? 'over' : ''}`}>{formatSeconds(left)}</span>
        </div>
        <div className="row-controls">
          <input
            type="number"
            min={0}
            step={1}
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
            onBlur={() => p.onTimer(resetTimer(p.timer, Math.max(0, Number(minutes) || 0) * 60))}
            title="Minutes"
          />
          <span className="muted small">min</span>
          {p.timer.running ? (
            <button onClick={() => p.onTimer(pauseTimer(p.timer))}>Pause</button>
          ) : (
            <button onClick={() => p.onTimer(startTimer(p.timer))}>Start</button>
          )}
          <button onClick={() => p.onTimer(resetTimer(p.timer, Math.max(0, Number(minutes) || 0) * 60))}>Reset</button>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>Stage message</h2>
        </div>
        <form
          className="row-controls"
          onSubmit={(e) => {
            e.preventDefault();
            p.onMessage(draft.trim());
          }}
        >
          <input
            className="grow"
            placeholder="e.g. Repeat chorus"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button type="submit">Show</button>
          <button
            type="button"
            disabled={!p.message}
            onClick={() => {
              p.onMessage('');
              setDraft('');
            }}
          >
            Hide
          </button>
        </form>
      </section>
    </aside>
  );
}
