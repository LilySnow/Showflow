// Draws one slide at its full size (e.g. 1920x1080) and scales it to fit the
// box it sits in. Same drawing rules as propresenter-lyrics' slides.js, so
// slides look the same in both tools. All lyrics are inserted as text.
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { RGB, RichBox, RichRun, Row, SlideLayout, SlideStyle } from '../../shared/types';
import { FONT_CATALOG } from '../lib/layout';

const WEIGHTS: [string, number][] = [
  ['ultralight', 200], ['thin', 200], ['light', 300], ['semibold', 600], ['demibold', 600],
  ['medium', 500], ['black', 900], ['heavy', 800], ['bold', 700], ['w6', 600], ['w3', 400],
];
const SERIF = ['songti', 'georgia', 'times', 'optima'];

export const rgb = (c: RGB | undefined, fallback = 'rgb(255,255,255)') =>
  c && c.length >= 3
    ? `rgb(${c.slice(0, 3).map((v) => Math.max(0, Math.min(255, Math.round(Number(v) || 0)))).join(',')})`
    : fallback;

/** A 0-1 colour (section labels) as CSS. */
export const rgb01 = (c: RGB) => rgb(c.map((v) => v * 255) as RGB);

export function fontStyle(psName: string, family: string, cjk: boolean): CSSProperties {
  const style = String(psName || '').toLowerCase().split('-').pop() ?? '';
  const weight = WEIGHTS.find(([w]) => style.includes(w))?.[1] ?? 400;
  const fam = String(family || '').replace(/[^\w .-]/g, '');
  const fallback = cjk
    ? "'PingFang SC','Hiragino Sans GB','Microsoft YaHei','Noto Sans CJK SC'"
    : "'Helvetica Neue',Helvetica,Arial";
  const generic = SERIF.some((s) => fam.toLowerCase().includes(s)) ? 'serif' : 'sans-serif';
  return { fontFamily: `'${fam}',${fallback},${generic}`, fontWeight: weight };
}

function textStyle(size: number, style: SlideStyle): CSSProperties {
  const css: CSSProperties = { fontSize: `${size}px`, color: rgb(style.textColor) };
  const w = Math.abs(Number(style.stroke?.width) || 0);
  if (w) {
    css.WebkitTextStroke = `${((size * w) / 100).toFixed(2)}px ${rgb(style.stroke.color, 'rgb(0,0,0)')}`;
    css.paintOrder = 'stroke fill';
  }
  return css;
}

const CJK_RE = /[぀-ヿ㐀-䶿一-鿿豈-﫿가-힣]/;

function RowEl({ row, style }: { row: Pick<Row, 'text' | 'font' | 'family' | 'cjk' | 'size'>; style: SlideStyle }) {
  return (
    <div className="ln-row" style={{ ...fontStyle(row.font, row.family, row.cjk), ...textStyle(row.size, style) }}>
      {row.text}
    </div>
  );
}

const JUSTIFY = { top: 'flex-start', middle: 'center', bottom: 'flex-end' } as const;

/** Font family for a PostScript name: PingFangSC-Medium -> PingFang SC. */
export function familyOf(psName: string): string {
  const want = psName.toLowerCase();
  for (const kind of ['chinese', 'latin'] as const) {
    for (const [ps, family] of Object.values(FONT_CATALOG[kind])) if (ps.toLowerCase() === want) return family;
  }
  // unknown font: drop the style part and split CamelCase (HelveticaNeue -> Helvetica Neue)
  return psName.split('-')[0].replace(/([a-z])([A-Z])/g, '$1 $2');
}

function runStyle(r: RichRun): CSSProperties {
  const cjk = CJK_RE.test(r.text);
  const base = fontStyle(r.font, familyOf(r.font), cjk);
  const css: CSSProperties = {
    ...base,
    // the PostScript name first: on a Mac it picks the exact font
    fontFamily: `'${r.font.replace(/[^\w .-]/g, '')}',${base.fontFamily}`,
    fontSize: `${r.size}px`,
    color: rgb(r.color),
  };
  if (r.bold) css.fontWeight = 700;
  if (r.italic) css.fontStyle = 'italic';
  if (r.stroke.width) {
    css.WebkitTextStroke = `${((r.size * r.stroke.width) / 100).toFixed(2)}px ${rgb(r.stroke.color, 'rgb(0,0,0)')}`;
    css.paintOrder = 'stroke fill';
  }
  return css;
}

/** A text box from a .pro file, at its own position with its own fonts. */
function RichBoxEl({ box }: { box: RichBox }) {
  const [x, y, w, h] = box.bounds;
  return (
    <div className="ln-box" style={{ left: x, top: y, width: w, height: h, justifyContent: JUSTIFY[box.valign] ?? 'center' }}>
      {box.paragraphs.map((p, i) => (
        <div key={i} className="ln-row" style={{ textAlign: p.align }}>
          {p.runs.length ? (
            p.runs.map((r, k) => (
              <span key={k} style={runStyle(r)}>
                {r.text}
              </span>
            ))
          ) : (
            <span>{'\u00a0'}</span>
          )}
        </div>
      ))}
    </div>
  );
}

/** The slide at full size, not scaled. */
export function SlideCanvas({ slide, style }: { slide: SlideLayout | null; style: SlideStyle }) {
  const [W, H] = style.slideSize;
  return (
    <div className="ln-slide" style={{ width: W, height: H, background: slide?.backgroundColor ? rgb(slide.backgroundColor) : undefined }}>
      {slide?.box && (
        <div
          className="ln-box"
          style={{
            left: slide.box[0], top: slide.box[1], width: slide.box[2], height: slide.box[3],
            justifyContent: JUSTIFY[slide.valign] ?? 'center', textAlign: 'center',
          }}
        >
          {slide.rows.map((r, i) => (
            <RowEl key={i} row={r} style={style} />
          ))}
        </div>
      )}
      {slide?.boxes?.map((b, i) => (
        <RichBoxEl key={`b${i}`} box={b} />
      ))}
      {slide?.title && (
        <div
          className="ln-box"
          style={{
            left: slide.title.box[0], top: slide.title.box[1],
            width: slide.title.box[2], height: slide.title.box[3],
            justifyContent: 'flex-end', textAlign: slide.title.align,
          }}
        >
          <RowEl row={{ ...slide.title, cjk: CJK_RE.test(slide.title.text) }} style={style} />
        </div>
      )}
    </div>
  );
}

/** Watches an element's size. */
export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

/**
 * A slide scaled to fit its parent, centred and letterboxed.
 * Children (backgrounds) are drawn behind the text, at full slide size.
 */
export function ScaledSlide({
  slide, style, children, className = '',
}: {
  slide: SlideLayout | null;
  style: SlideStyle;
  children?: React.ReactNode;
  className?: string;
}) {
  const [ref, size] = useSize<HTMLDivElement>();
  const [W, H] = style.slideSize;
  const k = size.w && size.h ? Math.min(size.w / W, size.h / H) : 0;
  return (
    <div ref={ref} className={`ln-stage ${className}`}>
      <div
        className="ln-scaled"
        style={{
          width: W, height: H,
          transform: `translate(${(size.w - W * k) / 2}px, ${(size.h - H * k) / 2}px) scale(${k})`,
        }}
      >
        {children}
        <SlideCanvas slide={slide} style={style} />
      </div>
    </div>
  );
}

/** True when the lyric rows don't fit in their box at full size (shown as a warning). */
export function rowsOverflow(slide: SlideLayout): boolean {
  if (!slide.box || slide.boxes) return false;
  // rough estimate: line-height "normal" is about 1.2x the font size
  const h = slide.rows.reduce((sum, r) => sum + r.size * 1.2, 0);
  return h > slide.box[3] + 1;
}
