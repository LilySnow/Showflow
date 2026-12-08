import type { LyricsConfig, LiveState } from './types';

// Same defaults as propresenter-lyrics (slide_layout.DEFAULT_CONFIG).
export const DEFAULT_LYRICS_CONFIG: LyricsConfig = {
  slide: { width: 1920, height: 1080 },
  text_color: [255, 255, 255],
  stroke: { width: 6, color: [0, 0, 0] },
  translation_gap: 70,
  margins: { left: 96, right: 96, top: 54, bottom: 54 },
  vertical_align: 'middle',
  fonts: { chinese: 'PingFang SC', latin: 'Helvetica Neue' },
  chinese: {
    pinyin: { size: 65 },
    primary: { size: 120 },
    translation: { size: 80 },
  },
  latin: {
    primary: { size: 110 },
    translation: { size: 95 },
  },
  title: {
    size: 70,
    align: 'right',
    left_margin: 50,
    right_margin: 110,
    bottom_margin: 20,
  },
  markers: { page_break: '//', line_break: '//', translation_sep: '|｜∣│' },
  show_pinyin: true,
  show_title: true,
};

export const EMPTY_LIVE: LiveState = {
  slide: null,
  slideKey: null,
  next: null,
  songTitle: null,
  sectionName: null,
  style: {
    slideSize: [1920, 1080],
    textColor: [255, 255, 255],
    stroke: { width: 6, color: [0, 0, 0] },
  },
  background: null,
  textVisible: true,
  backgroundVisible: true,
  black: false,
  timer: { durationSec: 300, running: false, endsAt: null, remainingSec: 300 },
  message: '',
  transitionMs: 300,
};

/** Deep-merge plain objects; arrays and other values from `over` replace. */
export function deepMerge<T>(base: T, over: unknown): T {
  if (!isPlain(base) || !isPlain(over)) return (over === undefined ? base : over) as T;
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [k, v] of Object.entries(over as Record<string, unknown>)) {
    if (v === undefined) continue;
    out[k] = isPlain(out[k]) && isPlain(v) ? deepMerge(out[k], v) : v;
  }
  return out as T;
}

function isPlain(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
