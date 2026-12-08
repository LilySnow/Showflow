// Showflow main process: windows, screens, files and passing the live state
// from the operator window to the audience output and the stage display.
import { app, BrowserWindow, dialog, ipcMain, Menu, screen, shell } from 'electron';
import path from 'node:path';
import type { AppSettings, Deck, DisplayInfo, LiveState, Playlist, RemoteKey, ScreenTarget, WindowStatus } from '../shared/types';
import { EMPTY_LIVE } from '../shared/defaults';
import { handleMediaProtocol, registerMediaScheme } from './media-protocol';
import * as store from './store';

const DEV_URL = process.env.VITE_DEV_SERVER_URL;
const isMac = process.platform === 'darwin';

let operator: BrowserWindow | null = null;
let output: BrowserWindow | null = null;
let stage: BrowserWindow | null = null;
let live: LiveState = EMPTY_LIVE;

registerMediaScheme();

function load(win: BrowserWindow, view: 'operator' | 'output' | 'stage') {
  if (DEV_URL) void win.loadURL(`${DEV_URL}#/${view}`);
  else void win.loadFile(path.join(__dirname, '..', '..', 'dist', 'index.html'), { hash: `/${view}` });
}

const webPreferences = {
  preload: path.join(__dirname, 'preload.js'),
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: true,
};

function createOperator() {
  operator = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 680,
    title: 'Showflow',
    backgroundColor: '#15171c',
    webPreferences,
  });
  load(operator, 'operator');
  operator.on('closed', () => {
    operator = null;
    output?.close();
    stage?.close();
  });
  // links in lyrics or docs open in the browser, never inside Showflow
  operator.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
}

// --------------------------------------------------------------------------- screens
function displays(): DisplayInfo[] {
  const primary = screen.getPrimaryDisplay().id;
  return screen.getAllDisplays().map((d, i) => ({
    id: d.id,
    label: d.label || `Display ${i + 1}`,
    width: d.size.width,
    height: d.size.height,
    primary: d.id === primary,
  }));
}

function showWindowOn(kind: 'output' | 'stage', target: ScreenTarget): BrowserWindow {
  const display = target === 'window' ? null : screen.getAllDisplays().find((d) => d.id === target);
  const title = kind === 'output' ? 'Showflow – Audience output' : 'Showflow – Stage display';
  const win = display
    ? new BrowserWindow({
        ...display.bounds,
        title,
        frame: false,
        backgroundColor: '#000000',
        enableLargerThanScreen: true,
        webPreferences,
      })
    : new BrowserWindow({ width: 960, height: 540, title, backgroundColor: '#000000', webPreferences });

  if (display) {
    win.setBounds(display.bounds);
    // simple full screen keeps the window on its own display, without a new macOS Space
    if (isMac) win.setSimpleFullScreen(true);
    else win.setFullScreen(true);
    win.setMenuBarVisibility(false);
  }
  load(win, kind);
  win.on('closed', () => {
    if (kind === 'output') output = null;
    else stage = null;
    sendStatus();
  });
  return win;
}

function setWindow(kind: 'output' | 'stage', open: boolean, target?: ScreenTarget) {
  const current = kind === 'output' ? output : stage;
  current?.removeAllListeners('closed');
  current?.destroy();
  let win: BrowserWindow | null = null;
  if (open) {
    const settings = store.getSettings();
    const t = target ?? (kind === 'output' ? settings.outputTarget : settings.stageTarget);
    win = showWindowOn(kind, t);
    store.setSettings(kind === 'output' ? { outputTarget: t } : { stageTarget: t });
  }
  if (kind === 'output') output = win;
  else stage = win;
  sendStatus();
  operator?.focus();
}

function status(): WindowStatus {
  return { output: !!output, stage: !!stage };
}

function sendStatus() {
  operator?.webContents.send('windows:status', status());
}

// --------------------------------------------------------------------------- IPC
function registerIpc() {
  ipcMain.handle('library:list', () => store.listSongs());
  ipcMain.handle('library:save', (_e, file: string | null, text: string) => store.saveSong(file, text));
  ipcMain.handle('library:delete', (_e, file: string) => store.deleteSong(file));
  ipcMain.handle('library:import', async () => {
    const r = await dialog.showOpenDialog(operator!, {
      title: 'Import songs',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Songs (ProPresenter .pro or lyrics .txt)', extensions: ['pro', 'txt'] }],
    });
    return r.canceled ? [] : store.importSongs(r.filePaths);
  });
  ipcMain.handle('library:chooseFolder', async () => {
    const r = await dialog.showOpenDialog(operator!, {
      title: 'Choose the Showflow folder (for example a shared Google Drive folder)',
      properties: ['openDirectory', 'createDirectory'],
    });
    if (r.canceled) return null;
    const settings = store.setSettings({ libraryDir: store.resolveChosenFolder(r.filePaths[0]) });
    startWatching();
    return settings;
  });
  ipcMain.handle('library:reveal', () => shell.openPath(store.library().root));

  ipcMain.handle('playlists:get', () => store.getPlaylists());
  ipcMain.handle('playlists:save', (_e, pl: Playlist) => store.savePlaylist(pl));
  ipcMain.handle('playlists:delete', (_e, id: string) => store.deletePlaylist(id));

  ipcMain.handle('presentations:list', () => store.listPresentations());
  ipcMain.handle('presentations:save', (_e, file: string | null, deck: Deck) => store.savePresentation(file, deck));
  ipcMain.handle('presentations:delete', (_e, file: string) => store.deletePresentation(file));

  ipcMain.handle('media:list', () => store.getMedia());
  ipcMain.handle('media:import', async () => {
    const r = await dialog.showOpenDialog(operator!, {
      title: 'Add pictures or videos',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Pictures and videos', extensions: store.MEDIA_EXTENSIONS }],
    });
    return r.canceled ? store.getMedia() : store.addMedia(r.filePaths);
  });
  ipcMain.handle('media:remove', (_e, file: string) => store.removeMedia(file));

  ipcMain.handle('settings:get', () => store.getSettings());
  ipcMain.handle('settings:set', (_e, patch: Partial<AppSettings>) => store.setSettings(patch));
  ipcMain.handle('settings:importConfig', async () => {
    const r = await dialog.showOpenDialog(operator!, {
      title: 'Import a propresenter-lyrics config',
      properties: ['openFile'],
      filters: [{ name: 'Config', extensions: ['yaml', 'yml', 'json'] }],
    });
    return r.canceled ? null : store.importLyricsConfig(r.filePaths[0]);
  });

  ipcMain.handle('displays:list', () => displays());
  ipcMain.handle('windows:status', () => status());
  ipcMain.handle('windows:set', (_e, kind: 'output' | 'stage', open: boolean, target?: ScreenTarget) =>
    setWindow(kind, open, target),
  );

  ipcMain.on('live:publish', (e, state: LiveState) => {
    if (e.sender !== operator?.webContents) return; // only the operator decides what's on screen
    live = state;
    output?.webContents.send('live:state', live);
    stage?.webContents.send('live:state', live);
  });
  ipcMain.handle('live:get', () => live);

  // a clicker or keyboard used while the output or stage window has focus
  ipcMain.on('keys:remote', (_e, key: RemoteKey) => operator?.webContents.send('keys:remote', key));
}

// --------------------------------------------------------------------------- library watching
let stopWatching: (() => void) | null = null;

function startWatching() {
  stopWatching?.();
  stopWatching = store.watchLibrary(() => operator?.webContents.send('library:changed'));
}

function buildMenu() {
  const template: Electron.MenuItemConstructorOptions[] = [
    ...(isMac ? [{ role: 'appMenu' as const }] : []),
    { role: 'fileMenu' },
    { role: 'editMenu' },
    {
      label: 'View',
      submenu: [{ role: 'reload' }, { role: 'toggleDevTools' }, { type: 'separator' }, { role: 'togglefullscreen' }],
    },
    { role: 'windowMenu' },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.whenReady().then(() => {
  handleMediaProtocol();
  registerIpc();
  buildMenu();
  createOperator();
  startWatching();
  screen.on('display-removed', () => {
    // a projector was unplugged: its window would now sit nowhere
    for (const kind of ['output', 'stage'] as const) {
      const win = kind === 'output' ? output : stage;
      if (win && !screen.getDisplayMatching(win.getBounds())) setWindow(kind, false);
    }
    operator?.webContents.send('displays:changed');
  });
  screen.on('display-added', () => operator?.webContents.send('displays:changed'));

  app.on('activate', () => {
    if (!operator) createOperator();
  });
});

app.on('window-all-closed', () => {
  if (!isMac) app.quit();
});
