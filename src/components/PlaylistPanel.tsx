// The playlist (run order) of a service. Works with items of every module.
import { useEffect, useRef, useState } from 'react';
import type { Playlist, PlaylistItem } from '../../shared/types';
import type { ItemDraft, ModuleContext } from '../core/module';
import { contentTypes, itemIcon, itemTitle } from '../core/registry';
import { DRAG_TYPE } from '../core/drag';
import { defaultPlaylistName, uid } from '../api';

interface Props {
  playlists: Playlist[];
  activePlaylistId: string | null;
  selectedItemId: string | null;
  liveItemId: string | null;
  ctx: ModuleContext;
  onSelectPlaylist(id: string | null): void;
  onPlaylistsChange(lists: Playlist[]): void;
  onSelectItem(pl: Playlist, item: PlaylistItem): void;
  onItemMenu(e: { clientX: number; clientY: number }, pl: Playlist, item: PlaylistItem): void;
  onActivateItem(pl: Playlist, item: PlaylistItem): void;
  onAdd(item: ItemDraft): void;
  onCreate(typeId: string): void;
}

export function PlaylistPanel(p: Props) {
  const active = p.playlists.find((x) => x.id === p.activePlaylistId) ?? null;
  const [renaming, setRenaming] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const creatable = contentTypes().filter((t) => t.create);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: MouseEvent) => !menuRef.current?.contains(e.target as Node) && setMenuOpen(false);
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, [menuOpen]);

  const update = (pl: Playlist) => p.onPlaylistsChange(p.playlists.map((x) => (x.id === pl.id ? pl : x)));

  const addPlaylist = () => {
    const pl: Playlist = { id: uid(), name: defaultPlaylistName(), items: [] };
    p.onPlaylistsChange([...p.playlists, pl]);
    p.onSelectPlaylist(pl.id);
    setRenaming(true);
  };

  const removePlaylist = () => {
    if (!active) return;
    const rest = p.playlists.filter((x) => x.id !== active.id);
    p.onPlaylistsChange(rest);
    p.onSelectPlaylist(rest[0]?.id ?? null);
    setConfirmDelete(false);
  };

  const move = (from: number, to: number) => {
    if (!active || from === to || to < 0 || to >= active.items.length) return;
    const items = [...active.items];
    const [it] = items.splice(from, 1);
    items.splice(to, 0, it);
    update({ ...active, items });
  };

  return (
    <section className="panel playlists">
      <div className="panel-head">
        <h2>Playlist</h2>
        <div className="panel-actions">
          {creatable.length > 0 && (
            <div className="menu-wrap" ref={menuRef}>
              <button onClick={() => setMenuOpen((o) => !o)} title="Add something that isn't in a library, e.g. an announcement">
                + Add ▾
              </button>
              {menuOpen && (
                <div className="menu">
                  {creatable.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => {
                        setMenuOpen(false);
                        p.onCreate(t.id);
                      }}
                    >
                      <span className="kind">{t.icon}</span> {t.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          <button onClick={addPlaylist} title="New playlist">
            + New
          </button>
          {active &&
            (confirmDelete ? (
              <>
                <button className="danger" onClick={removePlaylist} title="Moves it to the Trash, for everyone sharing this folder">
                  Delete?
                </button>
                <button onClick={() => setConfirmDelete(false)}>No</button>
              </>
            ) : (
              <button onClick={() => setConfirmDelete(true)} title="Delete this playlist (songs and media stay in the library)">
                Delete
              </button>
            ))}
        </div>
      </div>
      {p.playlists.length > 0 && (
        <div className="playlist-picker">
          {renaming && active ? (
            <input
              autoFocus
              defaultValue={active.name}
              onBlur={(e) => {
                update({ ...active, name: e.target.value.trim() || active.name });
                setRenaming(false);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                if (e.key === 'Escape') setRenaming(false);
              }}
            />
          ) : (
            <>
              <select value={active?.id ?? ''} onChange={(e) => p.onSelectPlaylist(e.target.value || null)}>
                {p.playlists.map((pl) => (
                  <option key={pl.id} value={pl.id}>
                    {pl.name}
                  </option>
                ))}
              </select>
              {active && (
                <button className="mini" onClick={() => setRenaming(true)} title="Rename">
                  ✎
                </button>
              )}
            </>
          )}
        </div>
      )}
      <ul
        className="list playlist-items"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          const data = e.dataTransfer.getData(DRAG_TYPE);
          if (data) {
            try {
              p.onAdd(JSON.parse(data) as ItemDraft);
            } catch {
              // not one of ours
            }
          }
          setDragIndex(null);
        }}
      >
        {active?.items.map((item, i) => (
          <li
            key={item.id}
            className={`${p.selectedItemId === item.id ? 'selected' : ''} ${p.liveItemId === item.id ? 'live' : ''}`}
            draggable
            onDragStart={() => setDragIndex(i)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              if (dragIndex !== null) {
                e.stopPropagation();
                move(dragIndex, i);
                setDragIndex(null);
              }
            }}
            onClick={() => p.onSelectItem(active, item)}
            onDoubleClick={() => p.onActivateItem(active, item)}
            onContextMenu={(e) => {
              e.preventDefault();
              p.onSelectItem(active, item);
              p.onItemMenu(e, active, item);
            }}
            title="Click to see it, double-click to show it, drag to reorder, right-click for more"
          >
            <span className="num">{i + 1}</span>
            <span className="kind">{itemIcon(item)}</span>
            <span className="grow">{itemTitle(item, p.ctx)}</span>
            <button
              className="mini"
              title="Remove from the playlist"
              onClick={(e) => {
                e.stopPropagation();
                update({ ...active, items: active.items.filter((x) => x.id !== item.id) });
              }}
            >
              ×
            </button>
          </li>
        ))}
        {(!active || !active.items.length) && (
          <li className="empty">Add songs with + or drag them here. Pictures and videos can be added from the media bar.</li>
        )}
      </ul>
    </section>
  );
}
