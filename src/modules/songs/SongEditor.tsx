// Edit a song's lyrics file, with the slides shown live next to it.
import { useEffect, useMemo, useState } from 'react';
import type { LyricsConfig } from '../../../shared/types';
import { layoutSong, playSlides, sectionCode } from '../../lib/layout';
import { ScaledSlide, rgb01, rowsOverflow } from '../../components/SlideView';

/** The song being edited: its file name (null for a new song) and text. */
export interface EditorState {
  file: string | null;
  text: string;
}

interface Props {
  state: EditorState;
  config: LyricsConfig;
  onCancel(): void;
  onSave(file: string | null, text: string): void;
  onDelete?: () => void;
  /** Open the song in the slide editor (fonts, sizes, positions). */
  onEditLook?: () => void;
}

export function SongEditor({ state, config, onCancel, onSave, onDelete, onEditLook }: Props) {
  const [text, setText] = useState(state.text);
  const [debounced, setDebounced] = useState(state.text);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(text), 200);
    return () => window.clearTimeout(t);
  }, [text]);

  const layout = useMemo(() => layoutSong(debounced, config), [debounced, config]);
  const slides = useMemo(() => playSlides(layout), [layout]);
  const dirty = text !== state.text;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        onSave(state.file, text);
      }
      if (e.key === 'Escape' && !dirty) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [text, dirty, state.file, onSave, onCancel]);

  return (
    <div className="modal-backdrop">
      <div className="modal editor">
        <div className="modal-head">
          <h2>{state.file ? `Edit: ${layout.title ?? state.file}` : 'New song'}</h2>
          <button className="link" onClick={() => setHelp((h) => !h)}>
            {help ? 'Hide format help' : 'Format help'}
          </button>
          {onEditLook && (
            <button
              className="link"
              disabled={text !== state.text}
              onClick={onEditLook}
              title={text !== state.text ? 'Save your changes first' : 'Fonts, sizes and positions, in the slide editor'}
            >
              Change the look…
            </button>
          )}
          <div className="spacer" />
          {onDelete &&
            (confirmDelete ? (
              <>
                <span className="muted small">Move this song to the Trash?</span>
                <button className="danger" onClick={onDelete}>
                  Yes, delete
                </button>
                <button onClick={() => setConfirmDelete(false)}>No</button>
              </>
            ) : (
              <button className="danger-outline" onClick={() => setConfirmDelete(true)}>
                Delete
              </button>
            ))}
          <button onClick={onCancel}>{dirty ? 'Discard changes' : 'Close'}</button>
          <button className="primary" onClick={() => onSave(state.file, text)} title="Save (⌘S / Ctrl+S)">
            Save
          </button>
        </div>
        <div className="editor-body">
          <div className="editor-left">
            {help && <FormatHelp />}
            <textarea
              autoFocus
              spellCheck={false}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            {layout.notes.length > 0 && (
              <div className="notes">
                {layout.notes.map((n, i) => (
                  <div key={i}>• {n}</div>
                ))}
              </div>
            )}
          </div>
          <div className="editor-right">
            <div className="muted small">
              {slides.length} slide{slides.length === 1 ? '' : 's'}
              {layout.order ? ` · order ${layout.order.map((i) => sectionCode(layout.sections[i].name)).join(' ')}` : ''}
            </div>
            <div className="editor-slides">
              {slides.map((s) => (
                <div key={s.key} className="editor-slide">
                  {s.groupStart && (
                    <div className="group-label" style={{ color: rgb01(s.color) }}>
                      {s.sectionName}
                    </div>
                  )}
                  <ScaledSlide slide={s.slide} style={layout} className="thumb" />
                  {rowsOverflow(s.slide) && <div className="warn small">⚠ May be too tall for the slide</div>}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function FormatHelp() {
  return (
    <div className="format-help">
      <div>
        <code>[Title]</code> then the song name on the next line
      </div>
      <div>
        <code>[Verse 1]</code> <code>[Chorus]</code> <code>[Pre-Chorus]</code> <code>[Bridge]</code> start a section.
        Own colour: <code>[Bridge | #8800cc]</code>
      </div>
      <div>
        <code>[Order] V1 C V2 C B C</code> play order, repeats included
      </div>
      <div>
        <code>求主留我 | Heer, houd mij</code> lyric | translation (both shown as typed).
      </div>
      <div>
        One line per slide. A line with only <code>//</code> starts a new slide, so the lines between share one.
        <code>a // b</code> breaks a long line.
      </div>
      <div>Other tags such as [youtube] or [ccli] are kept in the file but not shown.</div>
    </div>
  );
}
