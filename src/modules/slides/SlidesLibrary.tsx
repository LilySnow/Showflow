// The Slides tab in the sidebar: the presentations in the shared folder.
import { useMemo, useState } from 'react';
import type { LibraryPanelProps } from '../../core/module';
import { DRAG_TYPE } from '../../core/drag';
import { newDeck } from './deck';
import { openDeckEditor } from './open';
import { presentationMenu } from './actions';

export function SlidesLibrary({ ctx, actions }: LibraryPanelProps) {
  const [query, setQuery] = useState('');
  const list = ctx.library.presentationList;
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((d) => (d.deck?.title ?? d.file).toLowerCase().includes(q));
  }, [list, query]);

  const edit = (file: string) => {
    const f = ctx.library.presentations.get(file);
    if (f?.deck) openDeckEditor({ file, deck: f.deck, ctx, actions });
  };

  return (
    <>
      <div className="panel-head">
        <h2>Slides</h2>
        <div className="panel-actions">
          <button
            title="Make a new presentation"
            onClick={() =>
              openDeckEditor({
                file: null,
                deck: newDeck(ctx.lyrics),
                ctx,
                actions,
                onSaved: (file) => actions.select({ type: 'slides', file }),
              })
            }
          >
            + New
          </button>
        </div>
      </div>
      <input className="search" type="search" placeholder="Search presentations" value={query} onChange={(e) => setQuery(e.target.value)} />
      <ul className="list">
        {filtered.map((d) => (
          <li
            key={d.file}
            onClick={() => actions.select({ type: 'slides', file: d.file })}
            onDoubleClick={() => edit(d.file)}
            onContextMenu={(e) => {
              e.preventDefault();
              actions.select({ type: 'slides', file: d.file });
              presentationMenu(e, d.file, ctx, actions);
            }}
            draggable
            onDragStart={(e) => e.dataTransfer.setData(DRAG_TYPE, JSON.stringify({ type: 'slides', file: d.file }))}
            title="Click to see the slides, double-click to edit, drag to a playlist, right-click for more"
          >
            <span className="grow">{d.deck?.title ?? d.file}</span>
            {d.error && <span className="badge-pro bad">!</span>}
            <button
              className="mini"
              title="Add to the playlist"
              onClick={(e) => {
                e.stopPropagation();
                actions.addToPlaylist({ type: 'slides', file: d.file });
              }}
            >
              +
            </button>
          </li>
        ))}
        {!filtered.length && (
          <li className="empty">
            {list.length ? 'No presentations match.' : 'No presentations yet. + New makes one: welcome, readings, sermon points…'}
          </li>
        )}
      </ul>
    </>
  );
}
