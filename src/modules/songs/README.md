# Songs module

Songs from the library's `Songs/` folder:

- **`.pro`** (ProPresenter 7, for example from
  [propresenter-lyrics](https://github.com/LilySnow/propresenter-lyrics)):
  read by `electron/pro-file.ts` and `shared/rtf.ts`, shown exactly as made
  (text boxes, fonts, colours, outline, sections, selected arrangement).
  Read-only.
- **`.txt`** lyrics written in Showflow, laid out by `src/lib/layout.ts`
  (same format as propresenter-lyrics; Showflow adds no pinyin or translations).

- **Playlist item:** `{ "type": "song", "file": "Amazing Grace.pro" }`
- **Library panel:** the Songs tab in the sidebar (search, new, import)
- **Item actions:** Edit for `.txt` songs

| File | What |
| --- | --- |
| `index.ts` | the module: title, cues from the song layout |
| `SongLibrary.tsx` | the Songs tab; also `openSongEditor()` |
| `SongEditor.tsx` | the editor dialog with live slide preview |
| `SongItemActions.tsx` | the Edit button |
