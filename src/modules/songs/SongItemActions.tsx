// The Edit button next to a song's title in the centre:
//  - .txt song: the words editor (with "Change the look…" inside)
//  - .pro song: its edited copy in the slide editor (the .pro file stays as it is)
import type { ItemActionsProps } from '../../core/module';
import type { SongItem } from './content';
import { editSong } from './actions';

export function SongItemActions({ item, inPlaylist, ctx, actions }: ItemActionsProps<SongItem>) {
  const song = ctx.library.songs.get(item.file);
  if (!song) return null;
  const hasCopy = ctx.library.presentationList.some((d) => d.deck?.copiedFrom === song.file);
  return (
    <button
      onClick={() => editSong(song, ctx, actions, { item, inPlaylist })}
      title={
        song.kind === 'txt'
          ? 'Change the words (and, from there, the look)'
          : hasCopy
            ? 'Open your edited copy of this song'
            : `Edit fonts, sizes and positions in a copy; ${song.file} stays as it is${inPlaylist ? '. After saving, the copy takes the song’s place in this playlist' : ''}`
      }
    >
      Edit
    </button>
  );
}
