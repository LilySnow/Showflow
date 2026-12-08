// Types shared by the Electron main process and the renderer windows.

export type RGB = [number, number, number];

// ---------------------------------------------------------------------------
// Lyrics layout settings. Same shape as propresenter-lyrics' config.yaml, so a
// config file from that tool can be imported as-is.
// ---------------------------------------------------------------------------
export interface Tier {
  size: number;
  font?: string; // PostScript name
  family?: string; // font family
}

export interface LyricsConfig {
  slide: { width: number; height: number };
  text_color: RGB;
  stroke: { width: number; color: RGB };
  translation_gap: number;
  margins: { left: number; right: number; top: number; bottom: number };
  vertical_align: 'top' | 'middle' | 'bottom';
  fonts: { chinese: string; latin: string };
  /** pinyin: kept so a propresenter-lyrics config.yaml reads as-is; Showflow doesn't add pinyin. */
  chinese: { pinyin: Tier; primary: Tier; translation: Tier };
  latin: { primary: Tier; translation: Tier };
  title: Tier & {
    align: 'left' | 'center' | 'right';
    left_margin: number;
    right_margin: number;
    bottom_margin: number;
  };
  markers: { page_break: string; line_break: string; translation_sep: string };
  /** Showflow only: show the song title in the corner of each slide. */
  show_title: boolean;
}

// ---------------------------------------------------------------------------
// Laid-out slides
// ---------------------------------------------------------------------------
export type RowRole = 'pinyin' | 'primary' | 'translation' | 'spacer';

export interface Row {
  text: string;
  font: string;
  family: string;
  size: number;
  cjk: boolean;
  role: RowRole;
}

export type Box = [number, number, number, number]; // x, y, w, h

export interface TitleInfo {
  text: string;
  font: string;
  family: string;
  size: number;
  box: Box;
  align: 'left' | 'center' | 'right';
}

export interface SlideLayout {
  rows: Row[];
  box: Box | null;
  valign: 'top' | 'middle' | 'bottom';
  title: TitleInfo | null;
  /** Positioned text boxes with their own fonts and colours (.pro files, Showflow presentations). */
  boxes?: RichBox[];
  /** A plain colour behind the text, part of the slide itself. */
  backgroundColor?: RGB;
}

// ---------------------------------------------------------------------------
// Showflow's own presentations, made in the slide editor. Saved as JSON in
// <library>/Presentations/, so the team shares them through the folder.
// ---------------------------------------------------------------------------
export type DeckBackground = { kind: 'color'; color: RGB } | { kind: 'media'; file: string };

export interface DeckSlide {
  id: string;
  /** Section heading in the slide grid, e.g. "Verse 1" (slides copied from a song). */
  group?: { name: string; color: RGB };
  /** A colour is part of the slide; a picture or video becomes the background layer. */
  background?: DeckBackground | null;
  boxes: RichBox[];
}

export interface Deck {
  version: 1;
  id: string;
  title: string;
  size: [number, number];
  slides: DeckSlide[];
  /** Made from a song with "Edit a copy": the song's file name. */
  copiedFrom?: string;
}

export interface DeckFile {
  file: string; // file name inside <library>/Presentations
  mtime: number;
  deck: Deck | null;
  error?: string;
}

// ---------------------------------------------------------------------------
// Rich text boxes: slides read from ProPresenter .pro files are shown exactly
// as they were made, each text box at its own position with its own fonts.
// ---------------------------------------------------------------------------
export interface RichRun {
  text: string;
  font: string; // PostScript name, e.g. PingFangSC-Regular
  size: number; // points, in slide pixels
  color: RGB; // 0-255
  bold: boolean;
  italic: boolean;
  /** Outline: width in percent of the font size (0 = none). */
  stroke: { width: number; color: RGB };
}

export interface RichParagraph {
  align: 'left' | 'center' | 'right' | 'justify';
  runs: RichRun[];
}

export interface RichBox {
  /** Only needed while editing (Showflow presentations). */
  id?: string;
  bounds: Box;
  valign: 'top' | 'middle' | 'bottom';
  paragraphs: RichParagraph[];
  /** 'title': the song title in a corner (left out of the stage display). */
  role?: 'title';
}

/** A song read from a ProPresenter .pro file. */
export interface ProSong {
  title: string;
  slideSize: [number, number];
  groups: { name: string; color: RGB; slides: RichBox[][] }[];
  /** Play order (group indexes) from the selected arrangement, repeats included. */
  order: number[] | null;
}

export interface SectionLayout {
  name: string;
  color: RGB; // 0-1 floats
  slides: SlideLayout[];
}

export interface SlideStyle {
  slideSize: [number, number];
  textColor: RGB;
  stroke: { width: number; color: RGB };
}

export interface SongLayout extends SlideStyle {
  title: string | null;
  notes: string[];
  sections: SectionLayout[];
  order: number[] | null;
}

// ---------------------------------------------------------------------------
// Library, playlists, media, settings
// ---------------------------------------------------------------------------
export interface SongFile {
  file: string; // file name inside the Songs folder
  kind: 'txt' | 'pro';
  title: string;
  /** The lyrics text (.txt), or all slide text for searching (.pro). */
  text: string;
  mtime: number;
  /** The slides of a .pro file. */
  pro?: ProSong;
  /** Why a .pro file couldn't be read. */
  error?: string;
}

export type MediaKind = 'image' | 'video';

/** A picture or video in the library's Media folder. */
export interface MediaItem {
  id: string; // the file name
  name: string;
  file: string; // file name inside <library>/Media
  kind: MediaKind;
}

/**
 * One entry in a playlist. `type` names the module that shows it ('song',
 * 'media', 'announcement', …); the other fields belong to that module and are
 * saved as they are in the playlist file.
 */
export interface PlaylistItem {
  id: string;
  type: string;
  [field: string]: unknown;
}

export interface Playlist {
  id: string;
  name: string;
  items: PlaylistItem[];
}

/** Where a window shows: a display id, or an ordinary window for testing. */
export type ScreenTarget = number | 'window';

export interface AppSettings {
  /** The (shared) library folder with Songs/, Playlists/ and Media/. */
  libraryDir: string;
  outputTarget: ScreenTarget;
  stageTarget: ScreenTarget;
  transitionMs: number;
  lyrics: LyricsConfig;
}

export interface DisplayInfo {
  id: number;
  label: string;
  width: number;
  height: number;
  primary: boolean;
}

export interface WindowStatus {
  output: boolean;
  stage: boolean;
}

// ---------------------------------------------------------------------------
// What is on screen. The operator window owns this and publishes every change;
// the main process passes it on to the audience output and the stage display.
// ---------------------------------------------------------------------------
export interface LiveBackground {
  file: string; // media file name
  kind: MediaKind;
  name: string;
  dim: number; // 0 = as is, 1 = black
  playing: boolean;
  muted: boolean;
  loop: boolean;
  restart: number; // bump to restart a video from the start
}

export interface LiveTimer {
  durationSec: number;
  running: boolean;
  endsAt: number | null; // epoch ms, while running
  remainingSec: number; // while paused
}

export interface LiveState {
  slide: SlideLayout | null;
  slideKey: string | null;
  next: SlideLayout | null;
  songTitle: string | null;
  sectionName: string | null;
  style: SlideStyle;
  background: LiveBackground | null;
  textVisible: boolean;
  backgroundVisible: boolean;
  black: boolean;
  timer: LiveTimer;
  message: string;
  transitionMs: number;
}

export type RemoteKey =
  | 'next'
  | 'prev'
  | 'black'
  | 'clearText'
  | 'clearBackground'
  | 'clearAll';
