// Centre: the selected item's cues (slides, backgrounds) in order. Click one
// to show it. Works for every module.
import type { ReactNode } from 'react';
import type { SlideStyle } from '../../shared/types';
import type { ContentResult } from '../core/registry';
import { mediaUrl } from '../api';
import { ScaledSlide, rgb01 } from './SlideView';

interface Props {
  result: ContentResult | null;
  /** Title to use when the content can't be read. */
  fallbackTitle: string;
  defaultStyle: SlideStyle;
  liveIndex: number | null;
  textVisible: boolean;
  /** The module's own buttons (e.g. Edit). */
  actions?: ReactNode;
  activePlaylistName: string | null;
  canAddToPlaylist: boolean;
  onShow(index: number): void;
  onCueMenu(e: { clientX: number; clientY: number }, index: number): void;
  onAddToPlaylist(): void;
}

export function CueGrid(p: Props) {
  if (!p.result) {
    return (
      <main className="op-center">
        <div className="center-empty">
          <h1>Showflow</h1>
          <p>Pick a song on the left to see its slides.</p>
          <p className="muted">
            Click a slide to show it. Arrow keys, space or a presentation clicker go to the next and previous slide.
            B = black, C = clear text, Esc = clear all.
          </p>
        </div>
      </main>
    );
  }

  const head = (title: string, subtitle?: string) => (
    <div className="center-head">
      <h1>{title}</h1>
      {subtitle && (
        <span className="order" title="Play order">
          {subtitle}
        </span>
      )}
      <div className="spacer" />
      {p.canAddToPlaylist && (
        <button onClick={p.onAddToPlaylist} title="Add this to the playlist">
          + {p.activePlaylistName ? `Add to “${p.activePlaylistName}”` : 'Add to a new playlist'}
        </button>
      )}
      {p.actions}
    </div>
  );

  if (!p.result.ok) {
    return (
      <main className="op-center">
        {head(p.fallbackTitle)}
        <div className="notes">
          {p.result.missing
            ? 'This is no longer in the library folder (deleted, renamed, or not synced to this computer yet).'
            : p.result.error}
        </div>
      </main>
    );
  }

  const { content } = p.result;
  const style = content.style ?? p.defaultStyle;
  return (
    <main className="op-center">
      {head(content.title, content.subtitle)}
      {content.notes && content.notes.length > 0 && (
        <div className="notes">
          {content.notes.map((n, i) => (
            <div key={i}>• {n}</div>
          ))}
        </div>
      )}
      {!content.cues.length && <div className="center-empty">Nothing to show yet.</div>}
      <div className="grid">
        {content.cues.map((cue, i) => {
          const isLive = p.liveIndex === i;
          const color = cue.group ? rgb01(cue.group.color) : undefined;
          return (
            <div key={cue.key} className={`tile-wrap ${cue.group?.start ? 'group-start' : ''}`}>
              {cue.group?.start && (
                <div className="group-label" style={{ color }}>
                  {cue.group.name}
                </div>
              )}
              <button
                className={`tile ${isLive ? (p.textVisible ? 'live' : 'live cleared') : ''} ${p.liveIndex !== null && p.liveIndex + 1 === i ? 'next' : ''}`}
                style={color ? { ['--group' as string]: color } : undefined}
                onClick={() => p.onShow(i)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  p.onCueMenu(e, i);
                }}
                title="Click to show, right-click for more"
              >
                <div className="thumb cue-thumb">
                  {cue.background &&
                    (cue.background.kind === 'image' ? (
                      <img src={mediaUrl(cue.background.file)} alt="" />
                    ) : (
                      <video src={`${mediaUrl(cue.background.file)}#t=1`} muted preload="metadata" />
                    ))}
                  {cue.text && <ScaledSlide slide={cue.text} style={style} />}
                </div>
                <div className="tile-label">
                  {color && <span className="swatch" />}
                  {cue.label}
                  {cue.warning && (
                    <span className="warn" title={cue.warning}>
                      ⚠
                    </span>
                  )}
                  <span className="idx">{i + 1}</span>
                </div>
              </button>
            </div>
          );
        })}
      </div>
    </main>
  );
}
