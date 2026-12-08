// Settings: library folder, look of the lyrics (same options as the
// propresenter-lyrics config.yaml), and transitions.
import type { AppSettings, LyricsConfig, RGB } from '../../shared/types';
import { DEFAULT_LYRICS_CONFIG } from '../../shared/defaults';
import { FONT_CATALOG, layoutSong } from '../lib/layout';
import { ScaledSlide } from './SlideView';

interface Props {
  settings: AppSettings;
  onChange(patch: Partial<AppSettings>): void;
  onImportConfig(): void;
  onClose(): void;
}

const SAMPLE = `[Title]
Showflow 演示
[Chorus]
求你使我们合一 | Breng ons samen`;

const toHex = (c: RGB) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
const fromHex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;

function Num({ label, value, onChange, min = 0, step = 1 }: {
  label: string; value: number; onChange(v: number): void; min?: number; step?: number;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <input type="number" min={min} step={step} value={value} onChange={(e) => onChange(Number(e.target.value) || 0)} />
    </label>
  );
}

function FontField({ label, kind, value, onChange }: {
  label: string; kind: 'chinese' | 'latin'; value: string; onChange(v: string): void;
}) {
  const id = `fonts-${kind}`;
  return (
    <label className="field">
      <span>{label}</span>
      <input list={id} value={value} onChange={(e) => onChange(e.target.value)} />
      <datalist id={id}>
        {Object.keys(FONT_CATALOG[kind]).map((f) => (
          <option key={f} value={f} />
        ))}
      </datalist>
    </label>
  );
}

export function SettingsDialog({ settings, onChange, onImportConfig, onClose }: Props) {
  const c = settings.lyrics;
  const set = (patch: (draft: LyricsConfig) => void) => {
    const draft = structuredClone(c);
    patch(draft);
    onChange({ lyrics: draft });
  };
  const sample = layoutSong(SAMPLE, c);
  const sampleSlide = sample.sections[0]?.slides[0] ?? null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal settings" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>Settings</h2>
          <div className="spacer" />
          <button className="primary" onClick={onClose}>
            Done
          </button>
        </div>
        <div className="settings-body">
          <div className="settings-form">
            <h3>Showflow folder</h3>
            <div className="field wide">
              <span>Songs, playlists and media are in</span>
              <code className="path">{settings.libraryDir}</code>
            </div>
            <p className="muted small">
              To work as a team, put this folder on Google Drive and choose it on every computer (Songs → Folder…).
              On the computer that runs the service, set Google Drive to keep the files offline (“Mirror files”, or
              right-click the folder → Available offline), so everything works without internet. Songs are .txt files
              in the same format as propresenter-lyrics.
            </p>
            <p className="muted small">The settings below belong to this computer only.</p>

            <h3>Lyrics look</h3>
            <div className="field-row">
              <button onClick={onImportConfig}>Import config.yaml…</button>
              <button onClick={() => onChange({ lyrics: DEFAULT_LYRICS_CONFIG })}>Reset to defaults</button>
            </div>
            <div className="field-row">
              <FontField label="Chinese font" kind="chinese" value={c.fonts.chinese} onChange={(v) => set((d) => { d.fonts.chinese = v; })} />
              <FontField label="Latin font" kind="latin" value={c.fonts.latin} onChange={(v) => set((d) => { d.fonts.latin = v; })} />
            </div>
            <div className="field-row">
              <label className="field check">
                <input type="checkbox" checked={c.show_pinyin} onChange={(e) => set((d) => { d.show_pinyin = e.target.checked; })} />
                <span>Pinyin above Chinese</span>
              </label>
              <label className="field check">
                <input type="checkbox" checked={c.show_title} onChange={(e) => set((d) => { d.show_title = e.target.checked; })} />
                <span>Song title in the corner</span>
              </label>
            </div>

            <h4>When the lyric line is Chinese</h4>
            <div className="field-row">
              <Num label="Pinyin size" value={c.chinese.pinyin.size} onChange={(v) => set((d) => { d.chinese.pinyin.size = v; })} />
              <Num label="Chinese size" value={c.chinese.primary.size} onChange={(v) => set((d) => { d.chinese.primary.size = v; })} />
              <Num label="Translation size" value={c.chinese.translation.size} onChange={(v) => set((d) => { d.chinese.translation.size = v; })} />
            </div>
            <h4>When the lyric line is Dutch / English</h4>
            <div className="field-row">
              <Num label="Lyric size" value={c.latin.primary.size} onChange={(v) => set((d) => { d.latin.primary.size = v; })} />
              <Num label="Translation size" value={c.latin.translation.size} onChange={(v) => set((d) => { d.latin.translation.size = v; })} />
              <Num label="Gap before translation" value={c.translation_gap} onChange={(v) => set((d) => { d.translation_gap = v; })} />
            </div>

            <h4>Colour and outline</h4>
            <div className="field-row">
              <label className="field">
                <span>Text colour</span>
                <input type="color" value={toHex(c.text_color)} onChange={(e) => set((d) => { d.text_color = fromHex(e.target.value); })} />
              </label>
              <Num label="Outline width (0 = off)" value={c.stroke.width} step={0.5} onChange={(v) => set((d) => { d.stroke.width = v; })} />
              <label className="field">
                <span>Outline colour</span>
                <input type="color" value={toHex(c.stroke.color)} onChange={(e) => set((d) => { d.stroke.color = fromHex(e.target.value); })} />
              </label>
            </div>

            <h4>Position</h4>
            <div className="field-row">
              <label className="field">
                <span>Lyrics sit at the</span>
                <select value={c.vertical_align} onChange={(e) => set((d) => { d.vertical_align = e.target.value as LyricsConfig['vertical_align']; })}>
                  <option value="top">Top</option>
                  <option value="middle">Middle</option>
                  <option value="bottom">Bottom</option>
                </select>
              </label>
              <Num label="Margin left" value={c.margins.left} onChange={(v) => set((d) => { d.margins.left = v; })} />
              <Num label="Margin right" value={c.margins.right} onChange={(v) => set((d) => { d.margins.right = v; })} />
              <Num label="Margin top" value={c.margins.top} onChange={(v) => set((d) => { d.margins.top = v; })} />
              <Num label="Margin bottom" value={c.margins.bottom} onChange={(v) => set((d) => { d.margins.bottom = v; })} />
            </div>
            <h4>Title</h4>
            <div className="field-row">
              <Num label="Title size" value={c.title.size} onChange={(v) => set((d) => { d.title.size = v; })} />
              <label className="field">
                <span>Align</span>
                <select value={c.title.align} onChange={(e) => set((d) => { d.title.align = e.target.value as LyricsConfig['title']['align']; })}>
                  <option value="left">Left</option>
                  <option value="center">Centre</option>
                  <option value="right">Right</option>
                </select>
              </label>
              <Num label="Right margin" value={c.title.right_margin} onChange={(v) => set((d) => { d.title.right_margin = v; })} />
              <Num label="Bottom margin" value={c.title.bottom_margin} onChange={(v) => set((d) => { d.title.bottom_margin = v; })} />
            </div>

            <h3>Show</h3>
            <div className="field-row">
              <Num label="Fade between slides (ms)" value={settings.transitionMs} step={50} onChange={(v) => onChange({ transitionMs: v })} />
            </div>
          </div>
          <div className="settings-preview">
            <div className="muted small">Preview</div>
            <div className="preview-box">
              <ScaledSlide slide={sampleSlide} style={sample} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
