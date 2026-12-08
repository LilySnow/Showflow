// The "Edit" button next to a song's title in the centre.
import type { ItemActionsProps } from '../../core/module';
import type { SongItem } from '.';
import { openSongEditor } from './SongLibrary';

export function SongItemActions({ item, ctx, actions }: ItemActionsProps<SongItem>) {
  const song = ctx.library.songs.get(item.file);
  if (!song) return null;
  return <button onClick={() => openSongEditor({ file: song.file, text: song.text }, ctx.lyrics, actions)}>Edit</button>;
}
