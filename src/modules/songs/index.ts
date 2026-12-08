// Songs from the library's Songs folder:
//  - .pro files (ProPresenter 7, e.g. from propresenter-lyrics): shown exactly
//    as they were made: same text boxes, fonts, pinyin and translations, order.
//  - .txt lyrics: laid out by Showflow, showing exactly the text you typed.
// See README.md in this folder.
import { defineContentType } from '../../core/module';
import { songContent, type SongItem } from './content';
import { SongLibrary } from './SongLibrary';
import { SongItemActions } from './SongItemActions';
import { songCueMenu } from './actions';

export type { SongItem } from './content';
export { songLayout } from './content';

export default defineContentType<SongItem>({
  id: 'song',
  label: 'Song',
  icon: '♪',

  title(item, ctx) {
    return ctx.library.songs.get(item.file)?.title ?? `${item.file} (missing)`;
  },

  content: songContent,

  ItemActions: SongItemActions,
  cueMenu(item, cue, { ctx, actions, inPlaylist }) {
    const song = ctx.library.songs.get(item.file);
    return song ? songCueMenu(song, cue, ctx, actions, { item, inPlaylist }) : [];
  },
  library: { label: 'Songs', place: 'sidebar', Panel: SongLibrary },
});
