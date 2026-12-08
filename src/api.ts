// Typed access to the bridge that electron/preload.ts puts on window.showflow.
import type {
  AppSettings, Deck, DeckFile, DisplayInfo, LiveState, MediaItem, Playlist, RemoteKey, ScreenTarget, SongFile, WindowStatus,
} from '../shared/types';

type Unsubscribe = () => void;

export interface ShowflowApi {
  platform: string;
  library: {
    list(): Promise<SongFile[]>;
    save(file: string | null, text: string): Promise<string>;
    remove(file: string): Promise<void>;
    import(): Promise<string[]>;
    chooseFolder(): Promise<AppSettings | null>;
    reveal(): Promise<string>;
    /** Something in the library folder changed (e.g. synced by Google Drive). */
    onChanged(cb: () => void): Unsubscribe;
  };
  playlists: { get(): Promise<Playlist[]>; save(pl: Playlist): Promise<void>; remove(id: string): Promise<void> };
  presentations: {
    list(): Promise<DeckFile[]>;
    save(file: string | null, deck: Deck): Promise<string>;
    remove(file: string): Promise<void>;
  };
  media: { list(): Promise<MediaItem[]>; import(): Promise<MediaItem[]>; remove(file: string): Promise<MediaItem[]> };
  settings: {
    get(): Promise<AppSettings>;
    set(patch: Partial<AppSettings>): Promise<AppSettings>;
    importConfig(): Promise<AppSettings | null>;
  };
  displays: { list(): Promise<DisplayInfo[]>; onChanged(cb: () => void): Unsubscribe };
  windows: {
    status(): Promise<WindowStatus>;
    set(kind: 'output' | 'stage', open: boolean, target?: ScreenTarget): Promise<void>;
    onStatus(cb: (s: WindowStatus) => void): Unsubscribe;
  };
  live: {
    publish(state: LiveState): void;
    get(): Promise<LiveState>;
    onState(cb: (s: LiveState) => void): Unsubscribe;
  };
  keys: { send(key: RemoteKey): void; onRemote(cb: (key: RemoteKey) => void): Unsubscribe };
}

declare global {
  interface Window {
    showflow: ShowflowApi;
  }
}

export const api = (): ShowflowApi => window.showflow;

/** URL the windows use to load a picture or video from the Media folder. */
export const mediaUrl = (file: string) => `showflow-media://media/${encodeURIComponent(file)}`;

export const uid = () => crypto.randomUUID();

export function defaultPlaylistName() {
  return `Service ${new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`;
}
