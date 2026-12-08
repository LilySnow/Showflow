// What you can do with a presentation from its right-click menu.
import { api } from '../../api';
import type { ModuleActions, ModuleContext } from '../../core/module';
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
