// Reads ProPresenter 7 .pro files (as made by propresenter-lyrics, or saved by
// ProPresenter) into slides Showflow can show.
//
// A .pro file is a protobuf message. Only the parts Showflow needs are
// described below; the field numbers come from greyshirtguy/ProPresenter7-Proto
// (MIT licence, see NOTICE). Fields not listed here are skipped when reading.
import protobuf from 'protobufjs';
import type { Box, ProSong, RGB, RichBox } from '../shared/types';
import { paragraphsText, parseRtf } from '../shared/rtf';

const SCHEMA = `
syntax = "proto3";
package showflow.pro;

message UUID { string string = 1; }
message Color { float red = 1; float green = 2; float blue = 3; float alpha = 4; }
message Point { double x = 1; double y = 2; }
message Size { double width = 1; double height = 2; }
message Rect { Point origin = 1; Size size = 2; }
message Font { string name = 1; double size = 2; bool italic = 4; bool bold = 8; string family = 9; }
message Paragraph { int32 alignment = 1; }
message Attributes {
  Font font = 1;
  Color text_solid_fill = 3;
  Paragraph paragraph_style = 6;
  double stroke_width = 11;
  Color stroke_color = 12;
}
message Text { Attributes attributes = 3; bytes rtf_data = 5; int32 vertical_alignment = 6; }
message GraphicsElement { string name = 2; Rect bounds = 3; double opacity = 5; Text text = 13; bool hidden = 16; }
message SlideElement { GraphicsElement element = 1; }
message Slide { repeated SlideElement elements = 1; Size size = 6; }
message PresentationSlide { Slide base_slide = 1; }
message SlideType { PresentationSlide presentation = 2; }
message Action { SlideType slide = 23; }
message Cue { UUID uuid = 1; string name = 2; repeated Action actions = 10; }
message Group { UUID uuid = 1; string name = 2; Color color = 3; }
message CueGroup { Group group = 1; repeated UUID cue_identifiers = 2; }
message Arrangement { UUID uuid = 1; string name = 2; repeated UUID group_identifiers = 3; }
message Presentation {
  string name = 3;
  UUID selected_arrangement = 10;
  repeated Arrangement arrangements = 11;
  repeated CueGroup cue_groups = 12;
  repeated Cue cues = 13;
}
`;

const Presentation = protobuf.parse(SCHEMA, { keepCase: true }).root.lookupType('showflow.pro.Presentation');

// The shapes protobufjs gives back (only what we read).
interface PColor { red?: number; green?: number; blue?: number; alpha?: number }
interface PText {
  attributes?: {
    font?: { name?: string; size?: number; family?: string };
    text_solid_fill?: PColor;
    paragraph_style?: { alignment?: number };
    stroke_width?: number;
    stroke_color?: PColor;
  };
  rtf_data?: Uint8Array;
  vertical_alignment?: number;
}
interface PElement {
  element?: { name?: string; bounds?: { origin?: { x?: number; y?: number }; size?: { width?: number; height?: number } }; text?: PText; hidden?: boolean };
}
interface PCue { uuid?: { string?: string }; actions?: { slide?: { presentation?: { base_slide?: { elements?: PElement[]; size?: { width?: number; height?: number } } } } }[] }
interface PPresentation {
  name?: string;
  selected_arrangement?: { string?: string };
  arrangements?: { uuid?: { string?: string }; name?: string; group_identifiers?: { string?: string }[] }[];
  cue_groups?: { group?: { uuid?: { string?: string }; name?: string; color?: PColor }; cue_identifiers?: { string?: string }[] }[];
  cues?: PCue[];
}

const to255 = (c: PColor | undefined, fallback: RGB): RGB =>
  c ? [c.red ?? 0, c.green ?? 0, c.blue ?? 0].map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255)) as RGB : fallback;
const to01 = (c: PColor | undefined, fallback: RGB): RGB =>
  c ? ([c.red ?? 0, c.green ?? 0, c.blue ?? 0] as RGB) : fallback;

const ALIGN = ['left', 'right', 'center', 'justify', 'left'] as const;
const VALIGN = ['top', 'middle', 'bottom'] as const;

function readBox(el: PElement): RichBox | null {
  const g = el.element;
  const t = g?.text;
  if (!g || g.hidden || !t?.rtf_data?.length) return null;
  const a = t.attributes ?? {};
  const strokeWidth = Math.abs(a.stroke_width ?? 0);
  const paragraphs = parseRtf(Buffer.from(t.rtf_data).toString('latin1'), {
    font: a.font?.name || 'HelveticaNeue',
    size: a.font?.size || 72,
    color: to255(a.text_solid_fill, [255, 255, 255]),
    stroke: { width: strokeWidth, color: to255(a.stroke_color, [0, 0, 0]) },
    // a value of 0 (left, top) is left out of the file, so "missing" means 0
    align: a.paragraph_style ? ALIGN[a.paragraph_style.alignment ?? 0] ?? 'center' : 'center',
  });
  if (!paragraphs.some((p) => p.runs.some((r) => r.text.trim()))) return null;
  const b = g.bounds ?? {};
  const bounds: Box = [b.origin?.x ?? 0, b.origin?.y ?? 0, b.size?.width ?? 0, b.size?.height ?? 0];
  return { bounds, valign: VALIGN[t.vertical_alignment ?? 0] ?? 'top', paragraphs };
}

/** Read a .pro file. Throws if it isn't one. */
export function readProFile(data: Uint8Array, fallbackTitle: string): { song: ProSong; text: string } {
  const msg = Presentation.decode(data);
  const p = Presentation.toObject(msg, { defaults: false, bytes: Uint8Array }) as PPresentation;

  const cues = new Map<string, PCue>();
  for (const c of p.cues ?? []) if (c.uuid?.string) cues.set(c.uuid.string, c);
  if (!cues.size) throw new Error('No slides found: this does not look like a ProPresenter 7 file.');

  let slideSize: [number, number] = [1920, 1080];
  const slidesOf = (cue: PCue): RichBox[] => {
    const base = cue.actions?.find((a) => a.slide?.presentation?.base_slide)?.slide?.presentation?.base_slide;
    if (!base) return [];
    if (base.size?.width && base.size?.height) slideSize = [base.size.width, base.size.height];
    return (base.elements ?? []).map(readBox).filter((x): x is RichBox => !!x);
  };

  const used = new Set<string>();
  const groups: ProSong['groups'] = (p.cue_groups ?? []).map((cg, gi) => {
    const slides = (cg.cue_identifiers ?? [])
      .map((id) => id.string && cues.get(id.string))
      .filter((c): c is PCue => !!c)
      .map((c) => {
        used.add(c.uuid!.string!);
        return slidesOf(c);
      });
    return { name: cg.group?.name || `Group ${gi + 1}`, color: to01(cg.group?.color, [0.4, 0.4, 0.4]), slides };
  });
  // slides that belong to no group still get shown, at the end
  const loose = [...cues.values()].filter((c) => !used.has(c.uuid!.string!)).map(slidesOf);
  if (loose.length) groups.push({ name: 'Slides', color: [0.4, 0.4, 0.4], slides: loose });

  // play order: the selected arrangement (or the only one)
  let order: number[] | null = null;
  const arrangements = p.arrangements ?? [];
  const arr = arrangements.find((a) => a.uuid?.string && a.uuid.string === p.selected_arrangement?.string) ??
    (arrangements.length === 1 ? arrangements[0] : undefined);
  if (arr) {
    const index = new Map((p.cue_groups ?? []).map((cg, i) => [cg.group?.uuid?.string, i]));
    order = (arr.group_identifiers ?? []).map((g) => index.get(g.string)).filter((i): i is number => i !== undefined);
    if (!order.length) order = null;
  }

  const title = p.name?.trim() || fallbackTitle;
  // the song title in a corner of every slide: shown on screen, left off the stage display
  for (const g of groups) {
    for (const slide of g.slides) {
      for (const box of slide) if (paragraphsText(box.paragraphs).trim() === title) box.role = 'title';
    }
  }
  const text = groups
    .flatMap((g) => g.slides.flatMap((s) => s.filter((b) => b.role !== 'title').map((b) => paragraphsText(b.paragraphs))))
    .join('\n');

  return { song: { title, slideSize, groups, order }, text };
}
