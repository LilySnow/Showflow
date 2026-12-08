// Songs: lyrics files from the library's Songs folder, laid out as slides with
// pinyin and translations. See README.md in this folder.
import type { PlaylistItem } from '../../../shared/types';
import { defineContentType, type Cue, type ModuleContext } from '../../core/module';
import { layoutSong, playSlides, sectionCode, type PlaySlide } from '../../lib/layout';
import type { SongLayout } from '../../../shared/types';
import { rowsOverflow } from '../../components/SlideView';
import { SongLibrary } from './SongLibrary';
import { SongItemActions } from './SongItemActions';

/** A song in a playlist: just its file name in the Songs folder. */
export interface SongItem extends PlaylistItem {
  type: 'song';
  file: string;
}

// Laying out a song (pinyin and all) takes a moment, so keep the result until
// the text or the settings change.
const cache = new Map<string, { text: string; cfg: unknown; layout: SongLayout; slides: PlaySlide[] }>();

export function songLayout(file: string, ctx: ModuleContext) {
  const song = ctx.library.songs.get(file);
  if (!song) return null;
  const hit = cache.get(file);
  if (hit && hit.text === song.text && hit.cfg === ctx.lyrics) return hit;
  const layout = layoutSong(song.text, ctx.lyrics);
  const entry = { text: song.text, cfg: ctx.lyrics, layout, slides: playSlides(layout) };
  cache.set(file, entry);
  return entry;
}

export default defineContentType<SongItem>({
  id: 'song',
  label: 'Song',
  icon: '♪',

  title(item, ctx) {
    return ctx.library.songs.get(item.file)?.title ?? `${item.file} (missing)`;
  },

  content(item, ctx) {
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
