// Media: pictures and videos from the library's Media folder, shown as the
// background (behind any text). See README.md in this folder.
import type { PlaylistItem } from '../../../shared/types';
import { defineContentType } from '../../core/module';
import { MediaLibrary } from './MediaLibrary';

/** A picture or video in a playlist: its file name in the Media folder. */
export interface MediaPlaylistItem extends PlaylistItem {
  type: 'media';
  mediaId: string;
}

export default defineContentType<MediaPlaylistItem>({
  id: 'media',
  label: 'Media',
  icon: '▣',

  title(item, ctx) {
    return ctx.library.media.find((m) => m.id === item.mediaId)?.name ?? `${item.mediaId} (missing)`;
  },

  content(item, ctx) {
    const m = ctx.library.media.find((x) => x.id === item.mediaId);
    if (!m) return null;
    return {
      title: m.name,
      subtitle: m.kind === 'video' ? 'Video' : 'Picture',
      // one cue: set the background, no text (a media cue replaces the lyrics)
      cues: [{ key: 'bg', label: 'Show as background', background: { file: m.file, name: m.name, kind: m.kind }, text: null }],
    };
  },

  library: { label: 'Media', place: 'bottom', Panel: MediaLibrary },
});
