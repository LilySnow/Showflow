// The operator window. This is the core: playlists, what is live, the output
// and stage windows, keys and the shared folder. Everything that can be shown
// (songs, media, announcements, …) comes from modules; see src/modules and
// docs/MODULES.md. The core never needs to know what kind of item it shows.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type {
  AppSettings, DeckFile, DisplayInfo, LiveBackground, LiveState, LiveTimer, MediaItem, Playlist, PlaylistItem,
  RemoteKey, ScreenTarget, SlideLayout, SlideStyle, SongFile, WindowStatus,
} from '../../shared/types';
import { DEFAULT_LYRICS_CONFIG, EMPTY_LIVE } from '../../shared/defaults';
import { api, defaultPlaylistName, uid } from '../api';
import type { ConfirmOptions, Cue, ItemDraft, MenuItem, ModuleActions, ModuleContext } from '../core/module';
import { ConfirmDialog, ContextMenu, type MenuState } from '../core/ContextMenu';
import { contentTypes, getType, itemContent, itemTitle, sameItem, withoutId } from '../core/registry';
import { ModuleBoundary } from '../core/ModuleBoundary';
import { keyAction } from './remoteKeys';
import { TopBar } from '../components/TopBar';
import { PlaylistPanel } from '../components/PlaylistPanel';
import { CueGrid } from '../components/CueGrid';
import { LivePanel } from '../components/LivePanel';
import { BackgroundControls } from '../components/BackgroundControls';
import { SettingsDialog } from '../components/SettingsDialog';

/** What the centre shows: an item, and the playlist it was picked from (if any). */
interface Selection {
  item: ItemDraft;
  playlistId: string | null;
}

/** What is live: an item, which of its cues, and the playlist it came from. */
interface Cursor {
  item: ItemDraft;
  index: number;
  playlistId: string | null;
}

/** The last slide that showed correctly, kept if a module fails afterwards. */
interface LastGood {
  slide: SlideLayout | null;
  next: SlideLayout | null;
  title: string | null;
  section: string | null;
  style: SlideStyle;
}

export function Operator() {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [songs, setSongs] = useState<SongFile[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [decks, setDecks] = useState<DeckFile[]>([]);
  const seenDecks = useRef(new Map<string, DeckFile>());
  const [displays, setDisplays] = useState<DisplayInfo[]>([]);
  const [windows, setWindows] = useState<WindowStatus>({ output: false, stage: false });

  const [selection, setSelection] = useState<Selection | null>(null);
  const [activePlaylistId, setActivePlaylistId] = useState<string | null>(null);
  const [modal, setModal] = useState<ReactNode>(null);
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [confirmState, setConfirmState] = useState<{ options: ConfirmOptions; resolve(ok: boolean): void } | null>(null);
  const closeMenu = useCallback(() => setMenu(null), []);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sideTab, setSideTab] = useState(0);
  const [bottomTab, setBottomTab] = useState(0);

  // live
  const [cursor, setCursor] = useState<Cursor | null>(null);
  const [lastItem, setLastItem] = useState<{ playlistId: string; itemId: string } | null>(null);
  const [background, setBackground] = useState<LiveBackground | null>(null);
  const [textVisible, setTextVisible] = useState(true);
  const [backgroundVisible, setBackgroundVisible] = useState(true);
  const [black, setBlack] = useState(false);
  const [timer, setTimer] = useState<LiveTimer>(EMPTY_LIVE.timer);
  const [message, setMessage] = useState('');
  const lastGood = useRef<LastGood | null>(null);

  const report = useCallback((e: unknown) => setError(e instanceof Error ? e.message : String(e)), []);

  // ------------------------------------------------------------------ loading
  // Every song seen this session. If Google Drive briefly removes a file while
  // syncing it, the playlist and the live slide keep working from this copy.
  const seenSongs = useRef(new Map<string, SongFile>());

  const reloadSongs = useCallback(
    () =>
      api()
        .library.list()
        .then((list) => {
          for (const s of list) seenSongs.current.set(s.file, s);
          setSongs(list);
        }),
    [],
  );

  /** Songs, playlists and media, e.g. after a teammate's change was synced. */
  const reloadLibrary = useCallback(async () => {
    const a = api();
    try {
      const [, lists, mediaList, deckList] = await Promise.all([
        reloadSongs(),
        a.playlists.get(),
        a.media.list(),
        a.presentations.list(),
      ]);
      for (const d of deckList) seenDecks.current.set(d.file, d);
      setDecks(deckList);
      setPlaylists(lists);
      setActivePlaylistId((id) => (id && lists.some((p) => p.id === id) ? id : lists[0]?.id ?? null));
      setMedia(mediaList);
      setError((e) => (e?.startsWith("The Showflow folder can't be found") ? null : e));
    } catch (e) {
      report(e);
    }
  }, [reloadSongs, report]);

  useEffect(() => {
    const a = api();
    void a.settings.get().then(setSettings);
    void reloadLibrary();
    const loadDisplays = () => void a.displays.list().then(setDisplays);
    loadDisplays();
    void a.windows.status().then(setWindows);
    const off1 = a.windows.onStatus(setWindows);
    const off2 = a.displays.onChanged(loadDisplays);
    const off3 = a.library.onChanged(() => void reloadLibrary());
    return () => {
      off1();
      off2();
      off3();
    };
  }, [reloadLibrary]);

  const lyricsConfig = settings?.lyrics ?? DEFAULT_LYRICS_CONFIG;
  const defaultStyle: SlideStyle = useMemo(
    () => ({
      slideSize: [lyricsConfig.slide.width, lyricsConfig.slide.height],
      textColor: lyricsConfig.text_color,
      stroke: lyricsConfig.stroke,
    }),
    [lyricsConfig],
  );

  // ------------------------------------------------------------------ module context
  const songByFile = useMemo(
    () => new Map([...seenSongs.current, ...songs.map((s) => [s.file, s] as const)]),
    [songs],
  );
  const liveRef = useRef<LiveState>(EMPTY_LIVE);
  /** What modules read when making slides (live state as of the last publish). */
  const deckByFile = useMemo(() => new Map([...seenDecks.current, ...decks.map((d) => [d.file, d] as const)]), [decks]);
  const contentCtx: ModuleContext = useMemo(
    () => ({
      library: { songList: songs, songs: songByFile, media, presentations: deckByFile, presentationList: decks },
      lyrics: lyricsConfig,
      live: liveRef.current,
    }),
    [songs, songByFile, media, deckByFile, decks, lyricsConfig],
  );

  /** The newest version of an item: a playlist item may have been edited since it went live. */
  const freshItem = useCallback(
    (item: ItemDraft, playlistId: string | null): ItemDraft => {
      if (!playlistId || !item.id) return item;
      const found = playlists.find((p) => p.id === playlistId)?.items.find((i) => i.id === item.id);
      return found ?? item;
    },
    [playlists],
  );

  // ------------------------------------------------------------------ playlists
  /** Save only the playlists that changed, each to its own file. */
  const persistPlaylists = useCallback(
    (lists: Playlist[]) => {
      const before = new Map(playlists.map((p) => [p.id, p]));
      setPlaylists(lists);
      for (const pl of lists) {
        if (before.get(pl.id) !== pl) api().playlists.save(pl).catch(report);
        before.delete(pl.id);
      }
      for (const id of before.keys()) api().playlists.remove(id).catch(report);
    },
    [playlists, report],
  );

  const addToPlaylist = useCallback(
    (draft: ItemDraft): { playlistId: string; item: PlaylistItem } => {
      let lists = playlists;
      let target = lists.find((p) => p.id === activePlaylistId);
      if (!target) {
        target = { id: uid(), name: defaultPlaylistName(), items: [] };
        lists = [...lists, target];
        setActivePlaylistId(target.id);
      }
      const item = { ...withoutId(draft), id: uid() } as PlaylistItem;
      const updated = { ...target, items: [...target.items, item] };
      persistPlaylists(lists.map((p) => (p.id === updated.id ? updated : p)));
      return { playlistId: updated.id, item };
    },
    [playlists, activePlaylistId, persistPlaylists],
  );

  const updateItem = useCallback(
    (item: PlaylistItem) => {
      const pl = playlists.find((p) => p.items.some((i) => i.id === item.id));
      if (!pl) return;
      persistPlaylists(playlists.map((p) => (p === pl ? { ...p, items: p.items.map((i) => (i.id === item.id ? item : i)) } : p)));
      setSelection((s) => (s?.item.id === item.id ? { ...s, item } : s));
    },
    [playlists, persistPlaylists],
  );

  // ------------------------------------------------------------------ going live
  const setBackgroundFrom = useCallback((bg: NonNullable<Cue['background']>) => {
    setBackground((prev) => ({
      ...bg,
      dim: prev?.dim ?? 0,
      playing: true,
      muted: prev?.muted ?? true,
      loop: prev?.loop ?? true,
      restart: 0,
    }));
    setBackgroundVisible(true);
  }, []);

  /** Put cue `index` of an item live. Returns false if there is no such cue. */
  const showCue = useCallback(
    (item: ItemDraft, index: number, playlistId: string | null): boolean => {
      const r = itemContent(item, contentCtx);
      if (!r.ok) {
        if (!r.missing) report(r.error);
        return false;
      }
      const cue = r.content.cues[index];
      if (!cue) return false;
      setCursor({ item, index, playlistId });
      if (playlistId && item.id) setLastItem({ playlistId, itemId: item.id });
      if (cue.background) setBackgroundFrom(cue.background);
      setTextVisible(true);
      setBlack(false);
      return true;
    },
    [contentCtx, report, setBackgroundFrom],
  );

  /** Start a playlist item at its first cue (or its last, going backwards). */
  const activateItem = useCallback(
    (playlist: Playlist, item: PlaylistItem, fromEnd = false) => {
      setLastItem({ playlistId: playlist.id, itemId: item.id });
      setSelection({ item, playlistId: playlist.id });
      const r = itemContent(item, contentCtx);
      if (r.ok && r.content.cues.length) showCue(item, fromEnd ? r.content.cues.length - 1 : 0, playlist.id);
    },
    [contentCtx, showCue],
  );

  const stepPlaylist = useCallback(
    (dir: 1 | -1) => {
      const pos = cursor?.item.id && cursor.playlistId ? { playlistId: cursor.playlistId, itemId: cursor.item.id } : lastItem;
      if (!pos) return false;
      const pl = playlists.find((p) => p.id === pos.playlistId);
      const k = pl ? pl.items.findIndex((i) => i.id === pos.itemId) : -1;
      const item = pl && k >= 0 ? pl.items[k + dir] : undefined;
      if (!pl || !item) return false;
      activateItem(pl, item, dir === -1);
      return true;
    },
    [cursor, lastItem, playlists, activateItem],
  );

  const next = useCallback(() => {
    if (cursor) {
      const item = freshItem(cursor.item, cursor.playlistId);
      if (showCue(item, cursor.index + 1, cursor.playlistId)) return;
      stepPlaylist(1);
      return;
    }
    if (stepPlaylist(1)) return;
    if (selection) showCue(selection.item, 0, selection.playlistId); // nothing live yet: start the selection
  }, [cursor, freshItem, showCue, stepPlaylist, selection]);

  const prev = useCallback(() => {
    if (cursor && cursor.index > 0) {
      showCue(freshItem(cursor.item, cursor.playlistId), cursor.index - 1, cursor.playlistId);
      return;
    }
    stepPlaylist(-1);
  }, [cursor, freshItem, showCue, stepPlaylist]);

  const clearText = useCallback(() => setTextVisible(false), []);
  const clearBackground = useCallback(() => setBackgroundVisible(false), []);
  const clearAll = useCallback(() => {
    setTextVisible(false);
    setBackgroundVisible(false);
    setBlack(false);
  }, []);
  const toggleBlack = useCallback(() => setBlack((b) => !b), []);

  const runKey = useCallback(
    (key: RemoteKey) => {
      ({ next, prev, black: toggleBlack, clearText, clearBackground, clearAll })[key]();
    },
    [next, prev, toggleBlack, clearText, clearBackground, clearAll],
  );

  // keyboard in this window, and keys passed on from the output / stage windows
  const dialogOpen = !!modal || settingsOpen || !!confirmState || !!menu;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (dialogOpen) return;
      if (t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return;
      const action = keyAction(e);
      if (!action) return;
      e.preventDefault();
      runKey(action);
    };
    window.addEventListener('keydown', onKey);
    const off = api().keys.onRemote(runKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      off();
    };
  }, [runKey, dialogOpen]);

  // ------------------------------------------------------------------ publish
  const live: LiveState = useMemo(() => {
    let good: LastGood | null = null;
    if (cursor) {
      const item = freshItem(cursor.item, cursor.playlistId);
      const r = itemContent(item, contentCtx);
      if (r.ok) {
        const cue = r.content.cues[cursor.index];
        let nextText = r.content.cues[cursor.index + 1]?.text ?? null;
        if (!r.content.cues[cursor.index + 1] && cursor.playlistId && item.id) {
          // the first slide of the next playlist item
          const pl = playlists.find((p) => p.id === cursor.playlistId);
          const k = pl?.items.findIndex((i) => i.id === item.id) ?? -1;
          const after = pl && k >= 0 ? pl.items[k + 1] : undefined;
          const ar = after ? itemContent(after, contentCtx) : null;
          nextText = ar?.ok ? ar.content.cues[0]?.text ?? null : null;
        }
        good = {
          slide: cue?.text ?? null,
          next: nextText,
          title: r.content.title,
          section: cue?.group?.name ?? cue?.label ?? null,
          style: r.content.style ?? defaultStyle,
        };
      } else {
        // the module failed or the file is briefly gone: keep what is on screen
        good = lastGood.current;
      }
    }
    return {
      slide: good?.slide ?? null,
      slideKey: cursor && good?.slide ? `${cursor.playlistId ?? ''}:${cursor.item.id ?? JSON.stringify(withoutId(cursor.item))}#${cursor.index}` : null,
      next: good?.next ?? null,
      songTitle: good?.title ?? null,
      sectionName: good?.section ?? null,
      style: good?.style ?? defaultStyle,
      background,
      textVisible,
      backgroundVisible,
      black,
      timer,
      message,
      transitionMs: settings?.transitionMs ?? 300,
    };
  }, [cursor, freshItem, contentCtx, playlists, defaultStyle, background, textVisible, backgroundVisible, black, timer, message, settings]);

  useEffect(() => {
    liveRef.current = live;
    if (cursor) lastGood.current = { slide: live.slide, next: live.next, title: live.songTitle, section: live.sectionName, style: live.style };
    api().live.publish(live);
  }, [live, cursor]);

  // ------------------------------------------------------------------ module actions
  const panelCtx: ModuleContext = useMemo(() => ({ ...contentCtx, live }), [contentCtx, live]);

  const actions: ModuleActions = useMemo(
    () => ({
      openMenu: (at, items) => setMenu({ x: at.clientX, y: at.clientY, items }),
      confirm: (options) => new Promise<boolean>((resolve) => setConfirmState({ options, resolve })),
      select: (item) => setSelection(item ? { item, playlistId: null } : null),
      show: (item, cue = 0) => {
        setSelection({ item, playlistId: null });
        showCue(item, cue, null);
      },
      showBackground: (bg) => {
        setBackgroundFrom(bg);
        setBlack(false);
      },
      addToPlaylist: (item) => void addToPlaylist(item),
      updateItem,
      openModal: (content) => setModal(content),
      closeModal: () => setModal(null),
      reloadLibrary,
      report,
    }),
    [showCue, setBackgroundFrom, addToPlaylist, updateItem, reloadLibrary, report],
  );

  /** "+ Add ▾ → Announcement": a new item from a module, through its editor if it has one. */
  const createItem = useCallback(
    (typeId: string) => {
      const type = getType(typeId);
      if (!type?.create) return;
      let draft: ItemDraft;
      try {
        draft = type.create() as ItemDraft;
      } catch (e) {
        report(e);
        return;
      }
      const add = (d: ItemDraft) => {
        const { playlistId, item } = addToPlaylist(d);
        setSelection({ item, playlistId });
      };
      if (!type.Editor) {
        add(draft);
        return;
      }
      const Editor = type.Editor;
      setModal(
        <ModuleBoundary module={type.label}>
          <Editor
            item={draft}
            ctx={panelCtx}
            onCancel={() => setModal(null)}
            onSave={(d) => {
              add(d as ItemDraft);
              setModal(null);
            }}
          />
        </ModuleBoundary>,
      );
    },
    [addToPlaylist, panelCtx, report],
  );

  const setScreen = useCallback(
    (kind: 'output' | 'stage', open: boolean, target?: ScreenTarget) => {
      api().windows.set(kind, open, target).then(() => api().settings.get().then(setSettings)).catch(report);
    },
    [report],
  );

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      api().settings.set(patch).then(setSettings).catch(report);
    },
    [report],
  );

  const chooseFolder = () =>
    api()
      .library.chooseFolder()
      .then((s) => {
        if (s) {
          setSettings(s);
          setSelection(null);
          setCursor(null);
          seenSongs.current.clear();
          seenDecks.current.clear();
          void reloadLibrary();
        }
      })
      .catch(report);

  // ------------------------------------------------------------------ render
  const selected = selection ? freshItem(selection.item, selection.playlistId) : null;
  const selectedResult = selected ? itemContent(selected, contentCtx) : null;
  const liveItem = cursor ? freshItem(cursor.item, cursor.playlistId) : null;
  const liveIndex =
    cursor && selected && (selected.id && cursor.item.id ? selected.id === cursor.item.id : sameItem(selected, liveItem))
      ? cursor.index
      : null;
  const selectedType = selected ? getType(selected.type) : undefined;
  const ItemActions = selectedType?.ItemActions;

  const sidePanels = contentTypes().filter((t) => t.library?.place === 'sidebar');
  const bottomPanels = contentTypes().filter((t) => t.library?.place === 'bottom');
  const side = sidePanels[Math.min(sideTab, sidePanels.length - 1)];
  const bottom = bottomPanels[Math.min(bottomTab, bottomPanels.length - 1)];
  const folderName = settings?.libraryDir.split(/[\\/]/).filter(Boolean).pop() ?? '';

  return (
    <div className="op-root">
      <TopBar
        settings={settings}
        displays={displays}
        windows={windows}
        onScreen={setScreen}
        onSettings={() => setSettingsOpen(true)}
        live={live}
        onClearText={clearText}
        onClearBackground={clearBackground}
        onClearAll={clearAll}
        onBlack={toggleBlack}
      />
      {error && (
        <div className="op-error" onClick={() => setError(null)}>
          {error} <span>(click to close)</span>
        </div>
      )}
      <div className="op-main">
        <aside className="op-side">
          <PlaylistPanel
            playlists={playlists}
            activePlaylistId={activePlaylistId}
            selectedItemId={selection?.playlistId ? selection.item.id ?? null : null}
            liveItemId={cursor?.item.id ?? lastItem?.itemId ?? null}
            ctx={panelCtx}
            onSelectPlaylist={setActivePlaylistId}
            onPlaylistsChange={persistPlaylists}
            onSelectItem={(pl, item) => setSelection({ item, playlistId: pl.id })}
            onItemMenu={(e, pl, item) =>
              setMenu({
                x: e.clientX,
                y: e.clientY,
                items: [
                  { label: 'Show', onClick: () => activateItem(pl, item) },
                  { label: 'Open', onClick: () => setSelection({ item, playlistId: pl.id }) },
                  null,
                  {
                    label: 'Remove from playlist',
                    onClick: () => persistPlaylists(playlists.map((p) => (p.id === pl.id ? { ...p, items: p.items.filter((i) => i.id !== item.id) } : p))),
                  },
                ],
              })
            }
            onActivateItem={activateItem}
            onAdd={(d) => void addToPlaylist(d)}
            onCreate={createItem}
          />
          <section className="panel library">
            {sidePanels.length > 1 && (
              <div className="tabs">
                {sidePanels.map((t, i) => (
                  <button key={t.id} className={t === side ? 'active' : ''} onClick={() => setSideTab(i)}>
                    {t.library!.label}
                  </button>
                ))}
              </div>
            )}
            {side?.library && (
              <ModuleBoundary module={side.label}>
                <side.library.Panel ctx={panelCtx} actions={actions} />
              </ModuleBoundary>
            )}
            <div className="folder-line" title={settings?.libraryDir}>
              <span className="grow">📁 {folderName}</span>
              <button className="link" onClick={chooseFolder} title="Choose the Showflow folder, e.g. a shared Google Drive folder">
                Change…
              </button>
              <button className="link" onClick={() => void api().library.reveal()}>
                Open
              </button>
            </div>
          </section>
        </aside>
        <CueGrid
          result={selectedResult}
          fallbackTitle={selected ? itemTitle(selected, contentCtx) : ''}
          defaultStyle={defaultStyle}
          liveIndex={liveIndex}
          textVisible={textVisible && !black}
          activePlaylistName={playlists.find((p) => p.id === activePlaylistId)?.name ?? null}
          canAddToPlaylist={!!selection && !selection.playlistId}
          onAddToPlaylist={() => selection && void addToPlaylist(selection.item)}
          onShow={(i) => selection && selected && showCue(selected, i, selection.playlistId)}
          onCueMenu={(e, i) => {
            if (!selection || !selected) return;
            let extra: (MenuItem | null)[] = [];
            try {
              extra = selectedType?.cueMenu?.(selected, i, { ctx: panelCtx, actions, inPlaylist: !!selection.playlistId }) ?? [];
            } catch (err) {
              console.error(`[${selected.type}] cueMenu failed`, err);
            }
            setMenu({
              x: e.clientX,
              y: e.clientY,
              items: [{ label: 'Show', onClick: () => showCue(selected, i, selection.playlistId) }, ...(extra.length ? [null, ...extra] : [])],
            });
          }}
          actions={
            ItemActions && selected ? (
              <ModuleBoundary module={selectedType!.label}>
                <ItemActions item={selected} inPlaylist={!!selection?.playlistId} ctx={panelCtx} actions={actions} />
              </ModuleBoundary>
            ) : undefined
          }
        />
        <LivePanel
          live={live}
          timer={timer}
          onTimer={setTimer}
          message={message}
          onMessage={setMessage}
          onPrev={prev}
          onNext={next}
        />
      </div>
      <footer className="op-media">
        <BackgroundControls background={background} backgroundVisible={backgroundVisible} onChange={setBackground} />
        <div className="bottom-panels">
          {bottomPanels.length > 1 && (
            <div className="tabs">
              {bottomPanels.map((t, i) => (
                <button key={t.id} className={t === bottom ? 'active' : ''} onClick={() => setBottomTab(i)}>
                  {t.library!.label}
                </button>
              ))}
            </div>
          )}
          {bottom?.library && (
            <ModuleBoundary module={bottom.label}>
              <bottom.library.Panel ctx={panelCtx} actions={actions} />
            </ModuleBoundary>
          )}
        </div>
      </footer>

      {modal}
      {menu && <ContextMenu menu={menu} onClose={closeMenu} />}
      {confirmState && (
        <ConfirmDialog
          options={confirmState.options}
          onAnswer={(ok) => {
            confirmState.resolve(ok);
            setConfirmState(null);
          }}
        />
      )}
      {settingsOpen && settings && (
        <SettingsDialog
          settings={settings}
          onChange={updateSettings}
          onImportConfig={() =>
            api()
              .settings.importConfig()
              .then((s) => s && setSettings(s))
              .catch(report)
          }
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
