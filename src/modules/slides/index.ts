// Slides: presentations made in Showflow's own slide editor (welcome slides,
// Bible readings, sermon points, notices, edited copies of songs). Each is a
// .json file in the library's Presentations folder. See README.md here.
import type { PlaylistItem } from '../../../shared/types';
import { defineContentType, type Cue } from '../../core/module';
import { sectionCode } from '../../lib/layout';
import { mediaOf, slideLayout } from './deck';
import { SlidesLibrary } from './SlidesLibrary';
import { SlidesItemActions } from './SlidesItemActions';
import { slideMenu } from './actions';

/** A presentation in a playlist: its file name in the Presentations folder. */
export interface SlidesItem extends PlaylistItem {
  type: 'slides';
  file: string;
}

const DEFAULT_COLOR: [number, number, number] = [0.85, 0.6, 0.15];

export default defineContentType<SlidesItem>({
  id: 'slides',
  label: 'Slides',
  icon: '▤',

  title(item, ctx) {
    const f = ctx.library.presentations.get(item.file);
    return f?.deck?.title ?? `${item.file} (missing)`;
  },

  content(item, ctx) {
    const f = ctx.library.presentations.get(item.file);
    if (!f) return null;
    if (!f.deck) return { title: item.file, cues: [], notes: [f.error ?? "Couldn't read this presentation."] };
    const deck = f.deck;
    let lastGroup: string | null = null;
    const cues: Cue[] = deck.slides.map((s, i) => {
      const name = s.group?.name ?? deck.title;
      const start = name !== lastGroup;
      lastGroup = name;
      const m = mediaOf(s, ctx.library.media);
      return {
        key: s.id || String(i),
        label: s.group ? sectionCode(s.group.name) : '',
        group: { name, color: s.group?.color ?? DEFAULT_COLOR, start },
        text: slideLayout(s),
        background: m ? { file: m.file, name: m.name, kind: m.kind } : undefined,
        warning: s.background?.kind === 'media' && !m ? `Background ${s.background.file} is not in the Media folder` : undefined,
      };
    });
    return {
      title: deck.title,
      subtitle: deck.copiedFrom ? `edited copy of ${deck.copiedFrom}` : undefined,
      cues,
      style: { slideSize: deck.size, textColor: [255, 255, 255], stroke: { width: 0, color: [0, 0, 0] } },
    };
  },

  ItemActions: SlidesItemActions,
  cueMenu: (item, cue, { ctx, actions }) => slideMenu(item.file, cue, ctx, actions),
  library: { label: 'Slides', place: 'sidebar', Panel: SlidesLibrary },
});
