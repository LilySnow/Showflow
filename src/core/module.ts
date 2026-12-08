// The module API. Everything Showflow can put on screen (songs, media,
// announcements, and in future Bible verses, …) is a "content type" module.
// The core (live state, outputs, playlists, keys, the shared folder) works the
// same for every one of them. See docs/MODULES.md.
import type { ComponentType, ReactNode } from 'react';
import type {
  DeckFile, LiveState, LyricsConfig, MediaItem, MediaKind, PlaylistItem, RGB, SlideLayout, SlideStyle, SongFile,
} from '../../shared/types';

/** A playlist item before it has an id (what a module creates or selects). */
export type ItemDraft<T extends PlaylistItem = PlaylistItem> = {
  [K in keyof T as K extends 'id' ? never : K]: T[K];
} & { id?: string };

/**
 * One thing the operator can click to show: a slide, a background, or both.
 * Shown in the centre grid in order; the arrow keys step through them.
 */
export interface Cue {
  /** Unique within the item. */
  key: string;
  /** Short label under the thumbnail, e.g. "V1". */
  label: string;
  /** Section heading: drawn above the first cue of each group. */
  group?: { name: string; color: RGB; start: boolean };
  /** The text layer. Absent or null: no text while this cue is live. */
  text?: SlideLayout | null;
  /** Set this picture or video as the background when the cue is shown. */
  background?: { file: string; name: string; kind: MediaKind };
  /** Shown as ⚠ on the thumbnail. */
  warning?: string;
}

/** What an item shows. */
export interface ItemContent {
  title: string;
  /** Small text next to the title, e.g. the play order. */
  subtitle?: string;
  cues: Cue[];
  /** Problems worth telling the operator (shown above the slides). */
  notes?: string[];
  /** Slide size, text colour and outline; defaults to the lyrics settings. */
  style?: SlideStyle;
}

/** What modules can read. Everything here is read-only. */
export interface ModuleContext {
  library: {
    /** Songs in the library folder now. */
    songList: SongFile[];
    /** All songs seen this session by file name (also ones briefly missing while syncing). */
    songs: ReadonlyMap<string, SongFile>;
    media: MediaItem[];
    /** Showflow presentations (Presentations folder) by file name, also ones briefly missing while syncing. */
    presentations: ReadonlyMap<string, DeckFile>;
    /** Presentations in the folder now. */
    presentationList: DeckFile[];
  };
  /** The look of lyrics and text slides (this computer's settings). */
  lyrics: LyricsConfig;
  /** What is on screen now. */
  live: LiveState;
}

/** One line in a right-click menu; null draws a divider. */
export interface MenuItem {
  label: string;
  onClick(): void;
  /** Red, for things like Delete. */
  danger?: boolean;
  disabled?: boolean;
}

export interface ConfirmOptions {
  title: string;
  message?: string;
  /** Text of the button that goes ahead, e.g. "Delete". */
  confirmLabel?: string;
  danger?: boolean;
}

/** What modules can do. */
export interface ModuleActions {
  /** Show a right-click menu at the mouse: call from onContextMenu. */
  openMenu(at: { clientX: number; clientY: number }, items: (MenuItem | null)[]): void;
  /** Ask the operator to confirm (e.g. before deleting); resolves true if they agree. */
  confirm(options: ConfirmOptions): Promise<boolean>;
  /** Show an item's cues in the centre (without going live); null clears the centre. */
  select(item: ItemDraft | null): void;
  /** Put an item live, at cue `cue` (default the first). Replaces what is live. */
  show(item: ItemDraft, cue?: number): void;
  /** Put a picture or video behind whatever is on screen, without changing the slide. */
  showBackground(background: NonNullable<Cue['background']>): void;
  /** Add an item to the current playlist. */
  addToPlaylist(item: ItemDraft): void;
  /** Replace an item that is in a playlist (same id) after editing it. */
  updateItem(item: PlaylistItem): void;
  /** Show a dialog (e.g. an editor) over the operator window; keys go to it. */
  openModal(content: ReactNode): void;
  closeModal(): void;
  /** Read the library folder again (after the module saved something). */
  reloadLibrary(): Promise<void>;
  /** Show an error to the operator. */
  report(error: unknown): void;
}

export interface EditorProps<T extends PlaylistItem> {
  item: ItemDraft<T>;
  ctx: ModuleContext;
  onSave(item: ItemDraft<T>): void;
  onCancel(): void;
}

export interface ItemActionsProps<T extends PlaylistItem> {
  item: ItemDraft<T>;
  /** The playlist it is in, if it was selected from one. */
  inPlaylist: boolean;
  ctx: ModuleContext;
  actions: ModuleActions;
}

export interface LibraryPanelProps {
  ctx: ModuleContext;
  actions: ModuleActions;
}

export interface ContentType<T extends PlaylistItem = PlaylistItem> {
  /** Stored as `type` in playlist files. Never change it once released. */
  id: string;
  /** Human name, e.g. "Song". */
  label: string;
  /** One character or emoji for playlists and menus. */
  icon: string;

  /** Name of the item in playlists. Must be quick: called on every render. */
  title(item: ItemDraft<T>, ctx: ModuleContext): string;
  /**
   * The item's cues. Return null if what it refers to is gone (shown as
   * "missing"). If this throws, the operator sees a warning and the screen
   * keeps showing the last good slide.
   */
  content(item: ItemDraft<T>, ctx: ModuleContext): ItemContent | null;

  /** Offer "+ <label>" in the playlist's Add menu; returns a new item. */
  create?(): ItemDraft<T>;
  /** Dialog for creating or editing an item. Used by create, and by actions. */
  Editor?: ComponentType<EditorProps<T>>;
  /** Buttons next to the item's title in the centre (e.g. "Edit"). */
  ItemActions?: ComponentType<ItemActionsProps<T>>;
  /**
   * Lines for the right-click menu of one slide (cue) in the centre. The core
   * puts "Show" first; return what else fits, e.g. "Edit this slide".
   */
  cueMenu?(item: ItemDraft<T>, cue: number, env: { ctx: ModuleContext; actions: ModuleActions; inPlaylist: boolean }): (MenuItem | null)[];
  /** A browsable library (e.g. songs), as a tab in the sidebar or the bottom bar. */
  library?: {
    label: string;
    place: 'sidebar' | 'bottom';
    Panel: ComponentType<LibraryPanelProps>;
  };
}

/** Write a module with this; it only adds type checking. */
export function defineContentType<T extends PlaylistItem>(type: ContentType<T>): ContentType<T> {
  return type;
}
