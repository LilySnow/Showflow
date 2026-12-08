// Everything Showflow keeps on disk.
//
// The library folder is meant to be shared by the team, e.g. on Google Drive:
//   <library>/Songs/      lyrics as .txt (same format as propresenter-lyrics)
//   <library>/Playlists/  one .json file per playlist
//   <library>/Media/      pictures and videos
//   <library>/Presentations/  slides made in Showflow's editor, one .json each
// Each computer keeps its own settings (screens, look) in the app's data folder.
//
// Files are written one at a time and never as a whole list, so two people
// editing different songs or playlists at once don't overwrite each other.
import { app, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import YAML from 'yaml';
import { readProFile } from './pro-file';
import type {
  AppSettings, Box, Deck, DeckBackground, DeckFile, DeckSlide, MediaItem, MediaKind, Playlist, PlaylistItem, RGB, RichBox, SongFile,
} from '../shared/types';
import { DEFAULT_LYRICS_CONFIG, deepMerge } from '../shared/defaults';

const dataDir = () => app.getPath('userData');

function readJson<T>(file: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(path.join(dataDir(), file), 'utf8')) as T;
  } catch {
    return fallback;
  }
}

function writeJson(file: string, value: unknown) {
  const target = path.join(dataDir(), file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const tmp = target + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2), 'utf8');
  fs.renameSync(tmp, target); // never leave a half-written file behind
}

export const newId = () => crypto.randomUUID();

// --------------------------------------------------------------------------- settings
function defaultSettings(): AppSettings {
  return {
    libraryDir: defaultLibrary(),
    outputTarget: 'window',
    stageTarget: 'window',
    transitionMs: 300,
    lyrics: DEFAULT_LYRICS_CONFIG,
  };
}

let settingsCache: AppSettings | null = null;

export function getSettings(): AppSettings {
  if (!settingsCache) settingsCache = deepMerge(defaultSettings(), readJson('settings.json', {}));
  return settingsCache;
}

export function setSettings(patch: Partial<AppSettings>): AppSettings {
  const next = { ...getSettings(), ...patch };
  if (patch.lyrics) next.lyrics = deepMerge(DEFAULT_LYRICS_CONFIG, patch.lyrics);
  settingsCache = next;
  writeJson('settings.json', next);
  return next;
}

/** Read a propresenter-lyrics config.yaml / .json into the lyrics settings. */
export function importLyricsConfig(file: string): AppSettings {
  const raw = fs.readFileSync(file, 'utf8');
  const parsed = file.endsWith('.json') ? JSON.parse(raw) : YAML.parse(raw);
  const lyrics = deepMerge(getSettings().lyrics, parsed ?? {});
  return setSettings({ lyrics });
}

// --------------------------------------------------------------------------- library folder
export const defaultLibrary = () => path.join(app.getPath('documents'), 'Showflow');

/**
 * The library folder and its three subfolders. The default folder is created
 * (with two example songs) on first use. A chosen folder that has gone missing,
 * for example because Google Drive isn't running, is reported instead of being
 * silently recreated as an empty local folder.
 */
export function library() {
  const root = getSettings().libraryDir;
  const isDefault = path.resolve(root) === path.resolve(defaultLibrary());
  if (!fs.existsSync(root)) {
    if (!isDefault) {
      throw new Error(
        `The Showflow folder can't be found: ${root}. If it's on Google Drive, check that Google Drive is running, or choose the folder again (Songs → Folder…).`,
      );
    }
    fs.mkdirSync(root, { recursive: true });
  }
  const dirs = {
    root,
    songs: path.join(root, 'Songs'),
    playlists: path.join(root, 'Playlists'),
    media: path.join(root, 'Media'),
    presentations: path.join(root, 'Presentations'),
  };
  const seed = isDefault && !fs.existsSync(dirs.songs);
  for (const d of [dirs.songs, dirs.playlists, dirs.media, dirs.presentations]) fs.mkdirSync(d, { recursive: true });
  if (seed) {
    for (const [name, text] of Object.entries(EXAMPLE_SONGS)) {
      fs.writeFileSync(path.join(dirs.songs, name), text, 'utf8');
    }
  }
  return dirs;
}

/**
 * The folder the user picked. Picking the Songs folder itself (common when
 * coming from propresenter-lyrics) means its parent is the library.
 */
export function resolveChosenFolder(picked: string): string {
  const hasSongsChild = fs.existsSync(path.join(picked, 'Songs'));
  if (!hasSongsChild && path.basename(picked).toLowerCase() === 'songs') return path.dirname(picked);
  return picked;
}

/** Write via a temporary file, so a reader (or Google Drive) never sees half a file. */
function writeAtomic(target: string, data: string) {
  const tmp = path.join(path.dirname(target), `.${path.basename(target)}.${process.pid}.tmp`);
  fs.writeFileSync(tmp, data, 'utf8');
  fs.renameSync(tmp, target);
}

// --------------------------------------------------------------------------- songs
const TITLE_SECTION = /^\s*[[【]\s*(title|标题|標題|歌名)\s*[\]】]\s*$/i;
const TITLE_LINE = /^\s*(?:@title|title\s*[:：]|标题\s*[:：])\s*(.+?)\s*$/i;

/** The song title, read the same way as propresenter-lyrics does. */
export function titleOf(text: string, file: string): string {
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    if (TITLE_SECTION.test(lines[i])) {
      const t = lines.slice(i + 1).find((l) => l.trim());
      if (t && !/^\s*[[【]/.test(t)) return t.trim();
    }
  }
  for (const l of lines) {
    const m = TITLE_LINE.exec(l);
    if (m) return m[1];
  }
  return path.basename(file, path.extname(file));
}

/** Only plain file names inside the library folder are accepted. */
/** Song files: lyrics (.txt) and ProPresenter presentations (.pro). */
const songKind = (file: string): SongFile['kind'] | null => {
  const ext = path.extname(file).toLowerCase();
  return ext === '.txt' ? 'txt' : ext === '.pro' ? 'pro' : null;
};

/** Only plain file names inside the Songs folder are accepted. */
function songPath(file: string, kinds: SongFile['kind'][] = ['txt', 'pro']): string {
  const name = path.basename(file);
  const kind = songKind(name);
  if (name !== file || !kind || !kinds.includes(kind)) throw new Error('Bad song file name');
  return path.join(library().songs, name);
}

// .pro files are only read again when they change
const proCache = new Map<string, { mtime: number; size: number; result: Pick<SongFile, 'title' | 'text' | 'pro' | 'error'> }>();

function readPro(full: string, file: string, st: fs.Stats): Pick<SongFile, 'title' | 'text' | 'pro' | 'error'> {
  const hit = proCache.get(full);
  if (hit && hit.mtime === st.mtimeMs && hit.size === st.size) return hit.result;
  const fallback = path.basename(file, path.extname(file));
  let result: Pick<SongFile, 'title' | 'text' | 'pro' | 'error'>;
  try {
    const { song, text } = readProFile(fs.readFileSync(full), fallback);
    result = { title: song.title, text, pro: song };
  } catch (e) {
    result = { title: fallback, text: '', error: `Couldn't read this ProPresenter file: ${e instanceof Error ? e.message : String(e)}` };
  }
  proCache.set(full, { mtime: st.mtimeMs, size: st.size, result });
  return result;
}

export function listSongs(): SongFile[] {
  const dir = library().songs;
  const out: SongFile[] = [];
  for (const file of fs.readdirSync(dir)) {
    const kind = songKind(file);
    if (!kind || file.startsWith('.')) continue;
    try {
      const full = path.join(dir, file);
      const st = fs.statSync(full);
      if (kind === 'pro') {
        out.push({ file, kind, mtime: st.mtimeMs, ...readPro(full, file, st) });
      } else {
        const text = fs.readFileSync(full, 'utf8');
        out.push({ file, kind, text, title: titleOf(text, file), mtime: st.mtimeMs });
      }
    } catch {
      // being synced right now: it will be read on the next change
    }
  }
  return out.sort((a, b) => a.title.localeCompare(b.title));
}

function safeFileName(title: string): string {
  const base = title.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim();
  return (base || 'Untitled').slice(0, 80);
}

function uniqueFile(dir: string, base: string, ext: string): string {
  let name = `${base}${ext}`;
  for (let i = 2; fs.existsSync(path.join(dir, name)); i++) name = `${base} ${i}${ext}`;
  return name;
}

/** Save a song. A new song (file = null) gets a file name from its title. */
export function saveSong(file: string | null, text: string): string {
  const name = file ?? uniqueFile(library().songs, safeFileName(titleOf(text, 'Untitled.txt')), '.txt');
  writeAtomic(songPath(name, ['txt']), text); // .pro files are made elsewhere and never written here
  return name;
}

export async function deleteSong(file: string) {
  await shell.trashItem(songPath(file)); // to the Trash, so it can be recovered
}

/** Copy .txt files from elsewhere into the library. */
/** Copy song files (.txt or .pro) from elsewhere into the Songs folder, unchanged. */
export function importSongs(paths: string[]): string[] {
  const dir = library().songs;
  const names: string[] = [];
  for (const p of paths) {
    const ext = path.extname(p).toLowerCase();
    if (!songKind(p)) continue;
    const name = uniqueFile(dir, safeFileName(path.basename(p, path.extname(p))), ext);
    const tmp = path.join(dir, `.${name}.${process.pid}.tmp`);
    fs.copyFileSync(p, tmp);
    fs.renameSync(tmp, path.join(dir, name));
    names.push(name);
  }
  return names;
}

// --------------------------------------------------------------------------- playlists
interface PlaylistFile {
  file: string;
  mtime: number;
  playlist: Playlist;
}

function readPlaylistFiles(): PlaylistFile[] {
  const dir = library().playlists;
  const out: PlaylistFile[] = [];
  for (const file of fs.readdirSync(dir)) {
    if (!file.toLowerCase().endsWith('.json') || file.startsWith('.')) continue;
    try {
      const full = path.join(dir, file);
      const data = JSON.parse(fs.readFileSync(full, 'utf8'));
      if (typeof data?.id !== 'string' || !Array.isArray(data.items)) continue;
      const playlist: Playlist = {
        id: data.id,
        name: typeof data.name === 'string' ? data.name : path.basename(file, '.json'),
        items: data.items.filter((i: PlaylistItem) => i && typeof i.id === 'string'),
      };
      out.push({ file, mtime: fs.statSync(full).mtimeMs, playlist });
    } catch {
      // half-synced or not a playlist: skip it
    }
  }
  return out;
}

/**
 * All playlists. If Google Drive made a conflict copy ("Service (1).json") of
 * the same playlist, the most recently changed one wins.
 */
export function getPlaylists(): Playlist[] {
  const byId = new Map<string, PlaylistFile>();
  for (const pf of readPlaylistFiles()) {
    const seen = byId.get(pf.playlist.id);
    if (!seen || pf.mtime > seen.mtime) byId.set(pf.playlist.id, pf);
  }
  return [...byId.values()]
    .sort((a, b) => a.playlist.name.localeCompare(b.playlist.name, undefined, { numeric: true }))
    .map((pf) => pf.playlist);
}

/** Save one playlist; renaming it renames its file. */
export function savePlaylist(pl: Playlist) {
  const dir = library().playlists;
  const files = readPlaylistFiles();
  const mine = files.filter((f) => f.playlist.id === pl.id);
  const wanted = `${safeFileName(pl.name)}.json`;
  const takenByOther = files.some((f) => f.file === wanted && f.playlist.id !== pl.id);
  // keep the current file name unless the playlist was renamed; two playlists
  // with the same name get "Name 2.json"
  const target =
    mine.find((f) => f.file === wanted)?.file ??
    (takenByOther ? mine[0]?.file ?? uniqueFile(dir, safeFileName(pl.name), '.json') : wanted);
  const data = JSON.stringify({ id: pl.id, name: pl.name, items: pl.items }, null, 2) + '\n';
  const full = path.join(dir, target);
  // unchanged playlists aren't rewritten, so Google Drive has nothing to sync
  if (!fs.existsSync(full) || fs.readFileSync(full, 'utf8') !== data) writeAtomic(full, data);
  for (const f of mine) if (f.file !== target) fs.rmSync(path.join(dir, f.file), { force: true });
}

/** Move a playlist to the Trash (Google Drive keeps it in its own Trash too). */
export async function deletePlaylist(id: string) {
  const dir = library().playlists;
  for (const f of readPlaylistFiles()) {
    if (f.playlist.id === id) await shell.trashItem(path.join(dir, f.file));
  }
}

// --------------------------------------------------------------------------- media
const IMAGE_EXT = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.avif'];
const VIDEO_EXT = ['.mp4', '.m4v', '.mov', '.webm', '.ogv'];
export const MEDIA_EXTENSIONS = [...IMAGE_EXT, ...VIDEO_EXT].map((e) => e.slice(1));

export function mediaKind(file: string): MediaKind | null {
  const ext = path.extname(file).toLowerCase();
  if (IMAGE_EXT.includes(ext)) return 'image';
  if (VIDEO_EXT.includes(ext)) return 'video';
  return null;
}

/** Path of a media file, or null if the name isn't a plain file in the Media folder. */
export function mediaPath(file: string): string | null {
  if (!file || path.basename(file) !== file || file.startsWith('.') || !mediaKind(file)) return null;
  return path.join(library().media, file);
}

/** Every picture and video in the Media folder. The file name is its id. */
export function getMedia(): MediaItem[] {
  return fs
    .readdirSync(library().media)
    .filter((f) => !f.startsWith('.') && mediaKind(f))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    .map((f) => ({ id: f, name: f, file: f, kind: mediaKind(f)! }));
}

/** Copy pictures and videos into the shared Media folder. */
export async function addMedia(paths: string[]): Promise<MediaItem[]> {
  const dir = library().media;
  for (const p of paths) {
    if (!mediaKind(p)) continue;
    const ext = path.extname(p);
    const base = path.basename(p, ext);
    const same = path.join(dir, path.basename(p));
    // the same file added twice: keep one copy
    if (fs.existsSync(same) && fs.statSync(same).size === fs.statSync(p).size) continue;
    if (path.resolve(path.dirname(p)) === path.resolve(dir)) continue;
    const name = uniqueFile(dir, safeFileName(base), ext.toLowerCase());
    const tmp = path.join(dir, `.${name}.${process.pid}.tmp`);
    await fs.promises.copyFile(p, tmp);
    await fs.promises.rename(tmp, path.join(dir, name));
  }
  return getMedia();
}

/** Move a media file to the Trash: it disappears for the whole team. */
export async function removeMedia(file: string): Promise<MediaItem[]> {
  const p = mediaPath(file);
  if (p && fs.existsSync(p)) await shell.trashItem(p);
  return getMedia();
}

// --------------------------------------------------------------------------- presentations
const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const rgb = (v: unknown, d: RGB): RGB =>
  Array.isArray(v) && v.length >= 3 ? (v.slice(0, 3).map((x) => Math.max(0, Math.min(255, num(x, 0)))) as RGB) : d;

/**
 * Check a presentation read from a file (a person or another version may have
 * written it) and fill in anything missing, so the rest of Showflow can trust it.
 */
export function normalizeDeck(raw: unknown, fallbackTitle: string): Deck {
  const d = (raw ?? {}) as Record<string, unknown>;
  if (!Array.isArray(d.slides)) throw new Error('not a Showflow presentation (no slides)');
  const size = Array.isArray(d.size) ? [num(d.size[0], 1920), num(d.size[1], 1080)] : [1920, 1080];
  const slides: DeckSlide[] = (d.slides as Record<string, unknown>[]).map((s, i) => {
    const bg = s?.background as Record<string, unknown> | null | undefined;
    const background: DeckBackground | null =
      bg?.kind === 'color' ? { kind: 'color', color: rgb(bg.color, [0, 0, 0]) } :
      bg?.kind === 'media' && typeof bg.file === 'string' ? { kind: 'media', file: bg.file } : null;
    const group = s?.group as Record<string, unknown> | undefined;
    const boxes: RichBox[] = (Array.isArray(s?.boxes) ? (s.boxes as Record<string, unknown>[]) : []).map((b, k) => ({
      id: typeof b?.id === 'string' ? b.id : `b${i}-${k}`,
      bounds: (Array.isArray(b?.bounds) ? [0, 1, 2, 3].map((j) => num((b.bounds as unknown[])[j], 0)) : [0, 0, size[0], size[1]]) as Box,
      valign: b?.valign === 'top' || b?.valign === 'bottom' ? b.valign : 'middle',
      role: b?.role === 'title' ? 'title' : undefined,
      paragraphs: (Array.isArray(b?.paragraphs) ? (b.paragraphs as Record<string, unknown>[]) : []).map((p) => ({
        align: p?.align === 'left' || p?.align === 'right' || p?.align === 'justify' ? p.align : 'center',
        runs: (Array.isArray(p?.runs) ? (p.runs as Record<string, unknown>[]) : []).map((r) => {
          const st = (r?.stroke ?? {}) as Record<string, unknown>;
          return {
            text: String(r?.text ?? ''),
            font: typeof r?.font === 'string' && r.font ? r.font : 'HelveticaNeue',
            size: Math.max(1, num(r?.size, 72)),
            color: rgb(r?.color, [255, 255, 255]),
            bold: r?.bold === true,
            italic: r?.italic === true,
            stroke: { width: Math.max(0, num(st.width, 0)), color: rgb(st.color, [0, 0, 0]) },
          };
        }),
      })),
    }));
    return {
      id: typeof s?.id === 'string' ? s.id : `s${i}`,
      group: group && typeof group.name === 'string' ? { name: group.name, color: Array.isArray(group.color) ? (group.color.slice(0, 3).map((x) => Math.max(0, Math.min(1, num(x, 0.4)))) as RGB) : [0.4, 0.4, 0.4] } : undefined,
      background,
      boxes,
    };
  });
  return {
    version: 1,
    id: typeof d.id === 'string' ? d.id : newId(),
    title: typeof d.title === 'string' && d.title.trim() ? d.title : fallbackTitle,
    size: size as [number, number],
    slides,
    copiedFrom: typeof d.copiedFrom === 'string' ? d.copiedFrom : undefined,
  };
}

/** Only plain .json file names inside the Presentations folder. */
function deckPath(file: string): string {
  const name = path.basename(file);
  if (name !== file || !name.toLowerCase().endsWith('.json') || name.startsWith('.')) throw new Error('Bad presentation file name');
  return path.join(library().presentations, name);
}

export function listPresentations(): DeckFile[] {
  const dir = library().presentations;
  const out: DeckFile[] = [];
  for (const file of fs.readdirSync(dir)) {
    if (!file.toLowerCase().endsWith('.json') || file.startsWith('.')) continue;
    const full = path.join(dir, file);
    try {
      const mtime = fs.statSync(full).mtimeMs;
      try {
        out.push({ file, mtime, deck: normalizeDeck(JSON.parse(fs.readFileSync(full, 'utf8')), path.basename(file, '.json')) });
      } catch (e) {
        out.push({ file, mtime, deck: null, error: `Couldn't read this presentation: ${e instanceof Error ? e.message : String(e)}` });
      }
    } catch {
      // being synced right now
    }
  }
  return out.sort((a, b) => (a.deck?.title ?? a.file).localeCompare(b.deck?.title ?? b.file, undefined, { numeric: true }));
}

/** Save a presentation; a new one (file = null) gets a file name from its title. */
export function savePresentation(file: string | null, deck: Deck): string {
  const clean = normalizeDeck(deck, deck.title || 'Untitled');
  const name = file ?? uniqueFile(library().presentations, safeFileName(clean.title), '.json');
  writeAtomic(deckPath(name), JSON.stringify(clean, null, 2) + '\n');
  return name;
}

export async function deletePresentation(file: string) {
  await shell.trashItem(deckPath(file));
}

// --------------------------------------------------------------------------- watching
/**
 * Tell the app when anything in the library changes, e.g. because Google
 * Drive synced a teammate's edit. Changes are bundled: one call per quiet
 * moment, not one per file. Also notices when a missing folder comes back.
 */
export function watchLibrary(onChange: () => void): () => void {
  let watcher: fs.FSWatcher | null = null;
  let timer: NodeJS.Timeout | null = null;
  let retry: NodeJS.Timeout | null = null;
  let stopped = false;

  const fire = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(onChange, 700);
  };
  const start = () => {
    if (stopped) return;
    try {
      const root = library().root;
      watcher = fs.watch(root, { recursive: true }, (_event, name) => {
        const n = String(name ?? '');
        if (n && path.basename(n).startsWith('.')) return; // our own temp files, Drive's hidden files
        fire();
      });
      watcher.on('error', () => {
        watcher?.close();
        watcher = null;
        retry = setTimeout(start, 5000); // e.g. the Drive folder went away for a moment
        fire();
      });
    } catch {
      retry = setTimeout(start, 5000);
    }
  };
  start();

  // Safety net: file-change notifications can be missed (cloud folders, some
  // Linux setups), so also compare names, sizes and times every few seconds.
  let lastSignature = '';
  const signature = () => {
    try {
      const dirs = library();
      return [dirs.songs, dirs.playlists, dirs.media, dirs.presentations]
        .map((d) =>
          fs
            .readdirSync(d)
            .filter((f) => !f.startsWith('.'))
            .map((f) => {
              const st = fs.statSync(path.join(d, f), { throwIfNoEntry: false });
              return st ? `${f}:${st.size}:${st.mtimeMs}` : f;
            })
            .sort()
            .join('|'),
        )
        .join('#');
    } catch {
      return 'missing';
    }
  };
  lastSignature = signature();
  const poll = setInterval(() => {
    const now = signature();
    if (now !== lastSignature) {
      lastSignature = now;
      fire();
    }
  }, 3000);

  return () => {
    stopped = true;
    watcher?.close();
    clearInterval(poll);
    if (timer) clearTimeout(timer);
    if (retry) clearTimeout(retry);
  };
}


// --------------------------------------------------------------------------- examples
// Written for Showflow (the hymn text is from 1779 and in the public domain).
const EXAMPLE_SONGS: Record<string, string> = {
  'Amazing Grace.txt': `[Title]
Amazing Grace

[Verse 1]
Amazing grace! How sweet the sound // That saved a wretch like me!
I once was lost, but now am found // Was blind, but now I see.

[Verse 2]
'Twas grace that taught my heart to fear // And grace my fears relieved
How precious did that grace appear // The hour I first believed

[Verse 3]
Through many dangers, toils and snares // I have already come
'Tis grace hath brought me safe thus far // And grace will lead me home

[Order] V1 V2 V3 V1
`,
  'Showflow demo (bilingual).txt': `[Title]
Showflow demo 演示

[Verse 1]
主啊我们来到祢面前 | Heer, wij komen voor uw aangezicht
祢的光照亮我们 | Uw licht schijnt over ons

[Chorus]
我们要赞美祢 | Wij zullen U loven
Wij zingen voor U | 我们向祢歌唱
//
一同举起双手 | Samen heffen wij de handen
//

[Order] V1 C V1 C
`,
};
