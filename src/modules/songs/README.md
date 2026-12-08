# Songs module

Song lyrics from the library's `Songs/` folder, one `.txt` file per song, in
the same format as
[propresenter-lyrics](https://github.com/LilySnow/propresenter-lyrics).

- **Playlist item:** `{ "type": "song", "file": "Amazing Grace.txt" }`
- **Library panel:** the Songs tab in the sidebar (search, new, import)
- **Item actions:** Edit, which opens the song editor
- **Layout:** `src/lib/layout.ts` (pinyin, translations, `[Order]`, pages);
  keep it compatible with propresenter-lyrics' `slide_layout.py`.

| File | What |
| --- | --- |
| `index.ts` | the module: title, cues from the song layout |
| `SongLibrary.tsx` | the Songs tab; also `openSongEditor()` |
| `SongEditor.tsx` | the editor dialog with live slide preview |
| `SongItemActions.tsx` | the Edit button |
