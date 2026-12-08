// The only bridge between the windows and the main process.
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import type { AppSettings, Deck, LiveState, Playlist, RemoteKey, ScreenTarget, WindowStatus } from '../shared/types';

function on<T>(channel: string, cb: (value: T) => void) {
  const listener = (_e: IpcRendererEvent, value: T) => cb(value);
  ipcRenderer.on(channel, listener);
  return () => {
    ipcRenderer.removeListener(channel, listener);
  };
}

const api = {
  platform: process.platform,
  library: {
    list: () => ipcRenderer.invoke('library:list'),
    save: (file: string | null, text: string) => ipcRenderer.invoke('library:save', file, text),
    remove: (file: string) => ipcRenderer.invoke('library:delete', file),
    import: () => ipcRenderer.invoke('library:import'),
    chooseFolder: () => ipcRenderer.invoke('library:chooseFolder'),
    reveal: () => ipcRenderer.invoke('library:reveal'),
    onChanged: (cb: () => void) => on('library:changed', cb),
  },
  playlists: {
    get: () => ipcRenderer.invoke('playlists:get'),
    save: (pl: Playlist) => ipcRenderer.invoke('playlists:save', pl),
    remove: (id: string) => ipcRenderer.invoke('playlists:delete', id),
  },
  presentations: {
    list: () => ipcRenderer.invoke('presentations:list'),
    save: (file: string | null, deck: Deck) => ipcRenderer.invoke('presentations:save', file, deck),
    remove: (file: string) => ipcRenderer.invoke('presentations:delete', file),
  },
  media: {
    list: () => ipcRenderer.invoke('media:list'),
    import: () => ipcRenderer.invoke('media:import'),
    remove: (file: string) => ipcRenderer.invoke('media:remove', file),
  },
  settings: {
    get: () => ipcRenderer.invoke('settings:get'),
    set: (patch: Partial<AppSettings>) => ipcRenderer.invoke('settings:set', patch),
    importConfig: () => ipcRenderer.invoke('settings:importConfig'),
  },
  displays: {
    list: () => ipcRenderer.invoke('displays:list'),
    onChanged: (cb: () => void) => on('displays:changed', cb),
  },
  windows: {
    status: () => ipcRenderer.invoke('windows:status'),
    set: (kind: 'output' | 'stage', open: boolean, target?: ScreenTarget) =>
      ipcRenderer.invoke('windows:set', kind, open, target),
    onStatus: (cb: (s: WindowStatus) => void) => on('windows:status', cb),
  },
  live: {
    publish: (state: LiveState) => ipcRenderer.send('live:publish', state),
    get: () => ipcRenderer.invoke('live:get'),
    onState: (cb: (s: LiveState) => void) => on('live:state', cb),
  },
  keys: {
    send: (key: RemoteKey) => ipcRenderer.send('keys:remote', key),
    onRemote: (cb: (key: RemoteKey) => void) => on('keys:remote', cb),
  },
};

contextBridge.exposeInMainWorld('showflow', api);
