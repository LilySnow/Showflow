# Writing a Showflow module

Everything Showflow can put on screen comes from a **module**: songs, slides
made in the editor, pictures and videos, announcements. A module is one folder in `src/modules/`. You can
add a feature, such as Bible verses or a countdown slide, without touching the
rest of the app.

The fastest start: **copy `src/modules/announcement/`**. It is small and has
every part a module can have except a library panel.

## How it fits together

```
 core (src/views/Operator.tsx, src/core/)        your module (src/modules/<name>/)
 ───────────────────────────────────────        ───────────────────────────────
 playlists, saving to the shared folder   ◀──   the item you store in a playlist
 the centre grid of slides                ◀──   content(): your item's cues
 live state, audience + stage windows           (slides and/or a background)
 arrow keys, clicker, black, clear        ◀──   Editor, ItemActions, library panel
```

The core never needs to know what your item *is*. It asks your module two
things: what to call the item (`title`) and what it shows (`content`). The
core does the rest for every module the same way: going live, Next and
Previous across playlist items, fades, the stage display, saving playlists to
the shared Google Drive folder, and reloading when a teammate changes them.

## A complete module

```ts
// src/modules/countdown/index.ts
import type { PlaylistItem } from '../../../shared/types';
import { defineContentType } from '../../core/module';
import { textSlide } from '../../lib/layout';

// 1. What you store in the playlist file. Keep it small, plain JSON.
export interface CountdownItem extends PlaylistItem {
  type: 'countdown';
  minutes: number;
}

export default defineContentType<CountdownItem>({
  id: 'countdown', // saved in playlist files: never change it later
  label: 'Countdown',
  icon: '⏱',

  // 2. The name in the playlist
  title: (item) => `Countdown ${item.minutes} min`,

  // 3. What it shows: a list of cues (slides and/or a background)
  content: (item, ctx) => ({
    title: `Countdown ${item.minutes} min`,
    cues: [
      { key: 'start', label: 'Start', text: textSlide([{ text: `Service starts in ${item.minutes} minutes`, size: 'large' }], ctx.lyrics) },
    ],
  }),

  // 4. Optional: "+ Add ▾ → Countdown" in the playlist
  create: () => ({ type: 'countdown', minutes: 5 }),
});
```

Then register it in `src/modules/index.ts`:

```ts
import countdown from './countdown';
export const MODULES = [songs, media, announcement, countdown];
```

Run `npm run dev`, and "Countdown" appears in the playlist's **+ Add** menu.

## The parts of a module

All types are in [`src/core/module.ts`](../src/core/module.ts), with comments.

| Part | Required | What it does |
| --- | --- | --- |
| `id`, `label`, `icon` | yes | `id` is stored in playlist files as `type`. Never rename it after a release, or old playlists stop working. |
| `title(item, ctx)` | yes | Name shown in the playlist. Called often: keep it quick. |
| `content(item, ctx)` | yes | Returns `{ title, cues, subtitle?, notes?, style? }`, or `null` if what the item points to is gone (shown as "missing"). |
| `create()` | no | Puts your module in the playlist's **+ Add** menu. Returns a new item. |
| `Editor` | no | A dialog for creating and editing an item. Used after `create()`, and you can open it from `ItemActions`. |
| `ItemActions` | no | Buttons next to the item's title in the centre (for example **Edit**). |
| `cueMenu(item, cue, { ctx, actions, inPlaylist })` | no | Extra lines for the right-click menu of one slide in the centre (the core puts **Show** first), e.g. "Edit this slide". |
| `library` | no | A browsable list in the sidebar (`place: 'sidebar'`, like Songs) or the bottom bar (`'bottom'`, like Media). |

### Cues

A cue is one thing the operator can click, and that the arrow keys step to:

```ts
{
  key: 'v1-2',                 // unique within the item
  label: 'V1',                 // under the thumbnail
  group: { name: 'Verse 1', color: [0, 0.47, 0.8], start: true }, // heading above a group
  text: slideLayout,           // the text layer; null or absent = no text
  background: { file, name, kind }, // optional: set this picture/video as the background
  warning: 'Too long',         // optional ⚠ on the thumbnail
}
```

For text, use `textSlide()` from `src/lib/layout.ts`. It uses the same fonts,
colour, outline and margins as `.txt` songs, and Chinese lines get the Chinese
font automatically. For text that must keep its own fonts and positions (as in
`.pro` songs), set `text.boxes` (see `RichBox` in `shared/types.ts`).

### What a module can read (`ctx`) and do (`actions`)

`ctx` (read-only):
- `ctx.library.songList`, `ctx.library.songs` (by file name), `ctx.library.media`
- `ctx.lyrics`: the lyrics look settings of this computer
- `ctx.live`: what is on screen now

`actions` (for panels, editors and item buttons):
- `select(item)`: show an item in the centre; `show(item, cue?)`: put it live
- `showBackground({file, name, kind})`: a picture or video behind whatever is on screen
- `addToPlaylist(item)`, `updateItem(item)`: change playlists
- `openModal(<YourDialog …/>)`, `closeModal()`: while a dialog is open, keys go to it, not to the show
- `openMenu(event, items)`: a right-click menu (call it from `onContextMenu`)
- `await confirm({ title, message, confirmLabel, danger })`: ask before something like Delete
- `reloadLibrary()`, `report(error)`

Drag an item from your panel onto the playlist with
`e.dataTransfer.setData(DRAG_TYPE, JSON.stringify(item))` (from `src/core/drag.ts`).

## Where your data lives

- **Inside the playlist item** (simplest, like announcements). Saved in the
  shared `Playlists/` folder, synced by Google Drive.
- **In the library folder** (like songs and media). For now, modules use the
  existing bridge (`api()` in `src/api.ts`) for songs and media. If your
  module needs its own files (for example Bible translations), open an issue
  first and we'll add a small storage API for modules, so every module stores
  its files the same way.

## Rules that keep Sunday safe

1. **`content()` must not have side effects.** It is called often and must
   only compute. Load data in panels or editors, not in `content()`.
2. **Throwing is allowed, crashing is not possible.** If `content()` throws, the
   operator sees a warning on that item and the audience keeps the last good
   slide. Panels, editors and buttons are wrapped too: a crash shows a
   message in place of your module, and the rest of Showflow keeps working.
   Still: validate your item (it comes from a file a person may have edited).
3. **Work offline.** Nothing may need the internet during a service. If your
   module fetches something (for example a Bible text), do it while preparing,
   and store the result in the item or the library folder.
4. **Keep the item format stable.** Playlists are shared between computers that
   may run different versions. Add fields when you need them, but don't
   rename or remove them. A computer without your module shows the item as
   "Unknown item" and leaves it alone.

## Checklist for a pull request

- [ ] A folder in `src/modules/<name>/` with an `index.ts` and a short `README.md`
- [ ] Registered in `src/modules/index.ts`
- [ ] `npm run typecheck` passes
- [ ] Tested: add to a playlist, show it, Next / Previous into and out of it,
      and with the audience window open
- [ ] No copyrighted text, songs, fonts or images (see CONTRIBUTING.md)
