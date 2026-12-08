# Showflow

Free, open-source presentation software for worship and live events: song
slides, picture and video backgrounds, and a stage display for the band. Runs
on macOS, with Windows and Linux builds from the same code.

Showflow shows **ProPresenter 7 `.pro` files** as they are, for example
the ones made by
[propresenter-lyrics](https://github.com/LilySnow/propresenter-lyrics) with
pinyin and translations already on the slides. It can also show simple `.txt`
lyrics exactly as you type them.

> Showflow is an independent project. It is not affiliated with or endorsed by
> Renewed Vision, the maker of ProPresenter.

## What it does

- **ProPresenter songs**: put `.pro` files in the Songs folder (or **Import**
  them). Showflow shows every slide as it was made: text boxes, fonts and
  sizes, colours, outline, sections and their colours, and the selected
  arrangement (song order, repeats included). Showflow never changes the file.
- **Slide editor**: make your own slides for everything that isn't a song:
  welcome, readings, sermon points, notices. Text boxes with their own font,
  size, colour, outline and alignment (per line if you like), drag to move and
  resize, colour or picture/video backgrounds, undo. **Edit** on a `.pro`
  song opens an editable copy (the song file is never changed); a `.txt`
  song's words editor has **Change the look…** for the same.
- **Right-click** songs, presentations, pictures and playlist items for Show,
  Edit, Add to playlist and Delete (always asks first; files go to the Trash),
  and any slide for Show, Edit this slide, Duplicate or Delete slide.
- **Song library**: a folder you choose, for example on Google Drive so the
  whole team can prepare songs and playlists. Search titles and lyrics.
  Works offline.
- **Quick `.txt` songs**: write a song in Showflow itself. `中文 | Nederlands`
  puts a line and its translation on one slide, `[Order] V1 C V2 C` sets the
  order. Showflow shows exactly what you type; it doesn't add pinyin or
  translations.
- **Playlists**: plan a service, drag to reorder. *Next* runs from the last
  slide of one song into the first slide of the next.
- **Audience output**: on a second screen (or in a window for testing), with a
  fade between slides.
- **Stage display**: current and next slide, clock, countdown and a message
  from the operator ("Repeat chorus").
- **Media**: pictures and videos as backgrounds behind the lyrics, with
  darkening, loop, sound, play / pause.
- **Clicker friendly**: arrow keys, space and PageUp / PageDown work even when
  the output window has focus.

| Key | Action |
| --- | --- |
| → ↓ space PageDown | next slide (into the next playlist item at the end of a song) |
| ← ↑ PageUp | previous slide |
| B or . | black screen (press again to come back) |
| C or F2 | clear the lyrics |
| F3 | clear the background |
| Esc or F1 | clear everything |

## Download

**[Download Showflow for Mac or Windows](https://github.com/LilySnow/showflow/releases/latest)**:
the `-mac.dmg` or the `-windows.exe` file under *Assets*. No other software
needed. The [install guide](INSTALL.md) walks you through it, including the
one-time security warning (Showflow isn't signed by Apple or Microsoft yet).

Fonts: PingFang and Helvetica Neue come with macOS only. On Windows, Showflow
falls back to Microsoft YaHei and Arial, or you can pick fonts in **Settings**.

## For developers

You need [Node.js](https://nodejs.org) 20 or newer (only to work on the code;
the installers above contain everything).

```bash
git clone https://github.com/LilySnow/showflow.git
cd showflow
npm install
npm run dev        # starts Showflow with live reload while you change the code
```

`npm start` builds once and runs the built app. `npm run dist:mac`,
`dist:win` or `dist:linux` make an installer in `release/` on your own machine.

### Publishing a release

GitHub builds the installers for you (`.github/workflows/release.yml`):

```bash
git tag v0.2.0
git push origin v0.2.0
```

About 10 minutes later a **draft release** with the Mac and Windows
installers appears on the Releases page. Check it, edit the notes, and click
**Publish release**. The version number in the app comes from the tag.

To try the build without making a release: **Actions → Release → Run
workflow**; the installers appear as downloads at the bottom of that run.

Every push and pull request is also checked to make sure it still compiles
(`.github/workflows/check.yml`).

### Signing (later)

Without signing, people see a security warning the first time (see
[INSTALL.md](INSTALL.md)). To remove it:

- **Mac:** an Apple Developer account (about $99 a year). Add the certificate
  and Apple ID as repository secrets (`CSC_LINK`, `CSC_KEY_PASSWORD`,
  `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID`), remove
  `"identity": "-"` from `package.json` and the `CSC_IDENTITY_AUTO_DISCOVERY`
  line from the workflow, and turn on notarisation. See
  [electron-builder: macOS code signing](https://www.electron.build/code-signing-mac).
- **Windows:** a code-signing certificate, or a free one for open-source
  projects from the [SignPath Foundation](https://signpath.org).

## Using it

1. Click a song to see its slides. Click a slide to show it.
2. **Audience** and **Stage** at the top open the output windows. Choose a
   display in the menu next to each; *In a window* is handy for testing on one
   screen.
3. Build a playlist with **+** next to a song, or drag songs onto it.
   Double-click a playlist item to start it.
4. **Media → + Add** copies pictures or videos into the library; click one to
   show it behind the lyrics.

## Working as a team (Google Drive)

Everything the team prepares lives in one **Showflow folder**:

```
Showflow/
  Songs/          songs: .pro files and .txt lyrics
  Playlists/      one .json file per playlist
  Media/          pictures and videos
  Presentations/  slides made in Showflow's editor, one .json each
```

The first time, Showflow makes this folder in your Documents with two example
songs. To share it:

1. Install [Google Drive for desktop](https://www.google.com/drive/download/)
   on each computer.
2. Put the Showflow folder in a shared Google Drive folder (or create an empty
   one there).
3. In Showflow on every computer: **Songs → Folder…** and choose that folder.
   (Choosing its `Songs` subfolder works too.)

Changes from teammates appear by themselves as Google Drive syncs them. Each
song and playlist is its own file, so two people editing *different* songs or
playlists at the same time don't overwrite each other. If two people edit the
*same* playlist at once, Google Drive may keep both as `Name.json` and
`Name (1).json`; Showflow then shows the most recently changed one.

**On the computer that runs the service**, make sure the files are on the
computer itself, so Showflow works without internet: in Google Drive's
settings choose **Mirror files**, or right-click the Showflow folder → **Offline
access → Available offline**. During the service Showflow only reads from the
disk. If a song file briefly disappears while Drive syncs it, the slides on
screen keep showing.

Screens, the look of the lyrics and the fade time are settings of each
computer and are not shared.

## Song files

**`.pro` (ProPresenter 7):** the recommended way for songs with pinyin and
translations. Make them with propresenter-lyrics (or ProPresenter itself) and
put them in the `Songs` folder. To change a song, make it again and replace
the file; Showflow notices the new version by itself.

**`.txt` lyrics** for quick songs written in Showflow:

```
[Title]
Amazing Grace

[Verse 1]
Amazing grace! How sweet the sound // That saved a wretch like me!
I once was lost, but now am found // Was blind, but now I see.

[Chorus]
求主留我 | Heer, houd mij

[Order] V1 C V1 C
```

- `[Title]`: song name, shown small in a corner (can be turned off).
- `[Verse 1]`, `[Chorus]`, `[Pre-Chorus]`, `[Bridge]`, … start a section.
  Typos such as `[Chrous]` are fixed. Own colour: `[Bridge | #8800cc]`.
- `[Order] V1 C V2 C B C` sets the play order (V1 = Verse 1, C = Chorus,
  PC = Pre-Chorus, B = Bridge).
- ` | ` puts a translation under the line (as typed; nothing is translated).
- One lyric line per slide. A line with only `//` starts a new slide, so the
  lines between share one. `//` inside a line breaks it.
- Other tags (`[youtube]`, `[ccli]`, `[key]`) stay in the file but aren't shown.

## How the code is organised

Showflow is a small **core** plus **modules**. Everything that can be shown
(songs, media, announcements, …) is a module in `src/modules/`, and new
features can be added the same way. See **[docs/MODULES.md](docs/MODULES.md)**.

```
electron/            main process: windows, displays, the shared folder, media files
  main.ts            windows and IPC
  store.ts           Songs/, Playlists/, Media/ in the library folder; watching it for changes
  media-protocol.ts  serves pictures and videos to the windows
  preload.ts         the bridge the windows use (window.showflow)
shared/              types and defaults used by both sides
src/
  core/              the module API (module.ts), registry, error isolation
  modules/           songs/, slides/ (the slide editor), media/, announcement/ (each with a README)
  views/             Operator (the core window), Output (audience), Stage
  components/        playlist, slide grid, live panel, background controls, settings
  lib/layout.ts      .txt lyrics → slides (same format as propresenter-lyrics)
electron/pro-file.ts reads .pro files; shared/rtf.ts reads their RTF text
```

The operator window decides what's on screen and sends a `LiveState` to the
main process, which passes it on to the output and stage windows. Those two
windows only draw what they receive. If a module fails, the screen keeps the
last good slide.

## Ideas for what's next

Bible verses, a countdown slide, a logo layer (all good first modules), a
stage display in the browser for tablets, NDI output, a phone remote, importing
other formats (OpenLyrics, ChordPro), CCLI reporting. Contributions welcome:
see [CONTRIBUTING.md](CONTRIBUTING.md) and [docs/MODULES.md](docs/MODULES.md).

## Licence

Apache License 2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
