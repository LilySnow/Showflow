// Section-tag handling, ported from propresenter-lyrics (_tags.py) so both
// tools read lyrics files exactly the same way.

/** Canonical spellings used for typo and case correction. */
const CANON_TAGS = [
  'Title', 'Pre-Chorus', 'Verse', 'Chorus', 'Post-Chorus', 'Bridge', 'Intro', 'Outro',
  'Ending', 'Tag', 'Instrumental', 'Interlude', 'Vamp', 'Refrain', 'Coda',
];
const CANON_LOWER = new Map(CANON_TAGS.map((t) => [t.toLowerCase(), t]));

/** Tags whose text is the song title. */
export const TITLE_TAGS = new Set(['title', '标题', '標題', '歌名']);

/** Tags holding the play order, e.g. [Order] V1 C V2 C. */
export const ORDER_TAGS = new Set(['order', '顺序', '順序', 'arrangement']);

/** Standard group tags (matched on the first word) that become slides. */
export const GROUP_TAGS = new Set([
  'intro', 'verse', 'pre-chorus', 'prechorus', 'chorus', 'post-chorus', 'postchorus',
  'bridge', 'tag', 'instrumental', 'ending', 'outro', 'interlude', 'vamp', 'breakdown',
  'turnaround', 're-intro', 'reintro', 'misc', 'blank', 'refrain', 'coda',
]);

const CN_TAGS = new Set(['标题', '標題', '歌名']);
const HEADER_RE = /^(\s*)[[【](.+?)[\]】](\s*)$/;
const NUM_RE = /^(.*?)\s*?(\d+)?\s*$/;

/** Similarity of two strings, as Python's difflib.SequenceMatcher.ratio(). */
export function similarity(a: string, b: string): number {
  const total = a.length + b.length;
  if (!total) return 1;
  const matches = (alo: number, ahi: number, blo: number, bhi: number): number => {
    let bi = alo, bj = blo, size = 0;
    for (let i = alo; i < ahi; i++) {
      for (let j = blo; j < bhi; j++) {
        let k = 0;
        while (i + k < ahi && j + k < bhi && a[i + k] === b[j + k]) k++;
        if (k > size) { bi = i; bj = j; size = k; }
      }
    }
    if (!size) return 0;
    return size + matches(alo, bi, blo, bj) + matches(bi + size, ahi, bj + size, bhi);
  };
  return (2 * matches(0, a.length, 0, b.length)) / total;
}

/** Best match from `options` at or above `cutoff`, like difflib.get_close_matches(n=1). */
function closeMatch(word: string, options: string[], cutoff: number): string | null {
  let best: string | null = null;
  let bestScore = cutoff;
  for (const o of options) {
    const s = similarity(word, o);
    if (s > bestScore || (s === bestScore && best === null)) { best = o; bestScore = s; }
  }
  return best;
}

/**
 * Fix typos and casing in standard [Section] tags, keeping any trailing number:
 * [chorus 1] -> [Chorus 1], [chrous1] -> [Chorus 1], [titel] -> [Title].
 * Other tags (metadata such as [youtube]) are left alone.
 */
export function correctTags(text: string, cutoff = 0.8): { text: string; warnings: string[] } {
  const warnings: string[] = [];
  const out = text.split(/\r?\n/).map((line) => {
    const m = HEADER_RE.exec(line);
    if (!m) return line;
    const inner = m[2];
    const bar = inner.indexOf('|');
    let name = (bar >= 0 ? inner.slice(0, bar) : inner).trim();
    const rest = bar >= 0 ? inner.slice(bar) : '';

    const nm = NUM_RE.exec(name);
    const alpha = nm ? nm[1].trim() : name;
    const num = nm?.[2];
    const low = alpha.toLowerCase();

    let fixedAlpha: string | null = null;
    if (CN_TAGS.has(low) || CN_TAGS.has(alpha)) {
      // Chinese title tag: leave as written
    } else if (CANON_LOWER.has(low)) {
      fixedAlpha = CANON_LOWER.get(low)!;
    } else {
      const match = closeMatch(low, [...CANON_LOWER.keys()], cutoff);
      if (match) fixedAlpha = CANON_LOWER.get(match)!;
    }

    if (fixedAlpha && (fixedAlpha !== alpha || num !== undefined)) {
      const fixed = fixedAlpha + (num ? ` ${num}` : '');
      if (fixed !== name) warnings.push(`tag [${name}] -> [${fixed}]`);
      name = fixed;
    }
    return `${m[1]}[${name}${rest ? ` ${rest}` : ''}]${m[3]}`;
  });
  return { text: out.join('\n'), warnings };
}
