// "Edit" next to a presentation's title in the centre.
import type { ItemActionsProps } from '../../core/module';
import type { SlidesItem } from '.';
import { openDeckEditor } from './open';

export function SlidesItemActions({ item, ctx, actions }: ItemActionsProps<SlidesItem>) {
  const f = ctx.library.presentations.get(item.file);
  if (!f?.deck) return null;
  return <button onClick={() => openDeckEditor({ file: f.file, deck: f.deck!, ctx, actions })}>Edit</button>;
}
