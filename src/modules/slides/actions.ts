// What you can do with a presentation from its right-click menu.
import { api } from '../../api';
import type { Deck } from '../../../shared/types';
import type { MenuItem, ModuleActions, ModuleContext } from '../../core/module';
import { cloneSlide } from './deck';
import { openDeckEditor } from './open';

export async function deletePresentation(file: string, title: string, actions: ModuleActions) {
  const ok = await actions.confirm({
    title: `Delete "${title}"?`,
    message: 'The presentation goes to the Trash, for everyone sharing the Showflow folder. Playlists that use it will show it as missing.',
    confirmLabel: 'Delete',
    danger: true,
  });
  if (!ok) return false;
  try {
    await api().presentations.remove(file);
    actions.select(null);
    await actions.reloadLibrary();
    return true;
  } catch (e) {
    actions.report(e);
    return false;
  }
}

export function presentationMenu(at: { clientX: number; clientY: number }, file: string, ctx: ModuleContext, actions: ModuleActions) {
  const f = ctx.library.presentations.get(file);
  const title = f?.deck?.title ?? file;
  actions.openMenu(at, [
    { label: 'Show', onClick: () => actions.show({ type: 'slides', file }) },
    { label: 'Edit', disabled: !f?.deck, onClick: () => f?.deck && openDeckEditor({ file, deck: f.deck, ctx, actions }) },
    { label: 'Add to playlist', onClick: () => actions.addToPlaylist({ type: 'slides', file }) },
    null,
    { label: 'Delete…', danger: true, onClick: () => void deletePresentation(file, title, actions) },
  ]);
}

/** Right-click on one slide of a presentation in the centre. */
export function slideMenu(file: string, cue: number, ctx: ModuleContext, actions: ModuleActions): (MenuItem | null)[] {
  const f = ctx.library.presentations.get(file);
  const deck = f?.deck;
  if (!deck || !deck.slides[cue]) return [];
  const save = async (next: Deck) => {
    try {
      await api().presentations.save(file, next);
      await actions.reloadLibrary();
    } catch (e) {
      actions.report(e);
    }
  };
  return [
    { label: 'Edit this slide', onClick: () => openDeckEditor({ file, deck, ctx, actions, slide: cue }) },
    {
      label: 'Duplicate slide',
      onClick: () => void save({ ...deck, slides: [...deck.slides.slice(0, cue + 1), cloneSlide(deck.slides[cue]), ...deck.slides.slice(cue + 1)] }),
    },
    null,
    {
      label: deck.slides.length < 2 ? 'Delete slide (only slide: delete the presentation in the list)' : 'Delete slide…',
      danger: true,
      disabled: deck.slides.length < 2,
      onClick: async () => {
        const ok = await actions.confirm({
          title: `Delete slide ${cue + 1} of "${deck.title}"?`,
          message: 'This changes the presentation for everyone sharing the Showflow folder.',
          confirmLabel: 'Delete slide',
          danger: true,
        });
        if (ok) await save({ ...deck, slides: deck.slides.filter((_, i) => i !== cue) });
      },
    },
  ];
}
