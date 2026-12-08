import type { AppSettings, DisplayInfo, LiveState, ScreenTarget, WindowStatus } from '../../shared/types';

interface Props {
  settings: AppSettings | null;
  displays: DisplayInfo[];
  windows: WindowStatus;
  live: LiveState;
  onScreen(kind: 'output' | 'stage', open: boolean, target?: ScreenTarget): void;
  onSettings(): void;
  onClearText(): void;
  onClearBackground(): void;
  onClearAll(): void;
  onBlack(): void;
}

function ScreenControl({
  kind, label, open, target, displays, onScreen,
}: {
  kind: 'output' | 'stage';
  label: string;
  open: boolean;
  target: ScreenTarget;
  displays: DisplayInfo[];
  onScreen: Props['onScreen'];
}) {
  const known = target === 'window' || displays.some((d) => d.id === target);
  const value = known ? String(target) : 'window';
  return (
    <div className={`screen-ctl ${open ? 'on' : ''}`}>
      <button
        className="screen-toggle"
        title={open ? `Close the ${label.toLowerCase()}` : `Open the ${label.toLowerCase()}`}
        onClick={() => onScreen(kind, !open, value === 'window' ? 'window' : Number(value))}
      >
        <span className="dot" /> {label}
      </button>
      <select
        value={value}
        title="Where it shows"
        onChange={(e) => {
          const v = e.target.value;
          onScreen(kind, true, v === 'window' ? 'window' : Number(v));
        }}
      >
        <option value="window">In a window</option>
        {displays.map((d) => (
          <option key={d.id} value={d.id}>
            {d.label} ({d.width}×{d.height}){d.primary ? ' – main' : ''}
          </option>
        ))}
      </select>
    </div>
  );
}

export function TopBar(p: Props) {
  const { live } = p;
  return (
    <header className="op-top">
      <div className="brand">
        <span className="brand-mark">◆</span> Showflow
      </div>
      <ScreenControl
        kind="output" label="Audience" open={p.windows.output}
        target={p.settings?.outputTarget ?? 'window'} displays={p.displays} onScreen={p.onScreen}
      />
      <ScreenControl
        kind="stage" label="Stage" open={p.windows.stage}
        target={p.settings?.stageTarget ?? 'window'} displays={p.displays} onScreen={p.onScreen}
      />
      <div className="spacer" />
      <div className="layer-buttons">
        <button className={!live.textVisible ? 'active' : ''} onClick={p.onClearText} title="Clear the lyrics (C or F2)">
          Clear text
        </button>
        <button
          className={!live.backgroundVisible ? 'active' : ''}
          onClick={p.onClearBackground}
          title="Clear the background (F3)"
        >
          Clear background
        </button>
        <button onClick={p.onClearAll} title="Clear everything (F1 or Esc)">
          Clear all
        </button>
        <button className={`black ${live.black ? 'active' : ''}`} onClick={p.onBlack} title="Black screen (B)">
          Black
        </button>
      </div>
      <button className="icon-btn" onClick={p.onSettings} title="Settings">
        ⚙
      </button>
    </header>
  );
}
