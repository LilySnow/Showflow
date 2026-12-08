// The Songs tab in the sidebar: search, new song, import, and the song list.
import { useMemo, useState } from 'react';
import { api } from '../../api';
import type { LibraryPanelProps, ModuleActions } from '../../core/module';
import { DRAG_TYPE } from '../../core/drag';
import { SongEditor, type EditorState } from './SongEditor';
import type { LyricsConfig } from '../../../shared/types';

const NEW_SONG = `[Title]
New song

[Verse 1]
First line of the verse | Optional translation
Second line

[Chorus]
Chorus line

[Order] V1 C V1 C
`;

/** Open the song editor; after saving, the song is selected in the centre. */
export function openSongEditor(state: EditorState, config: LyricsConfig, actions: ModuleActions) {
  const save = async (file: string | null, text: string) => {
    try {
      const saved = await api().library.save(file, text);
      await actions.reloadLibrary();
      actions.closeModal();
      actions.select({ type: 'song', file: saved });
    } catch (e) {
      actions.report(e);
    }
  };
  const remove = async (file: string) => {
    try {
      await api().library.remove(file);
      actions.closeModal();
      actions.select(null);
      await actions.reloadLibrary();
    } catch (e) {
      actions.report(e);
    }
  };
  actions.openModal(
    <SongEditor
      state={state}
      config={config}
      onCancel={actions.closeModal}
      onSave={save}
      onDelete={state.file ? () => remove(state.file!) : undefined}
    />,
  );
}

export function SongLibrary({ ctx, actions }: LibraryPanelProps) {
  const [query, setQuery] = useState('');
  const songs = ctx.library.songList;
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return songs;
    return songs.filter((s) => s.title.toLowerCase().includes(q) || s.text.toLowerCase().includes(q));
  }, [songs, query]);

  const edit = (file: string) => {
    const s = ctx.library.songs.get(file);
    if (s?.kind === 'txt') openSongEditor({ file, text: s.text }, ctx.lyrics, actions); // .pro files are made elsewhere
  };

  return (
    <>
      <div className="panel-head">
        <h2>Songs</h2>
        <div className="panel-actions">
          <button onClick={() => openSongEditor({ file: null, text: NEW_SONG }, ctx.lyrics, actions)} title="Write a new song">
            + New
          </button>
          <button
            onClick={() => api().library.import().then(actions.reloadLibrary).catch(actions.report)}
            title="Copy ProPresenter .pro files or lyrics .txt files into the Songs folder"
          >
            Import
          </button>
        </div>
      </div>
      <input
        className="search"
        type="search"
        placeholder="Search titles and lyrics"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <ul className="list">
        {filtered.map((s) => (
          <li
            key={s.file}
            onClick={() => actions.select({ type: 'song', file: s.file })}
            onDoubleClick={() => edit(s.file)}
            draggable
            onDragStart={(e) => e.dataTransfer.setData(DRAG_TYPE, JSON.stringify({ type: 'song', file: s.file }))}
            title={
              s.kind === 'pro'
                ? 'ProPresenter file. Click to see the slides, drag to a playlist'
                : 'Click to see the slides, double-click to edit, drag to a playlist'
            }
          >
            <span className="grow">{s.title}</span>
            {s.kind === 'pro' && <span className={`badge-pro ${s.error ? 'bad' : ''}`}>{s.error ? '!' : 'PRO'}</span>}
            <button
              className="mini"
              title="Add to the playlist"
              onClick={(e) => {
                e.stopPropagation();
                actions.addToPlaylist({ type: 'song', file: s.file });
              }}
            >
              +
            </button>
          </li>
        ))}
        {!filtered.length && <li className="empty">{songs.length ? 'No songs match.' : 'No songs yet.'}</li>}
      </ul>
    </>
  );
}
