// A small reader for the RTF that ProPresenter keeps in .pro files (Apple's
// "Cocoa RTF"). It keeps what matters for showing slides: the text, and per
// piece of text its font, size, colour, bold/italic and outline, plus the
// alignment of each paragraph. Everything else is skipped.
import type { RGB, RichParagraph, RichRun } from './types';

interface CharState {
  font: number;
  halfPoints: number;
  color: number;
  bold: boolean;
  italic: boolean;
  strokeWidth: number; // RTF units: 20 = 1 % of the font size
  strokeColor: number;
  uc: number; // characters to skip after \uN
  skip: boolean; // inside a part we don't show (\*, stylesheet, info, …)
  dest: 'text' | 'fonttbl' | 'colortbl' | 'skip';
}

export interface RtfDefaults {
  font: string;
  size: number;
  color: RGB;
  stroke: { width: number; color: RGB };
  align: RichParagraph['align'];
}

const SKIP_DESTINATIONS = new Set([
  'stylesheet', 'info', 'pict', 'header', 'footer', 'headerl', 'headerr', 'footerl', 'footerr',
  'footnote', 'listtable', 'listoverridetable', 'revtbl', 'rsidtbl', 'generator', 'xmlnstbl',
  'themedata', 'colorschememapping', 'latentstyles', 'datastore', 'filetbl', 'expandedcolortbl',
]);

const CP1252_EXTRA: Record<number, number> = {
  0x80: 0x20ac, 0x82: 0x201a, 0x83: 0x0192, 0x84: 0x201e, 0x85: 0x2026, 0x86: 0x2020, 0x87: 0x2021,
  0x88: 0x02c6, 0x89: 0x2030, 0x8a: 0x0160, 0x8b: 0x2039, 0x8c: 0x0152, 0x8e: 0x017d, 0x91: 0x2018,
  0x92: 0x2019, 0x93: 0x201c, 0x94: 0x201d, 0x95: 0x2022, 0x96: 0x2013, 0x97: 0x2014, 0x98: 0x02dc,
  0x99: 0x2122, 0x9a: 0x0161, 0x9b: 0x203a, 0x9c: 0x0153, 0x9e: 0x017e, 0x9f: 0x0178,
};
const cp1252 = (b: number) => String.fromCharCode(CP1252_EXTRA[b] ?? b);

/** Read RTF into paragraphs of styled runs. `defaults` fills in what the RTF leaves out. */
export function parseRtf(rtf: string, defaults: RtfDefaults): RichParagraph[] {
  const fonts = new Map<number, string>();
  const colors: (RGB | null)[] = [];
  let colorEntry: { r: number; g: number; b: number; set: boolean } = { r: 0, g: 0, b: 0, set: false };
  let fontEntry = { index: 0, name: '' };

  const paragraphs: RichParagraph[] = [];
  let align: RichParagraph['align'] = defaults.align;
  let current: RichParagraph = { align, runs: [] };

  let st: CharState = {
    font: -1, halfPoints: 0, color: -1, bold: false, italic: false,
    strokeWidth: NaN, strokeColor: -1, uc: 1, skip: false, dest: 'text',
  };
  const stack: CharState[] = [];
  let skipChars = 0; // after \uN
  let groupStart = false; // just after "{": a \* or destination word may follow

  const color = (i: number, fallback: RGB): RGB => (i >= 0 && colors[i]) || fallback;

  const addText = (text: string) => {
    if (!text) return;
    if (st.dest === 'fonttbl') {
      fontEntry.name += text;
      return;
    }
    if (st.dest !== 'text' || st.skip) return;
    const run: RichRun = {
      text,
      font: st.font >= 0 ? fonts.get(st.font) ?? defaults.font : defaults.font,
      size: st.halfPoints ? st.halfPoints / 2 : defaults.size,
      color: color(st.color, defaults.color),
      bold: st.bold,
      italic: st.italic,
      stroke: Number.isNaN(st.strokeWidth)
        ? defaults.stroke
        : { width: Math.abs(st.strokeWidth) / 20, color: color(st.strokeColor, defaults.stroke.color) },
    };
    const last = current.runs[current.runs.length - 1];
    if (last && sameStyle(last, run)) last.text += text;
    else current.runs.push(run);
  };

  const endParagraph = () => {
    current.align = align;
    paragraphs.push(current);
    current = { align, runs: [] };
  };

  const control = (word: string, param: number | null) => {
    // destinations and table entries
    if (groupStart && SKIP_DESTINATIONS.has(word)) st.dest = 'skip';
    groupStart = false;
    switch (word) {
      case 'fonttbl': st.dest = 'fonttbl'; return;
      case 'colortbl': st.dest = 'colortbl'; return;
      case 'f':
        if (st.dest === 'fonttbl') fontEntry = { index: param ?? 0, name: '' };
        else st.font = param ?? 0;
        return;
      case 'red': colorEntry.r = param ?? 0; colorEntry.set = true; return;
      case 'green': colorEntry.g = param ?? 0; colorEntry.set = true; return;
      case 'blue': colorEntry.b = param ?? 0; colorEntry.set = true; return;
      case 'fs': st.halfPoints = param ?? 24; return;
      case 'cf': st.color = param ?? 0; return;
      case 'b': st.bold = param !== 0; return;
      case 'i': st.italic = param !== 0; return;
      case 'strokewidth': st.strokeWidth = param ?? 0; return;
      case 'strokec': st.strokeColor = param ?? 0; return;
      case 'plain':
        st = { ...st, font: -1, halfPoints: 0, color: -1, bold: false, italic: false, strokeWidth: NaN, strokeColor: -1 };
        return;
      case 'pard': align = defaults.align; return;
      case 'qc': align = 'center'; return;
      case 'ql': align = 'left'; return;
      case 'qr': align = 'right'; return;
      case 'qj': align = 'justify'; return;
      case 'par':
      case 'line':
        if (st.dest === 'text' && !st.skip) endParagraph();
        return;
      case 'tab': addText('\t'); return;
      case 'uc': st.uc = param ?? 1; return;
      case 'u': {
        let code = param ?? 0;
        if (code < 0) code += 65536;
        addText(String.fromCharCode(code));
        skipChars = st.uc;
        return;
      }
      case 'emdash': addText('—'); return;
      case 'endash': addText('–'); return;
      case 'lquote': addText('‘'); return;
      case 'rquote': addText('’'); return;
      case 'ldblquote': addText('“'); return;
      case 'rdblquote': addText('”'); return;
      case 'bullet': addText('•'); return;
      default:
        return; // everything else doesn't change what is shown
    }
  };

  let i = 0;
  let text = '';
  const flush = () => {
    addText(text);
    text = '';
  };
  const n = rtf.length;
  while (i < n) {
    const ch = rtf[i];
    if (ch === '{') {
      flush();
      stack.push({ ...st });
      groupStart = true;
      i++;
      continue;
    }
    if (ch === '}') {
      flush();
      if (st.dest === 'fonttbl' && fontEntry.name) {
        fonts.set(fontEntry.index, fontEntry.name.replace(/;\s*$/, '').trim());
        fontEntry = { index: 0, name: '' };
      }
      st = stack.pop() ?? st;
      groupStart = false;
      i++;
      continue;
    }
    if (ch === '\\') {
      const next = rtf[i + 1];
      if (next === undefined) break;
      if (/[a-zA-Z]/.test(next)) {
        flush();
        let j = i + 1;
        while (j < n && /[a-zA-Z]/.test(rtf[j])) j++;
        const word = rtf.slice(i + 1, j);
        let param: number | null = null;
        const m = /^-?\d+/.exec(rtf.slice(j, j + 12));
        if (m) {
          param = Number(m[0]);
          j += m[0].length;
        }
        if (rtf[j] === ' ') j++; // the space ending a control word is not text
        i = j;
        control(word, param);
        continue;
      }
      // control symbols
      if (next === '*') {
        flush();
        st.dest = 'skip';
        i += 2;
        continue;
      }
      if (next === "'") {
        const byte = parseInt(rtf.slice(i + 2, i + 4), 16);
        i += 4;
        if (skipChars > 0) {
          skipChars--;
          continue;
        }
        if (st.dest === 'colortbl') continue;
        text += cp1252(byte);
        continue;
      }
      if (next === '\n' || next === '\r') {
        // Cocoa RTF writes a line break as a backslash at the end of the line
        flush();
        if (st.dest === 'text' && !st.skip) endParagraph();
        i += 2;
        continue;
      }
      if (next === '~') { text += ' '; i += 2; continue; }
      if (next === '-' || next === '_') { i += 2; continue; }
      // \\ \{ \} and other escaped characters
      groupStart = false;
      if (skipChars > 0) skipChars--;
      else text += next;
      i += 2;
      continue;
    }
    if (ch === '\r' || ch === '\n') {
      i++; // plain newlines in RTF source mean nothing
      continue;
    }
    groupStart = false;
    if (st.dest === 'colortbl') {
      if (ch === ';') {
        colors.push(colorEntry.set ? [colorEntry.r, colorEntry.g, colorEntry.b] : null);
        colorEntry = { r: 0, g: 0, b: 0, set: false };
      }
      i++;
      continue;
    }
    if (st.dest === 'fonttbl' && ch === ';') {
      flush();
      fonts.set(fontEntry.index, fontEntry.name.trim());
      fontEntry = { index: fontEntry.index, name: '' };
      i++;
      continue;
    }
    if (skipChars > 0) {
      skipChars--;
      i++;
      continue;
    }
    text += ch;
    i++;
  }
  flush();
  if (current.runs.length) endParagraph();
  // a trailing empty paragraph is only the end of the text
  while (paragraphs.length && !paragraphs[paragraphs.length - 1].runs.some((r) => r.text.trim())) {
    const last = paragraphs[paragraphs.length - 1];
    if (paragraphs.length > 1 && last.runs.length === 0) paragraphs.pop();
    else break;
  }
  return paragraphs;
}

function sameStyle(a: RichRun, b: RichRun): boolean {
  return (
    a.font === b.font && a.size === b.size && a.bold === b.bold && a.italic === b.italic &&
    a.color.join() === b.color.join() && a.stroke.width === b.stroke.width && a.stroke.color.join() === b.stroke.color.join()
  );
}

/** The plain text of some paragraphs, one line per paragraph. */
export function paragraphsText(paragraphs: RichParagraph[]): string {
  return paragraphs.map((p) => p.runs.map((r) => r.text).join('')).join('\n');
}
