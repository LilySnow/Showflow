// "Edit" next to the announcement's title in the centre. The text lives in the
// playlist item, so saving updates that item.
import type { ItemActionsProps, ItemDraft, ModuleActions, ModuleContext } from '../../core/module';
import type { PlaylistItem } from '../../../shared/types';
import { AnnouncementEditor } from './AnnouncementEditor';
import type { AnnouncementItem } from '.';

/** Open the editor for an announcement that is in a playlist; saving updates that item. */
export function openAnnouncementEditor(item: ItemDraft<AnnouncementItem>, ctx: ModuleContext, actions: ModuleActions) {
  actions.openModal(
    <AnnouncementEditor
      item={item}
      ctx={ctx}
      onCancel={actions.closeModal}
      onSave={(edited) => {
        actions.updateItem({ ...edited, id: item.id } as PlaylistItem);
        actions.closeModal();
      }}
    />,
  );
}

export function AnnouncementActions({ item, inPlaylist, ctx, actions }: ItemActionsProps<AnnouncementItem>) {
  if (!inPlaylist || !item.id) return null;
  return <button onClick={() => openAnnouncementEditor(item, ctx, actions)}>Edit</button>;
}
