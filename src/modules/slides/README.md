# Slides module

Presentations made in Showflow's own slide editor: welcome slides, readings,
sermon points, notices, and edited copies of songs. Each presentation is a
`.json` file in the library's `Presentations/` folder, so the team shares
them through the folder like songs and playlists.

- **Sidebar:** the Slides tab (search, + New, double-click to edit)
- **Playlist item:** `{ "type": "slides", "file": "Welcome.json" }`
- **Item actions:** Edit. **Right-click** in the list: Show, Edit, Add to
  playlist, Delete… (the only place a whole presentation is deleted).
- **Right-click a slide** in the centre: Show, Edit this slide, Duplicate
  slide, Delete slide… (`slideMenu` in `actions.ts`; saves straight away)
- **Edited copies of songs** (`editSongLook` in `songs/actions.tsx`): Edit on
  a `.pro` song, or "Change the look…" in a `.txt` song's words editor, turns
  the song into a presentation with the same slides, text boxes, fonts and
  sizes (`copiedFrom` = the song's file). The song file is never changed.
  The next Edit opens the same copy rather than making another. If the song
  was picked from a playlist, the copy takes its place there after the first
  save.

## The editor (`SlideEditor.tsx`)

- Slides: add (keeps the background), duplicate, delete, move up and down.
- Text boxes: click to select, drag to move (snaps to the centre, stays on
  the slide), drag a corner to resize, arrow keys to nudge (Shift = 10 px),
  Delete to remove.
- Text and style: one line on the slide per line of text. Font, size, colour,
  bold, italic, outline and alignment apply to **all lines** or to **one
  line** (so pinyin can be smaller than the Chinese). Copy style / Paste
  style between boxes.
- Slide background: none (keeps what is showing), a colour (part of the
  slide), or a picture or video from the Media folder (becomes the background
  layer and stays until another one is chosen).
- Undo / redo (⌘Z, ⇧⌘Z or Ctrl+Z, Ctrl+Y), Save (⌘S / Ctrl+S); closing with
  unsaved changes asks first.

## File format

```json
{
  "version": 1, "id": "…", "title": "Welcome", "size": [1920, 1080],
  "slides": [
    {
      "id": "…",
      "group": { "name": "Verse 1", "color": [0, 0.47, 0.8] },
      "background": { "kind": "media", "file": "sunrise.jpg" },
      "boxes": [
        {
          "id": "…", "bounds": [96, 54, 1728, 972], "valign": "middle",
          "paragraphs": [
            { "align": "center", "runs": [
              { "text": "Welkom", "font": "HelveticaNeue", "size": 100,
                "color": [255, 255, 255], "bold": false, "italic": false,
                "stroke": { "width": 6, "color": [0, 0, 0] } } ] }
          ]
        }
      ]
    }
  ]
}
```

Text boxes use the same shape as slides read from `.pro` files (`RichBox` in
`shared/types.ts`), so the screens draw both the same way. Files are checked
when read (`normalizeDeck` in `electron/store.ts`): anything missing gets a
safe default, so a hand-edited file can't break the show.
