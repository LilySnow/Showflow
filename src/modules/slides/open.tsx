// Opening the slide editor from anywhere (the Slides tab, the Edit button, or
// Edit on a song).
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
  /** Open at this slide (0 = the first). */
  slide?: number;
}

export function openDeckEditor({ file, deck, ctx, actions, onSaved, slide = 0 }: OpenEditor) {
  actions.openModal(
    <ModuleBoundary module="Slides">
      <SlideEditor file={file} initial={deck} ctx={ctx} actions={actions} onSaved={onSaved} initialSlide={slide} />
    </ModuleBoundary>,
  );
}
