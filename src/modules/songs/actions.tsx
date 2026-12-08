// What you can do with a song: edit it, change its look, delete it. Used by
// the Edit button, the Songs tab and the right-click menu.
import type { Deck, DeckSlide, LyricsConfig, SongFile } from '../../../shared/types';
import type { ItemDraft, MenuItem, ModuleActions, ModuleContext } from '../../core/module';
import { api, uid } from '../../api';
import { applyTxtLook, boxesOf } from '../slides/deck';
import { openDeckEditor } from '../slides/open';
import { songContent, type SongItem } from './content';
import { SongEditor, type EditorState } from './SongEditor';

export interface SongPlace {
  /** The playlist item, when the song was picked from a playlist. */
  item?: ItemDraft<SongItem>;
  inPlaylist?: boolean;
}

/** The words editor for .txt songs. */
export function openSongEditor(
  state: EditorState,
  config: LyricsConfig,
  actions: ModuleActions,
  onEditLook?: () => void,
) {
  const save = async (file: string | null, text: string) => {
    try {
      const saved = await api().library.save(file, text);
      await actions.reloadLibrary();
      actions.closeModal();
      actions.select({ type: 'song', file: saved });
    } catch (e) {
      actions.report(e);
    }
  };
  actions.openModal(
    <SongEditor
      state={state}
      config={config}
      onCancel={actions.closeModal}
      onSave={save}
      onEditLook={onEditLook}
    />,
  );
}

/**
 * The song's look in the slide editor. A song file is never changed: this
 * opens the song's edited copy (a presentation), making it the first time.
 */
export function editSongLook(song: SongFile, ctx: ModuleContext, actions: ModuleActions, place: SongPlace = {}, slide = 0) {
  let first = true;
  // in a playlist, the edited copy takes the song's place after saving
  const onSaved = (file: string) => {
    if (!first) return;
    first = false;
    if (place.inPlaylist && place.item?.id) actions.updateItem({ id: place.item.id, type: 'slides', file });
    else actions.select({ type: 'slides', file });
  };

  const existing = ctx.library.presentationList.find((d) => d.deck?.copiedFrom === song.file);
  if (existing?.deck) {
    openDeckEditor({ file: existing.file, deck: existing.deck, ctx, actions, onSaved, slide });
    return;
  }

  const c = songContent({ type: 'song', file: song.file }, ctx);
  if (!c?.cues.length) {
    actions.report(`"${song.title}" has no slides to edit.`);
    return;
  }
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
  openDeckEditor({ file: null, deck, ctx, actions, onSaved, slide });
}

/** Edit: the words of a .txt song; the look of a .pro song (which is made elsewhere). */
export function editSong(song: SongFile, ctx: ModuleContext, actions: ModuleActions, place: SongPlace = {}) {
  if (song.kind === 'txt') {
    openSongEditor({ file: song.file, text: song.text }, ctx.lyrics, actions, () => {
      actions.closeModal();
      editSongLook(song, ctx, actions, place);
    });
  } else {
    editSongLook(song, ctx, actions, place);
  }
}

/** Move a song file to the Trash, after asking. */
export async function deleteSongFile(file: string, actions: ModuleActions) {
  const ok = await actions.confirm({
    title: `Delete "${file}"?`,
    message:
      'The file goes to the Trash, for everyone sharing the Showflow folder. Playlists that use it will show it as missing.',
    confirmLabel: 'Delete',
    danger: true,
  });
  if (!ok) return;
  try {
    await api().library.remove(file);
    actions.select(null);
    await actions.reloadLibrary();
  } catch (e) {
    actions.report(e);
  }
}

/** The right-click menu of a song. */
export function songMenu(
  at: { clientX: number; clientY: number },
  song: SongFile,
  ctx: ModuleContext,
  actions: ModuleActions,
) {
  actions.openMenu(at, [
    { label: 'Show', onClick: () => actions.show({ type: 'song', file: song.file }) },
    { label: song.kind === 'txt' ? 'Edit words' : 'Edit', onClick: () => editSong(song, ctx, actions) },
    ...(song.kind === 'txt' ? [{ label: 'Change the look…', onClick: () => editSongLook(song, ctx, actions) }] : []),
    { label: 'Add to playlist', onClick: () => actions.addToPlaylist({ type: 'song', file: song.file }) },
    null,
    { label: 'Delete…', danger: true, onClick: () => void deleteSongFile(song.file, actions) },
  ]);
}

/** Right-click on one slide of a song in the centre. */
export function songCueMenu(song: SongFile, cue: number, ctx: ModuleContext, actions: ModuleActions, place: SongPlace): (MenuItem | null)[] {
  if (song.kind === 'txt') {
    return [
      { label: 'Edit words', onClick: () => editSong(song, ctx, actions, place) },
      { label: 'Change the look…', onClick: () => editSongLook(song, ctx, actions, place, cue) },
    ];
  }
  return [{ label: 'Edit this slide', onClick: () => editSongLook(song, ctx, actions, place, cue) }];
}
