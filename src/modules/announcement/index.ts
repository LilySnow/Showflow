// Announcement: a few slides of text, typed straight into the playlist.
//
// This is the example module for contributors: it is small and has every part
// a module can have, except a library panel. Copy this folder to start a new
// module; see docs/MODULES.md.
import type { PlaylistItem } from '../../../shared/types';
import { defineContentType, type Cue } from '../../core/module';
import { textSlide } from '../../lib/layout';
import { AnnouncementEditor } from './AnnouncementEditor';
import { AnnouncementActions, openAnnouncementEditor } from './AnnouncementActions';

/**
 * What is saved in the playlist file. Everything the module needs lives in the
 * item itself, so there is nothing else to store.
 */
export interface AnnouncementItem extends PlaylistItem {
  type: 'announcement';
  title: string;
  /** Slides separated by an empty line. */
  text: string;
}

/** Split the text into slides at empty lines. */
export function pages(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

export default defineContentType<AnnouncementItem>({
  id: 'announcement',
  label: 'Announcement',
  icon: '✎',

  title: (item) => item.title || 'Announcement',

  content(item, ctx) {
    const cues: Cue[] = pages(item.text).map((page, i) => ({
      key: String(i),
      label: i === 0 ? 'Start' : '',
      group: { name: item.title || 'Announcement', color: [0.85, 0.6, 0.15], start: i === 0 },
      // the title in large letters on the first slide, then the text
      text: textSlide(i === 0 && item.title ? [{ text: item.title, size: 'large' }, { text: page }] : [{ text: page }], ctx.lyrics),
    }));
    return { title: item.title || 'Announcement', cues };
  },

  // "+ Announcement" in the playlist's Add menu: a new item, opened in the editor
  create: () => ({ type: 'announcement', title: '', text: '' }),
  Editor: AnnouncementEditor,
  ItemActions: AnnouncementActions,
  cueMenu: (item, _cue, { ctx, actions, inPlaylist }) =>
    inPlaylist && item.id ? [{ label: 'Edit', onClick: () => openAnnouncementEditor(item, ctx, actions) }] : [],
});
