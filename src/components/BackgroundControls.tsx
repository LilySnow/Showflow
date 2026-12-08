// Bottom left: the background on screen now, whichever module set it.
import type { LiveBackground } from '../../shared/types';

interface Props {
  background: LiveBackground | null;
  backgroundVisible: boolean;
  onChange(bg: LiveBackground | null): void;
}

export function BackgroundControls({ background: bg, backgroundVisible, onChange }: Props) {
  const set = (patch: Partial<LiveBackground>) => bg && onChange({ ...bg, ...patch });
  return (
    <div className="media-controls">
      <div className="panel-head">
        <h2>Background</h2>
      </div>
      {bg ? (
        <div className="bg-controls">
          <div className="bg-name" title={bg.file}>
            {backgroundVisible ? 'Showing: ' : 'Cleared: '}
            {bg.name}
          </div>
          <label title="Darken the background so the text stays readable">
            Darken
            <input type="range" min={0} max={0.9} step={0.05} value={bg.dim} onChange={(e) => set({ dim: Number(e.target.value) })} />
          </label>
          {bg.kind === 'video' && (
            <div className="row-controls">
              <button onClick={() => set({ playing: !bg.playing })}>{bg.playing ? 'Pause' : 'Play'}</button>
              <button onClick={() => set({ restart: bg.restart + 1, playing: true })}>Restart</button>
              <button className={bg.loop ? 'active' : ''} onClick={() => set({ loop: !bg.loop })}>
                Loop
              </button>
              <button className={!bg.muted ? 'active' : ''} onClick={() => set({ muted: !bg.muted })}>
                {bg.muted ? 'Sound off' : 'Sound on'}
              </button>
            </div>
          )}
          <button className="link" onClick={() => onChange(null)}>
            Remove background
          </button>
        </div>
      ) : (
        <div className="muted small">Click a picture or video to show it behind the lyrics.</div>
      )}
    </div>
  );
}
