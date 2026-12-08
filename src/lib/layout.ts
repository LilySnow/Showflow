// What goes on each slide. A TypeScript port of propresenter-lyrics'
// slide_layout.py, so a lyrics file gives the same slides in both tools.
//
// Lyrics format (short version; see the README for all of it):
//   [Title]                 song title, shown small in a corner
//   [Verse 1] / [Chorus]    sections; typos such as [Chrous] are fixed
//   [Bridge | #8800cc]      a section with its own colour
//   [Order] V1 C V2 C       play order, repeats included
//   中文 | Nederlands        lyric | translation
//   a // b                  line break inside a line
//   //                      on its own line: page break
//   (default: one lyric line per slide)
import { pinyin, customPinyin } from 'pinyin-pro';
import type {
  Box, LyricsConfig, RGB, Row, RowRole, SectionLayout, SlideLayout, SongLayout, Tier, TitleInfo,
} from '../../shared/types';
import { DEFAULT_LYRICS_CONFIG } from '../../shared/defaults';
import { correctTags, GROUP_TAGS, ORDER_TAGS, TITLE_TAGS } from './tags';

customPinyin({ 於: 'yú' }); // as pypinyin reads it in lyrics

// --------------------------------------------------------------------------- fonts
/** Fonts that come with every Mac: config name -> [PostScript name, family]. */
export const FONT_CATALOG: Record<'chinese' | 'latin', Record<string, [string, string]>> = {
  chinese: {
    'PingFang SC': ['PingFangSC-Regular', 'PingFang SC'],
    'PingFang SC Medium': ['PingFangSC-Medium', 'PingFang SC'],
    'PingFang SC Semibold': ['PingFangSC-Semibold', 'PingFang SC'],
    'PingFang TC': ['PingFangTC-Regular', 'PingFang TC'],
    'PingFang TC Medium': ['PingFangTC-Medium', 'PingFang TC'],
    'PingFang TC Semibold': ['PingFangTC-Semibold', 'PingFang TC'],
    'Heiti SC': ['STHeitiSC-Medium', 'Heiti SC'],
    'Heiti TC': ['STHeitiTC-Medium', 'Heiti TC'],
    'Songti SC': ['STSongti-SC-Regular', 'Songti SC'],
    'Songti SC Bold': ['STSongti-SC-Bold', 'Songti SC'],
    'Songti TC': ['STSongti-TC-Regular', 'Songti TC'],
    'Songti TC Bold': ['STSongti-TC-Bold', 'Songti TC'],
    'Hiragino Sans GB': ['HiraginoSansGB-W3', 'Hiragino Sans GB'],
    'Hiragino Sans GB W6': ['HiraginoSansGB-W6', 'Hiragino Sans GB'],
    'Microsoft YaHei': ['MicrosoftYaHei', 'Microsoft YaHei'],
  },
  latin: {
    'Helvetica Neue': ['HelveticaNeue', 'Helvetica Neue'],
    'Helvetica Neue Medium': ['HelveticaNeue-Medium', 'Helvetica Neue'],
    'Helvetica Neue Bold': ['HelveticaNeue-Bold', 'Helvetica Neue'],
    Helvetica: ['Helvetica', 'Helvetica'],
    'Helvetica Bold': ['Helvetica-Bold', 'Helvetica'],
    Arial: ['ArialMT', 'Arial'],
    'Arial Bold': ['Arial-BoldMT', 'Arial'],
    'Avenir Next': ['AvenirNext-Regular', 'Avenir Next'],
    'Avenir Next Demi Bold': ['AvenirNext-DemiBold', 'Avenir Next'],
    'Avenir Next Bold': ['AvenirNext-Bold', 'Avenir Next'],
    Futura: ['Futura-Medium', 'Futura'],
    'Gill Sans': ['GillSans', 'Gill Sans'],
    Optima: ['Optima-Regular', 'Optima'],
    Georgia: ['Georgia', 'Georgia'],
    'Times New Roman': ['TimesNewRomanPSMT', 'Times New Roman'],
    Verdana: ['Verdana', 'Verdana'],
    'Trebuchet MS': ['TrebuchetMS', 'Trebuchet MS'],
    'Segoe UI': ['SegoeUI', 'Segoe UI'],
  },
};

/** [PostScript name, family] for a font given by its config name. */
export function fontNames(name: string, kind: 'chinese' | 'latin'): [string, string] {
  const want = String(name).trim().toLowerCase();
  const kinds = [kind, kind === 'chinese' ? 'latin' : 'chinese'] as const;
  for (const k of kinds) {
    for (const [key, val] of Object.entries(FONT_CATALOG[k])) {
      if (want === key.toLowerCase() || want === val[0].toLowerCase()) return val;
    }
  }
  return [String(name).trim(), String(name).trim()];
}

type ResolvedTier = Required<Tier>;
type ResolvedConfig = LyricsConfig & {
  chinese: { pinyin: ResolvedTier; primary: ResolvedTier; translation: ResolvedTier };
  latin: { primary: ResolvedTier; translation: ResolvedTier };
  title: LyricsConfig['title'] & ResolvedTier;
  cjkFont: [string, string];
};

/** Fill in "font" and "family" on every text tier from the fonts section. */
function resolveFonts(cfg: LyricsConfig): ResolvedConfig {
  const c = structuredClone(cfg) as ResolvedConfig;
  const fonts = cfg.fonts ?? DEFAULT_LYRICS_CONFIG.fonts;
  const fill = (tier: Tier, kind: 'chinese' | 'latin') => {
    if (!tier.font) {
      [tier.font, tier.family] = fontNames(fonts[kind] || DEFAULT_LYRICS_CONFIG.fonts[kind], kind);
    } else if (!tier.family) {
      tier.family = fontNames(tier.font, kind)[1];
    }
  };
  fill(c.chinese.pinyin, 'latin');
  fill(c.chinese.primary, 'chinese');
  fill(c.chinese.translation, 'latin');
  fill(c.latin.primary, 'latin');
  fill(c.latin.translation, 'chinese');
  fill(c.title, 'latin');
  c.cjkFont = fontNames(fonts.chinese || DEFAULT_LYRICS_CONFIG.fonts.chinese, 'chinese');
  return c;
}

// --------------------------------------------------------------------------- text helpers
/** True if the text has CJK, Japanese or Korean characters (not just full-width punctuation). */
export function hasCjk(s: string): boolean {
  for (const ch of s) {
    const o = ch.codePointAt(0)!;
    if (
      (o >= 0x4e00 && o <= 0x9fff) || (o >= 0x3400 && o <= 0x4dbf) ||
      (o >= 0xf900 && o <= 0xfaff) || (o >= 0x3040 && o <= 0x30ff) ||
      (o >= 0xac00 && o <= 0xd7a3) || (o >= 0x20000 && o <= 0x2fa1f)
    ) return true;
  }
  return false;
}

/** Full-width punctuation to ASCII, for Latin rows only. */
export function normalizeLatinPunct(s: string): string {
  let out = '';
  for (const ch of s) {
    const o = ch.codePointAt(0)!;
    if (o >= 0xff01 && o <= 0xff5e) out += String.fromCodePoint(o - 0xfee0);
    else if (ch === '　') out += ' ';
    else if (ch === '、') out += ',';
    else if (ch === '。') out += '.';
    else out += ch;
  }
  return out;
}

/** ALL-CAPS toneless pinyin: 使我们合一 -> SHI WO MEN HE YI. 祢/祂 read as 你/他. */
export function pinyinLine(text: string): string | null {
  const t = text.replace(/祢/g, '你').replace(/祂/g, '他');
  try {
    const syl = pinyin(t, { toneType: 'none', nonZh: 'removed', type: 'array' });
    return syl.join(' ').toUpperCase().replace(/\s+/g, ' ').trim() || null;
  } catch {
    return null;
  }
}

export function splitLinebreaks(s: string, marker = '//'): string[] {
  return s.split(marker).map((p) => p.trim()).filter(Boolean);
}

/** Split "lyric | translation" at the first separator character. */
export function splitPair(raw: string, seps = '|｜∣│'): [string, string | null] {
  const idxs = [...seps].map((s) => raw.indexOf(s)).filter((i) => i !== -1);
  if (!idxs.length) return [raw.trim(), null];
  const i = Math.min(...idxs);
  return [raw.slice(0, i).trim(), raw.slice(i + 1).trim()];
}

/** Pages of a section: one line each, or groups between standalone // lines. */
export function paginate(lines: string[], pageMarker = '//'): string[][] {
  const explicit = lines.some((l) => l.trim() === pageMarker);
  const pages: string[][] = [];
  if (explicit) {
    let cur: string[] = [];
    for (const l of lines) {
      if (l.trim() === pageMarker || l.trim() === '') {
        if (cur.length) { pages.push(cur); cur = []; }
      } else cur.push(l);
    }
    if (cur.length) pages.push(cur);
  } else {
    for (const l of lines) if (l.trim()) pages.push([l]);
  }
  return pages;
}

// --------------------------------------------------------------------------- colours
/** Standard group label colours, keyed by the first word of the name. */
const GROUP_COLORS: Record<string, RGB> = {
  intro: [0.7, 0.65, 0.14],
  verse: [0.0, 0.47, 0.8],
  chorus: [0.8, 0.0, 0.31],
  prechorus: [0.9, 0.35, 0.13],
  bridge: [0.46, 0.0, 0.8],
  tag: [0.13, 0.59, 0.95],
  outro: [0.4, 0.4, 0.4],
  ending: [0.4, 0.4, 0.4],
};

export function groupColor(name: string): RGB {
  const first = name.trim().split(/\s+/)[0] ?? '';
  return GROUP_COLORS[first.toLowerCase().replace(/[^a-z]/g, '')] ?? [0.4, 0.4, 0.4];
}

/** '#RRGGBB' or 'r,g,b' (0-1 or 0-255) -> 0-1 floats. */
export function parseColor(spec: string): RGB | null {
  const s = spec.trim();
  if (/^#[0-9a-f]{6}$/i.test(s)) {
    return [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255) as RGB;
  }
  const parts = s.split(',').map(Number);
  if (parts.length < 3 || parts.some((n) => !Number.isFinite(n))) return null;
  const scaled = parts.some((n) => n > 1) ? parts.map((n) => n / 255) : parts;
  return scaled.slice(0, 3) as RGB;
}

// --------------------------------------------------------------------------- sections
interface RawSection { name: string; color: RGB | null; lines: string[]; explicit: boolean }

const HEADER_RE = /^\s*[[【](.+?)[\]】]\s*$/;

function parseSections(text: string, defaultName = 'Lyrics') {
  let title: string | null = null;
  const sections: RawSection[] = [];
  const skipped: string[] = [];
  let cur: RawSection = { name: defaultName, color: null, lines: [], explicit: false };

  const flush = (sec: RawSection) => {
    if (!sec.lines.some((l) => l.trim())) return;
    const nm = sec.name.trim().toLowerCase();
    const first = nm.split(/\s+/)[0] ?? nm;
    if (TITLE_TAGS.has(nm)) {
      if (title === null) title = sec.lines.find((l) => l.trim())!.trim();
    } else if (!sec.explicit) sections.push(sec);
    else if (GROUP_TAGS.has(first) || GROUP_TAGS.has(nm)) sections.push(sec);
    else skipped.push(sec.name.trim());
  };

  for (const raw of text.split(/\r?\n/)) {
    const m = HEADER_RE.exec(raw);
    if (m) {
      flush(cur);
      const header = m[1];
      const bar = header.indexOf('|');
      const name = (bar >= 0 ? header.slice(0, bar) : header).trim();
      const color = bar >= 0 ? parseColor(header.slice(bar + 1)) : null;
      cur = { name, color, lines: [], explicit: true };
    } else cur.lines.push(raw);
  }
  flush(cur);
  return { title: title as string | null, sections, skipped };
}

const TITLE_DIRECTIVE = /^\s*(?:@title|title\s*[:：]|标题\s*[:：])\s*(.+?)\s*$/i;

function parseTitleDirective(text: string): [string | null, string] {
  let title: string | null = null;
  const kept: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const m = TITLE_DIRECTIVE.exec(raw);
    if (m && title === null) title = m[1].trim();
    else kept.push(raw);
  }
  return [title, kept.join('\n')];
}

// --------------------------------------------------------------------------- order
const ORDER_HEADER_RE = /^\s*[[【]\s*(.+?)\s*[\]】]\s*(.*)$/;

function orderTokens(s: string): string[] {
  const parts = /[,，、;；]/.test(s) ? s.split(/[,，、;；]/) : s.split(/\s+/);
  return parts.map((p) => p.trim()).filter(Boolean);
}

/** Take the [Order] section out of the text. tokens is null without one. */
export function parseOrder(text: string): [string[] | null, string] {
  let tokens: string[] | null = null;
  let inOrder = false;
  const kept: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const m = ORDER_HEADER_RE.exec(raw);
    if (m && ORDER_TAGS.has(m[1].trim().toLowerCase())) {
      tokens ??= [];
      inOrder = true;
      if (m[2].trim()) tokens.push(...orderTokens(m[2]));
      continue;
    }
    if (inOrder) {
      if (m || !raw.trim()) inOrder = false;
      else { tokens!.push(...orderTokens(raw)); continue; }
    }
    kept.push(raw);
  }
  return [tokens, kept.join('\n')];
}

/** Verse 1 -> V1, Chorus -> C, Pre-Chorus -> PC, Chorus 2 -> C2. */
export function sectionCode(name: string): string {
  const words = name.trim().split(/[\s\-_]+/).filter(Boolean);
  let num = '';
  if (words.length && /^\d+$/.test(words[words.length - 1])) num = words.pop()!;
  return words.map((w) => w[0]).join('').toUpperCase() + num;
}

function resolveOrder(tokens: string[], sections: SectionLayout[]): [number[], string[]] {
  const norm = (s: string) => s.replace(/[\s\-_]+/g, '').toLowerCase();
  const codes = sections.map((s) => sectionCode(s.name).toLowerCase());
  const names = sections.map((s) => norm(s.name));
  const out: number[] = [];
  const notes: string[] = [];
  for (const tok of tokens) {
    const t = norm(tok);
    const tries = [
      (i: number) => codes[i] === t,
      (i: number) => names[i] === t,
      (i: number) => codes[i] === t + '1', // "V" / "Verse" also find "Verse 1"
      (i: number) => names[i] === t + '1',
      (i: number) => t.endsWith('1') && codes[i] === t.slice(0, -1), // "C1" also finds "Chorus"
      (i: number) => t.endsWith('1') && names[i] === t.slice(0, -1),
    ];
    let idx = -1;
    for (const test of tries) {
      idx = sections.findIndex((_, i) => test(i));
      if (idx >= 0) break;
    }
    if (idx < 0) {
      notes.push(
        `order: no section matches "${tok}" (skipped). Sections: ` +
          sections.map((s) => `${sectionCode(s.name)} = ${s.name}`).join(', '),
      );
    } else out.push(idx);
  }
  return [out, notes];
}

// --------------------------------------------------------------------------- rows
function row(text: string, tier: ResolvedTier, role: RowRole, cjk?: boolean): Row {
  const isCjk = cjk ?? hasCjk(text);
  return {
    text: isCjk ? text : normalizeLatinPunct(text),
    font: tier.font, family: tier.family, size: tier.size, cjk: isCjk, role,
  };
}

function buildPageRows(lines: string[], cfg: ResolvedConfig): Row[] {
  const lb = cfg.markers.line_break;
  const seps = cfg.markers.translation_sep;
  const gap = cfg.translation_gap;
  const spacer = (): Row => ({
    text: ' ', font: cfg.latin.primary.font, family: cfg.latin.primary.family,
    size: gap, cjk: false, role: 'spacer',
  });
  const rows: Row[] = [];
  for (const raw of lines) {
    const [primary, trans] = splitPair(raw, seps);
    if (!primary) continue;
    const t = hasCjk(primary) ? cfg.chinese : null;
    if (t) {
      for (const sub of splitLinebreaks(primary, lb)) {
        const py = cfg.show_pinyin ? pinyinLine(sub) : null;
        if (py) rows.push(row(py, t.pinyin, 'pinyin', false));
        rows.push(row(sub, t.primary, 'primary', true));
      }
      if (trans) {
        if (gap) rows.push(spacer());
        for (const sub of splitLinebreaks(trans, lb)) rows.push(row(sub, t.translation, 'translation'));
      }
    } else {
      const l = cfg.latin;
      for (const sub of splitLinebreaks(primary, lb)) rows.push(row(sub, l.primary, 'primary', false));
      if (trans) {
        if (gap) rows.push(spacer());
        for (const sub of splitLinebreaks(trans, lb)) rows.push(row(sub, l.translation, 'translation'));
      }
    }
  }
  return rows;
}

function lyricBox(cfg: LyricsConfig): Box {
  const { width, height } = cfg.slide;
  const m = cfg.margins;
  return [m.left, m.top, width - m.left - m.right, height - m.top - m.bottom];
}

// --------------------------------------------------------------------------- whole song
export function layoutSong(source: string, config: LyricsConfig = DEFAULT_LYRICS_CONFIG): SongLayout {
  const notes: string[] = [];
  const [orderToks, afterOrder] = parseOrder(source);
  const corrected = correctTags(afterOrder);
  notes.push(...corrected.warnings);
  const [directiveTitle, text] = parseTitleDirective(corrected.text);
  const parsed = parseSections(text);
  for (const nm of parsed.skipped) notes.push(`skipping section [${nm}] (not a standard group tag)`);
  const title = parsed.title ?? directiveTitle;

  const cfg = resolveFonts(config);
  const [W, H] = [cfg.slide.width, cfg.slide.height];
  const valign = (['top', 'middle', 'bottom'] as const).includes(cfg.vertical_align)
    ? cfg.vertical_align
    : 'middle';
  const box = lyricBox(cfg);

  let titleInfo: TitleInfo | null = null;
  if (title && cfg.show_title) {
    const t = cfg.title;
    const [font, family] = hasCjk(title) ? cfg.cjkFont : [t.font, t.family];
    const h = t.size * 2.2;
    titleInfo = {
      text: title, font, family, size: t.size, align: t.align,
      box: [t.left_margin, H - h - t.bottom_margin, W - t.left_margin - t.right_margin, h],
    };
  }

  const sections: SectionLayout[] = parsed.sections.map((sec) => ({
    name: sec.name,
    color: sec.color ?? groupColor(sec.name),
    slides: paginate(sec.lines, cfg.markers.page_break).map((page): SlideLayout => {
      const rows = buildPageRows(page, cfg);
      return { rows, box: rows.length ? box : null, valign, title: titleInfo };
    }),
  }));

  let order: number[] | null = null;
  if (orderToks) {
    const [o, orderNotes] = resolveOrder(orderToks, sections);
    notes.push(...orderNotes);
    order = o.length ? o : null;
  }

  return {
    title, notes, sections, order,
    slideSize: [W, H], textColor: cfg.text_color, stroke: cfg.stroke,
  };
}

/** One slide in play order. */
export interface PlaySlide {
  key: string; // unique within the song, also for repeats
  sectionIndex: number;
  slideIndex: number;
  sectionName: string;
  color: RGB;
  slide: SlideLayout;
  /** true for the first slide of each section run (to draw a group label) */
  groupStart: boolean;
}

/** The slides in the order they are shown: [Order] if there is one, else as written. */
export function playSlides(song: SongLayout): PlaySlide[] {
  const seq = song.order ?? song.sections.map((_, i) => i);
  const out: PlaySlide[] = [];
  seq.forEach((si, run) => {
    const sec = song.sections[si];
    sec.slides.forEach((slide, k) => {
      out.push({
        key: `${run}:${si}:${k}`, sectionIndex: si, slideIndex: k,
        sectionName: sec.name, color: sec.color, slide, groupStart: k === 0,
      });
    });
  });
  return out;
}

// --------------------------------------------------------------------------- text slides for modules
export interface TextLine {
  text: string;
  /** 'large' uses the lyric size, 'normal' the translation size. Default 'normal'. */
  size?: 'large' | 'normal';
}

/**
 * A slide of plain text in the lyrics look (fonts, colour, outline, margins),
 * for modules that show text other than songs. Chinese lines get the Chinese
 * font automatically. No pinyin and no title in the corner.
 */
export function textSlide(lines: TextLine[], config: LyricsConfig = DEFAULT_LYRICS_CONFIG): SlideLayout {
  const cfg = resolveFonts(config);
  const rows: Row[] = [];
  for (const line of lines) {
    for (const part of line.text.split('\n')) {
      if (!part.trim()) continue;
      const cjk = hasCjk(part);
      const tier = cjk
        ? line.size === 'large' ? cfg.chinese.primary : cfg.chinese.translation
        : line.size === 'large' ? cfg.latin.primary : cfg.latin.translation;
      // the translation tier of Chinese is a Latin font: use the Chinese font for Chinese text
      const [font, family] = cjk && line.size !== 'large' ? cfg.cjkFont : [tier.font, tier.family];
      rows.push({ text: cjk ? part : normalizeLatinPunct(part), font, family, size: tier.size, cjk, role: 'primary' });
    }
  }
  const valign = (['top', 'middle', 'bottom'] as const).includes(cfg.vertical_align) ? cfg.vertical_align : 'middle';
  return { rows, box: rows.length ? lyricBox(cfg) : null, valign, title: null };
}
