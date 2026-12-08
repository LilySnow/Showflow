// Opening the slide editor from anywhere (the Slides tab, the Edit button, or
// "Edit a copy" on a song).
import type { Deck } from '../../../shared/types';
import type { ModuleActions, ModuleContext } from '../../core/module';
import { ModuleBoundary } from '../../core/ModuleBoundary';
import { SlideEditor } from './SlideEditor';

export interface OpenEditor {
  /** The presentation's file, or null for one that isn't saved yet. */
  file: string | null;
  deck: Deck;
  ctx: ModuleContext;
  actions: ModuleActions;
  /** Called after each save with the file name (e.g. to put it in a playlist). */
  onSaved?(file: string): void;
}

export function openDeckEditor({ file, deck, ctx, actions, onSaved }: OpenEditor) {
  actions.openModal(
    <ModuleBoundary module="Slides">
      <SlideEditor file={file} initial={deck} ctx={ctx} actions={actions} onSaved={onSaved} />
    </ModuleBoundary>,
  );
}
