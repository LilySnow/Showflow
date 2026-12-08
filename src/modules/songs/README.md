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
- **Item actions:** Edit: the words editor for `.txt` songs (with "Change the
  look…"), the edited copy in the slide editor for `.pro` songs
- **Right-click** in the list: Show, Edit, Add to playlist, Delete…
  (`actions.tsx`). **Right-click a slide:** Edit this slide (`.pro`), or Edit
  words / Change the look… (`.txt`)

| File | What |
| --- | --- |
| `index.ts` | the module: title, cues from the song layout |
| `SongLibrary.tsx` | the Songs tab; also `openSongEditor()` |
| `SongEditor.tsx` | the editor dialog with live slide preview |
| `SongItemActions.tsx` | the Edit button |
