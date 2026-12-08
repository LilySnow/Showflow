// Buttons next to a song's title in the centre: Edit (.txt songs), and
// Edit a copy (any song): an editable presentation made from the song, in the
// slide editor. The song file itself is never changed.
import type { Deck, DeckSlide } from '../../../shared/types';
import type { ItemActionsProps } from '../../core/module';
import { uid } from '../../api';
import { applyTxtLook, boxesOf } from '../slides/deck';
import { openDeckEditor } from '../slides/open';
import { songContent, type SongItem } from './content';
import { openSongEditor } from './SongLibrary';

export function SongItemActions({ item, inPlaylist, ctx, actions }: ItemActionsProps<SongItem>) {
  const song = ctx.library.songs.get(item.file);
  if (!song) return null;

  const editCopy = () => {
    const c = songContent(item, ctx);
    if (!c?.cues.length) return;
    const slides: DeckSlide[] = c.cues.map((cue) => {
      const boxes = cue.text ? boxesOf(cue.text) : [];
      return {
        id: uid(),
        group: cue.group ? { name: cue.group.name, color: cue.group.color } : undefined,
        background: cue.text?.backgroundColor ? { kind: 'color', color: cue.text.backgroundColor } : null,
        // .txt rows take colour and outline from the settings; .pro boxes carry their own
        boxes: song.kind === 'txt' ? applyTxtLook(boxes, ctx.lyrics) : boxes,
      };
    });
    const deck: Deck = {
      version: 1,
      id: uid(),
      title: `${c.title} (edited)`,
      size: c.style?.slideSize ?? [ctx.lyrics.slide.width, ctx.lyrics.slide.height],
      slides,
      copiedFrom: song.file,
    };
    let first = true;
    openDeckEditor({
      file: null,
      deck,
      ctx,
      actions,
      onSaved: (file) => {
        if (!first) return;
        first = false;
        // in a playlist, the edited copy takes the song's place
        if (inPlaylist && item.id) actions.updateItem({ id: item.id, type: 'slides', file });
        else actions.select({ type: 'slides', file });
      },
    });
  };

  return (
    <>
      {song.kind === 'txt' && (
        <button onClick={() => openSongEditor({ file: song.file, text: song.text }, ctx.lyrics, actions)} title="Change the words">
          Edit
        </button>
      )}
      <button
        onClick={editCopy}
        title={
          inPlaylist
            ? 'Make an editable copy of this song (fonts, sizes, positions). After saving, the copy replaces the song in this playlist; the song file stays as it is.'
            : 'Make an editable copy of this song (fonts, sizes, positions). The song file stays as it is.'
        }
      >
        Edit a copy
      </button>
    </>
  );
}
