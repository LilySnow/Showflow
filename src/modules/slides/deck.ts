// Helpers for Showflow presentations: making new ones, turning their slides
// into what the screens draw, and copying a song into an editable presentation.
import type {
  Deck, DeckSlide, LyricsConfig, MediaItem, RichBox, RichParagraph, RichRun, SlideLayout,
} from '../../../shared/types';
import { fontNames } from '../../lib/layout';
import { uid } from '../../api';

/** A run (piece of text) in the look of .txt songs, for new text boxes. */
export function defaultRun(cfg: LyricsConfig, text = ''): RichRun {
  return {
    text,
    font: fontNames(cfg.fonts.latin, 'latin')[0],
    size: 100,
    color: [...cfg.text_color] as RichRun['color'],
    bold: false,
    italic: false,
    stroke: { width: Math.abs(cfg.stroke.width), color: [...cfg.stroke.color] as RichRun['color'] },
  };
}

export function newTextBox(cfg: LyricsConfig, size: [number, number], text = 'New text'): RichBox {
  const [W, H] = size;
  const w = Math.round(W * 0.84);
  const h = Math.round(H * 0.3);
  return {
    id: uid(),
    bounds: [Math.round((W - w) / 2), Math.round((H - h) / 2), w, h],
    valign: 'middle',
    paragraphs: [{ align: 'center', runs: [defaultRun(cfg, text)] }],
  };
}

export function newSlide(cfg: LyricsConfig, size: [number, number], text?: string): DeckSlide {
  return { id: uid(), background: null, boxes: text === undefined ? [] : [newTextBox(cfg, size, text)] };
}

export function newDeck(cfg: LyricsConfig, title = 'New presentation'): Deck {
  const size: [number, number] = [cfg.slide.width, cfg.slide.height];
  return { version: 1, id: uid(), title, size, slides: [newSlide(cfg, size, title)] };
}

/** What the screens draw for a slide (the text layer; a picture or video background is separate). */
export function slideLayout(slide: DeckSlide): SlideLayout {
  return {
    rows: [],
    box: null,
    valign: 'middle',
    title: null,
    boxes: slide.boxes,
    backgroundColor: slide.background?.kind === 'color' ? slide.background.color : undefined,
  };
}

export function mediaOf(slide: DeckSlide, media: MediaItem[]): MediaItem | null {
  if (slide.background?.kind !== 'media') return null;
  const file = slide.background.file;
  return media.find((m) => m.file === file) ?? null;
}

/**
 * Text boxes for any slide: .pro and presentation slides already have them;
 * a .txt song slide (rows in one box, plus the title) is turned into boxes.
 */
export function boxesOf(layout: SlideLayout): RichBox[] {
  if (layout.boxes) return layout.boxes.map((b) => ({ ...structuredClone(b), id: uid() }));
  const boxes: RichBox[] = [];
  const style = (font: string, size: number): Omit<RichRun, 'text'> => ({
    font, size, color: [255, 255, 255], bold: false, italic: false, stroke: { width: 0, color: [0, 0, 0] },
  });
  if (layout.box && layout.rows.length) {
    boxes.push({
      id: uid(),
      bounds: layout.box,
      valign: layout.valign,
      paragraphs: layout.rows.map((r): RichParagraph => ({ align: 'center', runs: [{ ...style(r.font, r.size), text: r.text }] })),
    });
  }
  if (layout.title) {
    const t = layout.title;
    boxes.push({
      id: uid(),
      bounds: t.box,
      valign: 'bottom',
      role: 'title',
      paragraphs: [{ align: t.align, runs: [{ ...style(t.font, t.size), text: t.text }] }],
    });
  }
  return boxes;
}

/** Colour and outline of the .txt look, put on copied rows (which don't carry their own). */
export function applyTxtLook(boxes: RichBox[], cfg: LyricsConfig): RichBox[] {
  return boxes.map((b) => ({
    ...b,
    paragraphs: b.paragraphs.map((p) => ({
      ...p,
      runs: p.runs.map((r) => ({
        ...r,
        color: [...cfg.text_color] as RichRun['color'],
        stroke: { width: Math.abs(cfg.stroke.width), color: [...cfg.stroke.color] as RichRun['color'] },
      })),
    })),
  }));
}

/** Text of a box, one line per paragraph (what the editor's text field shows). */
export const boxText = (b: RichBox) => b.paragraphs.map((p) => p.runs.map((r) => r.text).join('')).join('\n');

/** A copy of a slide with new ids. */
export function cloneSlide(s: DeckSlide): DeckSlide {
  const c = structuredClone(s);
  return { ...c, id: uid(), boxes: c.boxes.map((b) => ({ ...b, id: uid() })) };
}
