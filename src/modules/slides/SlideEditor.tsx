// The slide editor: like a small ProPresenter / PowerPoint editor.
//   left    the slides (add, duplicate, delete, reorder)
//   middle  the slide: click a text box to select it, drag to move, drag a
//           corner to resize, double-click to edit its text
//   right   the selected text box (text; per line or for all lines: font,
//           size, bold/italic, colour, outline, alignment; box position) and
//           the slide (background, section name)
// Changes are kept until Save; ⌘Z / Ctrl+Z undoes them.
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { Box, Deck, DeckSlide, MediaItem, RGB, RichBox, RichParagraph, RichRun, SlideStyle } from '../../../shared/types';
import type { ModuleActions, ModuleContext } from '../../core/module';
import { api, mediaUrl, uid } from '../../api';
import { SlideCanvas, ScaledSlide, useSize } from '../../components/SlideView';
import { FONT_CATALOG } from '../../lib/layout';
import { boxText, defaultRun, mediaOf, newSlide, newTextBox, slideLayout } from './deck';

interface Props {
  file: string | null;
  initial: Deck;
  ctx: ModuleContext;
  actions: ModuleActions;
  onSaved?(file: string): void;
}

/** Which lines of the selected box the style controls change. */
type Target = 'all' | number;
type Corner = 'nw' | 'ne' | 'sw' | 'se';
type CopiedStyle = { run: Omit<RichRun, 'text'>; align: RichParagraph['align']; valign: RichBox['valign'] };

const toHex = (c: RGB) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
const fromHex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
const paraText = (p: RichParagraph) => p.runs.map((r) => r.text).join('');
const MIN = 40;

/** Every box gets an id (needed for selecting); files from older versions may lack them. */
function withIds(deck: Deck): Deck {
  return {
    ...deck,
    slides: deck.slides.map((s) => ({ ...s, id: s.id || uid(), boxes: s.boxes.map((b) => ({ ...b, id: b.id || uid() })) })),
  };
}

function cloneSlide(s: DeckSlide): DeckSlide {
  const c = structuredClone(s);
  return { ...c, id: uid(), boxes: c.boxes.map((b) => ({ ...b, id: uid() })) };
}

export function SlideEditor({ file: initialFile, initial, ctx, actions, onSaved }: Props) {
  const [file, setFile] = useState(initialFile);
  const [deck, setDeck] = useState<Deck>(() => withIds(initial));
  const [savedJson, setSavedJson] = useState(() => (initialFile ? JSON.stringify(withIds(initial)) : ''));
  const [slideIndex, setSlideIndex] = useState(0);
  const [boxId, setBoxId] = useState<string | null>(null);
  const [target, setTarget] = useState<Target>('all');
  const [copied, setCopied] = useState<CopiedStyle | null>(null);
  const [confirm, setConfirm] = useState<'delete' | 'discard' | null>(null);
  const [saving, setSaving] = useState(false);
  const textRef = useRef<HTMLTextAreaElement>(null);

  // ------------------------------------------------------------------ undo / redo
  const deckRef = useRef(deck);
  deckRef.current = deck;
  const history = useRef({ past: [] as Deck[], future: [] as Deck[], key: '' as string | null, time: 0 });
  const [, setHistoryTick] = useState(0);

  /** Change the presentation. Changes with the same key in a row (typing, dragging) undo as one step. */
  const commit = useCallback((next: Deck, key: string | null = null) => {
    const h = history.current;
    const now = Date.now();
    if (!(key && key === h.key && now - h.time < 1500)) {
      h.past.push(deckRef.current);
      if (h.past.length > 200) h.past.shift();
    }
    h.future = [];
    h.key = key;
    h.time = now;
    setDeck(next);
    setHistoryTick((t) => t + 1);
  }, []);

  const undo = useCallback(() => {
    const h = history.current;
    const prev = h.past.pop();
    if (!prev) return;
    h.future.push(deckRef.current);
    h.key = null;
    setDeck(prev);
    setHistoryTick((t) => t + 1);
  }, []);

  const redo = useCallback(() => {
    const h = history.current;
    const next = h.future.pop();
    if (!next) return;
    h.past.push(deckRef.current);
    h.key = null;
    setDeck(next);
    setHistoryTick((t) => t + 1);
  }, []);

  // ------------------------------------------------------------------ current slide / box
  const si = Math.min(slideIndex, deck.slides.length - 1);
  const slide = deck.slides[si];
  const box = slide?.boxes.find((b) => b.id === boxId) ?? null;
  const dirty = JSON.stringify(deck) !== savedJson;

  const updateSlide = useCallback(
    (fn: (s: DeckSlide) => DeckSlide, key: string | null = null) => {
      const d = deckRef.current;
      commit({ ...d, slides: d.slides.map((s, i) => (i === si ? fn(s) : s)) }, key);
    },
    [commit, si],
  );

  const updateBox = useCallback(
    (id: string, fn: (b: RichBox) => RichBox, key: string | null = null) => {
      updateSlide((s) => ({ ...s, boxes: s.boxes.map((b) => (b.id === id ? fn(b) : b)) }), key);
    },
    [updateSlide],
  );

  useEffect(() => {
    if (box && target !== 'all' && target >= box.paragraphs.length) setTarget('all');
  }, [box, target]);

  // ------------------------------------------------------------------ slide operations
  const addSlide = () => {
    const s = newSlide(ctx.lyrics, deck.size);
    s.background = slide?.background ? structuredClone(slide.background) : null; // keep a series consistent
    commit({ ...deck, slides: [...deck.slides.slice(0, si + 1), s, ...deck.slides.slice(si + 1)] });
    setSlideIndex(si + 1);
    setBoxId(null);
  };
  const duplicateSlide = () => {
    commit({ ...deck, slides: [...deck.slides.slice(0, si + 1), cloneSlide(slide), ...deck.slides.slice(si + 1)] });
    setSlideIndex(si + 1);
    setBoxId(null);
  };
  const deleteSlide = () => {
    if (deck.slides.length < 2) return;
    commit({ ...deck, slides: deck.slides.filter((_, i) => i !== si) });
    setSlideIndex(Math.max(0, si - 1));
    setBoxId(null);
  };
  const moveSlide = (dir: -1 | 1) => {
    const j = si + dir;
    if (j < 0 || j >= deck.slides.length) return;
    const slides = [...deck.slides];
    [slides[si], slides[j]] = [slides[j], slides[si]];
    commit({ ...deck, slides });
    setSlideIndex(j);
  };

  // ------------------------------------------------------------------ box operations
  const addBox = () => {
    const b = newTextBox(ctx.lyrics, deck.size);
    updateSlide((s) => ({ ...s, boxes: [...s.boxes, b] }));
    setBoxId(b.id!);
    setTarget('all');
    setTimeout(() => textRef.current?.select(), 0);
  };
  const deleteBox = useCallback(() => {
    if (!boxId) return;
    updateSlide((s) => ({ ...s, boxes: s.boxes.filter((b) => b.id !== boxId) }));
    setBoxId(null);
  }, [boxId, updateSlide]);
  const setBounds = useCallback(
    (id: string, bounds: Box, key: string | null) => updateBox(id, (b) => ({ ...b, bounds }), key),
    [updateBox],
  );

  /** Text changed: lines keep their own style; a new line takes the style of the line above. */
  const setText = (value: string) => {
    if (!box) return;
    updateBox(
      box.id!,
      (b) => ({
        ...b,
        paragraphs: value.split('\n').map((t, i): RichParagraph => {
          const same = b.paragraphs[i];
          if (same && paraText(same) === t) return same;
          const from = same ?? b.paragraphs[b.paragraphs.length - 1];
          const st = from?.runs[0] ?? defaultRun(ctx.lyrics);
          return { align: from?.align ?? 'center', runs: [{ ...st, text: t }] };
        }),
      }),
      `text:${box.id}`,
    );
  };

  const isTarget = (i: number) => target === 'all' || target === i;
  const shown: RichRun | null = box ? (target === 'all' ? box.paragraphs[0]?.runs[0] : box.paragraphs[target]?.runs[0]) ?? null : null;
  const shownAlign = box ? (target === 'all' ? box.paragraphs[0]?.align : box.paragraphs[target]?.align) ?? 'center' : 'center';

  const setStyle = (patch: Partial<Omit<RichRun, 'text'>>, key: string | null = null) => {
    if (!box) return;
    updateBox(
      box.id!,
      (b) => ({
        ...b,
        paragraphs: b.paragraphs.map((p, i) => (isTarget(i) ? { ...p, runs: p.runs.map((r) => ({ ...r, ...patch })) } : p)),
      }),
      key,
    );
  };
  const setAlign = (align: RichParagraph['align']) => {
    if (!box) return;
    updateBox(box.id!, (b) => ({ ...b, paragraphs: b.paragraphs.map((p, i) => (isTarget(i) ? { ...p, align } : p)) }));
  };

  const copyStyle = () => {
    if (!box || !shown) return;
    const { text: _t, ...run } = shown;
    setCopied({ run, align: shownAlign, valign: box.valign });
  };
  const pasteStyle = () => {
    if (!box || !copied) return;
    updateBox(box.id!, (b) => ({
      ...b,
      valign: copied.valign,
      paragraphs: b.paragraphs.map((p) => ({ align: copied.align, runs: p.runs.map((r) => ({ ...r, ...copied.run })) })),
    }));
  };

  // ------------------------------------------------------------------ save / close / delete
  const save = useCallback(async () => {
    setSaving(true);
    try {
      const current = deckRef.current;
      const saved = await api().presentations.save(file, current);
      setFile(saved);
      setSavedJson(JSON.stringify(current));
      await actions.reloadLibrary();
      onSaved?.(saved);
    } catch (e) {
      actions.report(e);
    } finally {
      setSaving(false);
    }
  }, [file, actions, onSaved]);

  const close = () => (dirty ? setConfirm('discard') : actions.closeModal());

  const removePresentation = async () => {
    if (!file) return;
    try {
      await api().presentations.remove(file);
      actions.closeModal();
      actions.select(null);
      await actions.reloadLibrary();
    } catch (e) {
      actions.report(e);
    }
  };

  // ------------------------------------------------------------------ keys
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = !!t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName));
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void save();
        return;
      }
      if (typing) return;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
        return;
      }
      if (!box) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        deleteBox();
        return;
      }
      const step = e.shiftKey ? 10 : 1;
      const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (d) {
        e.preventDefault();
        const [x, y, w, h] = box.bounds;
        setBounds(box.id!, [x + d[0], y + d[1], w, h], `nudge:${box.id}`);
      }
      if (e.key === 'Escape') setBoxId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [box, deleteBox, setBounds, undo, redo, save]);

  const style: SlideStyle = { slideSize: deck.size, textColor: [255, 255, 255], stroke: { width: 0, color: [0, 0, 0] } };
  const media = ctx.library.media;
  const h = history.current;

  return (
    <div className="modal-backdrop">
      <div className="modal slide-editor">
        <div className="modal-head">
          <input
            className="se-title"
            value={deck.title}
            onChange={(e) => commit({ ...deck, title: e.target.value }, 'title')}
            placeholder="Presentation name"
            title="Name of the presentation"
          />
          <button onClick={undo} disabled={!h.past.length} title="Undo (⌘Z / Ctrl+Z)">
            ↶ Undo
          </button>
          <button onClick={redo} disabled={!h.future.length} title="Redo (⇧⌘Z / Ctrl+Y)">
            ↷ Redo
          </button>
          <div className="spacer" />
          {confirm === 'delete' ? (
            <>
              <span className="muted small">Move this presentation to the Trash, for everyone?</span>
              <button className="danger" onClick={removePresentation}>
                Yes, delete
              </button>
              <button onClick={() => setConfirm(null)}>No</button>
            </>
          ) : confirm === 'discard' ? (
            <>
              <span className="muted small">Close without saving your changes?</span>
              <button className="danger" onClick={actions.closeModal}>
                Discard changes
              </button>
              <button onClick={() => setConfirm(null)}>Keep editing</button>
            </>
          ) : (
            <>
              {file && (
                <button className="danger-outline" onClick={() => setConfirm('delete')}>
                  Delete
                </button>
              )}
              <button onClick={close}>Close</button>
            </>
          )}
          <button className="primary" onClick={() => void save()} disabled={saving || (!dirty && !!file)} title="Save (⌘S / Ctrl+S)">
            {saving ? 'Saving…' : dirty || !file ? 'Save' : 'Saved'}
          </button>
        </div>

        <div className="se-body">
          {/* ---------------------------------------------------------------- slides */}
          <div className="se-slides">
            <div className="se-slide-buttons">
              <button onClick={addSlide} title="New slide after this one">
                + Slide
              </button>
              <button onClick={duplicateSlide} title="Copy this slide">
                Duplicate
              </button>
            </div>
            <div className="se-slide-list">
              {deck.slides.map((s, i) => {
                const m = mediaOf(s, media);
                return (
                  <button
                    key={s.id}
                    className={`se-thumb ${i === si ? 'selected' : ''}`}
                    onClick={() => {
                      setSlideIndex(i);
                      setBoxId(null);
                    }}
                  >
                    <span className="se-num">{i + 1}</span>
                    <ScaledSlide slide={slideLayout(s)} style={style} className="thumb">
                      {m && <MediaFill m={m} size={deck.size} />}
                    </ScaledSlide>
                    {s.group && <span className="se-group">{s.group.name}</span>}
                  </button>
                );
              })}
            </div>
            <div className="se-slide-buttons">
              <button onClick={() => moveSlide(-1)} disabled={si === 0} title="Move up">
                ↑
              </button>
              <button onClick={() => moveSlide(1)} disabled={si === deck.slides.length - 1} title="Move down">
                ↓
              </button>
              <button onClick={deleteSlide} disabled={deck.slides.length < 2} title="Delete this slide">
                Delete
              </button>
            </div>
          </div>

          {/* ---------------------------------------------------------------- canvas */}
          <div className="se-center">
            <div className="se-toolbar">
              <button onClick={addBox}>+ Text box</button>
              <span className="muted small">
                Click a text box to change it · drag to move · drag a corner to resize · double-click to edit the text
              </span>
            </div>
            {slide && (
              <EditorCanvas
                slide={slide}
                size={deck.size}
                style={style}
                media={mediaOf(slide, media)}
                selected={boxId}
                onSelect={(id) => {
                  setBoxId(id);
                  if (id !== boxId) setTarget('all');
                }}
                onBounds={setBounds}
                onEditText={() => setTimeout(() => textRef.current?.focus(), 0)}
              />
            )}
          </div>

          {/* ---------------------------------------------------------------- inspector */}
          <div className="se-inspector">
            {box && shown ? (
              <section>
                <h3>Text box</h3>
                <label className="field">
                  <span>Text (one line per line on the slide)</span>
                  <textarea ref={textRef} className="se-text" value={boxText(box)} onChange={(e) => setText(e.target.value)} rows={5} />
                </label>
                <label className="field">
                  <span>Change the style of</span>
                  <select value={String(target)} onChange={(e) => setTarget(e.target.value === 'all' ? 'all' : Number(e.target.value))}>
                    <option value="all">All lines</option>
                    {box.paragraphs.map((p, i) => (
                      <option key={i} value={i}>
                        Line {i + 1}: {paraText(p).replace(/ /g, ' ').trim().slice(0, 28) || '(empty)'}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Font</span>
                  <select value={shown.font} onChange={(e) => setStyle({ font: e.target.value })}>
                    {!Object.values(FONT_CATALOG).some((k) => Object.values(k).some(([ps]) => ps === shown.font)) && (
                      <option value={shown.font}>{shown.font} (from the file)</option>
                    )}
                    <optgroup label="Latin">
                      {Object.entries(FONT_CATALOG.latin).map(([label, [ps]]) => (
                        <option key={ps} value={ps}>
                          {label}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Chinese">
                      {Object.entries(FONT_CATALOG.chinese).map(([label, [ps]]) => (
                        <option key={ps} value={ps}>
                          {label}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </label>
                <div className="field-row">
                  <label className="field">
                    <span>Size</span>
                    <input
                      type="number"
                      min={8}
                      max={600}
                      value={Math.round(shown.size * 10) / 10}
                      onChange={(e) => setStyle({ size: Math.max(1, Number(e.target.value) || 1) }, `size:${box.id}:${target}`)}
                    />
                  </label>
                  <label className="field">
                    <span>Colour</span>
                    <input type="color" value={toHex(shown.color)} onChange={(e) => setStyle({ color: fromHex(e.target.value) }, `color:${box.id}`)} />
                  </label>
                  <div className="field">
                    <span>Style</span>
                    <div className="se-toggles">
                      <button className={shown.bold ? 'active' : ''} onClick={() => setStyle({ bold: !shown.bold })} title="Bold">
                        <b>B</b>
                      </button>
                      <button className={shown.italic ? 'active' : ''} onClick={() => setStyle({ italic: !shown.italic })} title="Italic">
                        <i>I</i>
                      </button>
                    </div>
                  </div>
                </div>
                <div className="field-row">
                  <label className="field">
                    <span>Outline (% of size)</span>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      step={0.5}
                      value={shown.stroke.width}
                      onChange={(e) => setStyle({ stroke: { ...shown.stroke, width: Math.max(0, Number(e.target.value) || 0) } }, `stroke:${box.id}`)}
                    />
                  </label>
                  <label className="field">
                    <span>Outline colour</span>
                    <input
                      type="color"
                      value={toHex(shown.stroke.color)}
                      onChange={(e) => setStyle({ stroke: { ...shown.stroke, color: fromHex(e.target.value) } }, `strokec:${box.id}`)}
                    />
                  </label>
                </div>
                <div className="field">
                  <span>Alignment</span>
                  <div className="se-toggles">
                    {(['left', 'center', 'right'] as const).map((a) => (
                      <button key={a} className={shownAlign === a ? 'active' : ''} onClick={() => setAlign(a)}>
                        {a === 'left' ? 'Left' : a === 'center' ? 'Centre' : 'Right'}
                      </button>
                    ))}
                  </div>
                </div>

                <h4>Box</h4>
                <div className="field">
                  <span>Text sits at the</span>
                  <div className="se-toggles">
                    {(['top', 'middle', 'bottom'] as const).map((v) => (
                      <button key={v} className={box.valign === v ? 'active' : ''} onClick={() => updateBox(box.id!, (b) => ({ ...b, valign: v }))}>
                        {v === 'top' ? 'Top' : v === 'middle' ? 'Middle' : 'Bottom'}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="field-row se-xywh">
                  {(['X', 'Y', 'Width', 'Height'] as const).map((label, i) => (
                    <label key={label} className="field">
                      <span>{label}</span>
                      <input
                        type="number"
                        value={Math.round(box.bounds[i])}
                        onChange={(e) => {
                          const b = [...box.bounds] as Box;
                          b[i] = Number(e.target.value) || 0;
                          if (i >= 2) b[i] = Math.max(MIN, b[i]);
                          setBounds(box.id!, b, `xywh:${box.id}:${i}`);
                        }}
                      />
                    </label>
                  ))}
                </div>
                <div className="se-buttons">
                  <button onClick={() => setBounds(box.id!, [Math.round((deck.size[0] - box.bounds[2]) / 2), box.bounds[1], box.bounds[2], box.bounds[3]], null)}>
                    Centre on slide
                  </button>
                  <button onClick={() => setBounds(box.id!, [0, box.bounds[1], deck.size[0], box.bounds[3]], null)}>Full width</button>
                  <button onClick={copyStyle} title="Remember this box's font, size, colour, outline and alignment">
                    Copy style
                  </button>
                  <button onClick={pasteStyle} disabled={!copied} title="Give this box the copied style">
                    Paste style
                  </button>
                  <button className="danger-outline" onClick={deleteBox}>
                    Delete text box
                  </button>
                </div>
              </section>
            ) : (
              <p className="muted small">Click a text box on the slide to change its text and style, or add one with + Text box.</p>
            )}

            {slide && (
              <section>
                <h3>Slide {si + 1}</h3>
                <label className="field">
                  <span>Background</span>
                  <select
                    value={slide.background?.kind === 'media' ? `m:${slide.background.file}` : slide.background?.kind === 'color' ? 'color' : 'none'}
                    onChange={(e) => {
                      const v = e.target.value;
                      updateSlide((s) => ({
                        ...s,
                        background:
                          v === 'none' ? null : v === 'color' ? { kind: 'color', color: s.background?.kind === 'color' ? s.background.color : [20, 40, 80] } : { kind: 'media', file: v.slice(2) },
                      }));
                    }}
                  >
                    <option value="none">None (keeps what is showing)</option>
                    <option value="color">Colour</option>
                    {media.length > 0 && (
                      <optgroup label="Picture or video from Media">
                        {media.map((m) => (
                          <option key={m.file} value={`m:${m.file}`}>
                            {m.name}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {slide.background?.kind === 'media' && !media.some((m) => m.file === (slide.background as { file: string }).file) && (
                      <option value={`m:${slide.background.file}`}>{slide.background.file} (missing)</option>
                    )}
                  </select>
                </label>
                {slide.background?.kind === 'color' && (
                  <label className="field">
                    <span>Colour</span>
                    <input
                      type="color"
                      value={toHex(slide.background.color)}
                      onChange={(e) => updateSlide((s) => ({ ...s, background: { kind: 'color', color: fromHex(e.target.value) } }), `bg:${slide.id}`)}
                    />
                  </label>
                )}
                {slide.background?.kind === 'media' && (
                  <p className="muted small">A picture or video stays as the background on the next slides too, until another one is chosen.</p>
                )}
                <label className="field">
                  <span>Section name (shown above the slide in the grid)</span>
                  <input
                    value={slide.group?.name ?? ''}
                    placeholder="e.g. Reading, Verse 1"
                    onChange={(e) =>
                      updateSlide(
                        (s) => ({ ...s, group: e.target.value ? { name: e.target.value, color: s.group?.color ?? [0.85, 0.6, 0.15] } : undefined }),
                        `group:${slide.id}`,
                      )
                    }
                  />
                </label>
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** A picture or video covering the slide (in thumbnails and the canvas). */
function MediaFill({ m, size }: { m: MediaItem; size: [number, number] }) {
  const style = { position: 'absolute' as const, left: 0, top: 0, width: size[0], height: size[1], objectFit: 'cover' as const };
  return m.kind === 'image' ? <img src={mediaUrl(m.file)} alt="" style={style} /> : <video src={`${mediaUrl(m.file)}#t=1`} muted preload="metadata" style={style} />;
}

// ---------------------------------------------------------------------------- canvas
function EditorCanvas({
  slide, size, style, media, selected, onSelect, onBounds, onEditText,
}: {
  slide: DeckSlide;
  size: [number, number];
  style: SlideStyle;
  media: MediaItem | null;
  selected: string | null;
  onSelect(id: string | null): void;
  onBounds(id: string, b: Box, key: string | null): void;
  onEditText(): void;
}) {
  const [ref, area] = useSize<HTMLDivElement>();
  const [W, H] = size;
  const k = area.w && area.h ? Math.min((area.w - 24) / W, (area.h - 24) / H) : 0;
  const ox = (area.w - W * k) / 2;
  const oy = (area.h - H * k) / 2;
  const drag = useRef<{ id: string; mode: 'move' | Corner; x: number; y: number; start: Box; key: string } | null>(null);
  const [guide, setGuide] = useState(false);
  const layout = useMemo(() => slideLayout(slide), [slide]);

  const begin = (e: ReactPointerEvent, id: string, mode: 'move' | Corner) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    onSelect(id);
    const b = slide.boxes.find((x) => x.id === id);
    if (!b) return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { id, mode, x: e.clientX, y: e.clientY, start: b.bounds, key: `drag:${id}:${Date.now()}` };
  };

  const move = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d || !k) return;
    const dx = (e.clientX - d.x) / k;
    const dy = (e.clientY - d.y) / k;
    let [x, y, w, h] = d.start;
    // dragging keeps boxes on the slide, so their corners can always be grabbed
    // (the X / Y / Width / Height fields still accept anything)
    const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));
    if (d.mode === 'move') {
      x = w <= W ? clamp(x + dx, 0, W - w) : x + dx;
      y = h <= H ? clamp(y + dy, 0, H - h) : y + dy;
      // snap to the middle of the slide
      const snapped = Math.abs(x + w / 2 - W / 2) < 12;
      if (snapped) x = (W - w) / 2;
      setGuide(snapped);
    } else {
      let [l, t, r, b] = [x, y, x + w, y + h];
      if (d.mode.includes('w')) l = clamp(l + dx, 0, r - MIN);
      if (d.mode.includes('e')) r = clamp(r + dx, l + MIN, W);
      if (d.mode.includes('n')) t = clamp(t + dy, 0, b - MIN);
      if (d.mode.includes('s')) b = clamp(b + dy, t + MIN, H);
      [x, y, w, h] = [l, t, r - l, b - t];
    }
    onBounds(d.id, [Math.round(x), Math.round(y), Math.round(w), Math.round(h)], d.key);
  };

  const end = () => {
    drag.current = null;
    setGuide(false);
  };

  return (
    <div ref={ref} className="se-canvas-area" onPointerDown={() => onSelect(null)}>
      {k > 0 && (
        <div className="se-canvas" style={{ left: ox, top: oy, width: W * k, height: H * k }}>
          {/* the slide is clipped at its edges; the boxes' handles are not, so a box
              that sticks out can still be grabbed */}
          <div className="se-clip">
            <div style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, transform: `scale(${k})`, transformOrigin: 'top left' }}>
              {media && <MediaFill m={media} size={size} />}
              <SlideCanvas slide={layout} style={style} />
            </div>
          </div>
          {guide && <div className="se-guide" style={{ left: (W * k) / 2 }} />}
          {slide.boxes.map((b) => {
            const [x, y, w, h] = b.bounds;
            const sel = b.id === selected;
            return (
              <div
                key={b.id}
                className={`se-box ${sel ? 'selected' : ''}`}
                style={{ left: x * k, top: y * k, width: w * k, height: h * k }}
                onPointerDown={(e) => begin(e, b.id!, 'move')}
                onPointerMove={move}
                onPointerUp={end}
                onPointerCancel={end}
                onDoubleClick={onEditText}
              >
                {sel &&
                  (['nw', 'ne', 'sw', 'se'] as Corner[]).map((c) => (
                    <div
                      key={c}
                      className={`se-handle ${c}`}
                      onPointerDown={(e) => begin(e, b.id!, c)}
                      onPointerMove={move}
                      onPointerUp={end}
                      onPointerCancel={end}
                    />
                  ))}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
