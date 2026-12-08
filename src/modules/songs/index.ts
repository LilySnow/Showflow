// Songs from the library's Songs folder:
//  - .pro files (ProPresenter 7, e.g. from propresenter-lyrics): shown exactly
//    as they were made: same text boxes, fonts, pinyin and translations, order.
//  - .txt lyrics: laid out by Showflow, showing exactly the text you typed.
// See README.md in this folder.
import type { PlaylistItem } from '../../../shared/types';
import { defineContentType, type Cue, type ItemContent, type ModuleContext } from '../../core/module';
import { layoutSong, playSlides, sectionCode, type PlaySlide } from '../../lib/layout';
import type { SongFile, SongLayout } from '../../../shared/types';
import { rowsOverflow } from '../../components/SlideView';
import { SongLibrary } from './SongLibrary';
import { SongItemActions } from './SongItemActions';

/** A song in a playlist: just its file name in the Songs folder. */
export interface SongItem extends PlaylistItem {
  type: 'song';
  file: string;
}

// Laying out a .txt song takes a moment, so keep the result until
// the text or the settings change.
const cache = new Map<string, { text: string; cfg: unknown; layout: SongLayout; slides: PlaySlide[] }>();

export function songLayout(file: string, ctx: ModuleContext) {
  const song = ctx.library.songs.get(file);
  if (!song || song.kind !== 'txt') return null;
  const hit = cache.get(file);
  if (hit && hit.text === song.text && hit.cfg === ctx.lyrics) return hit;
  const layout = layoutSong(song.text, ctx.lyrics);
  const entry = { text: song.text, cfg: ctx.lyrics, layout, slides: playSlides(layout) };
  cache.set(file, entry);
  return entry;
}

/** Cues of a .pro song, in the order of its selected arrangement. */
function proContent(file: SongFile): ItemContent {
  const pro = file.pro;
  if (!pro) return { title: file.title, cues: [], notes: [file.error ?? "Couldn't read this ProPresenter file."] };
  const seq = pro.order ?? pro.groups.map((_, i) => i);
  const cues: Cue[] = [];
  seq.forEach((gi, run) => {
    const g = pro.groups[gi];
    if (!g) return;
    g.slides.forEach((boxes, k) => {
      cues.push({
        key: `${run}:${gi}:${k}`,
        label: sectionCode(g.name),
        group: { name: g.name, color: g.color, start: k === 0 },
        text: { rows: [], box: null, valign: 'middle', title: null, boxes },
      });
    });
  });
  return {
    title: pro.title,
    subtitle: pro.order ? pro.order.map((i) => sectionCode(pro.groups[i]?.name ?? '')).join(' ') : undefined,
    cues,
    style: { slideSize: pro.slideSize, textColor: [255, 255, 255], stroke: { width: 0, color: [0, 0, 0] } },
  };
}

export default defineContentType<SongItem>({
  id: 'song',
  label: 'Song',
  icon: '♪',

  title(item, ctx) {
    return ctx.library.songs.get(item.file)?.title ?? `${item.file} (missing)`;
  },

  content(item, ctx) {
    const file = ctx.library.songs.get(item.file);
    if (file?.kind === 'pro') return proContent(file);
    const song = songLayout(item.file, ctx);
    if (!song) return null;
    const { layout, slides } = song;
    const cues: Cue[] = slides.map((s) => ({
      key: s.key,
      label: sectionCode(s.sectionName),
      group: { name: s.sectionName, color: s.color, start: s.groupStart },
      text: s.slide,
      warning: rowsOverflow(s.slide) ? 'The text may be too tall for the slide' : undefined,
    }));
    return {
      title: layout.title ?? ctx.library.songs.get(item.file)!.title,
      subtitle: layout.order ? layout.order.map((i) => sectionCode(layout.sections[i].name)).join(' ') : undefined,
      cues,
      notes: layout.notes,
      style: { slideSize: layout.slideSize, textColor: layout.textColor, stroke: layout.stroke },
    };
  },

  ItemActions: SongItemActions,
  library: { label: 'Songs', place: 'sidebar', Panel: SongLibrary },
});
