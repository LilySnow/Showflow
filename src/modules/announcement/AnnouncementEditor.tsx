// Dialog for writing an announcement, with a live preview of its slides.
import { useState } from 'react';
import type { EditorProps } from '../../core/module';
import { ScaledSlide } from '../../components/SlideView';
import { textSlide } from '../../lib/layout';
import { pages, type AnnouncementItem } from '.';

export function AnnouncementEditor({ item, ctx, onSave, onCancel }: EditorProps<AnnouncementItem>) {
  const [title, setTitle] = useState(item.title);
  const [text, setText] = useState(item.text);
  const style = {
    slideSize: [ctx.lyrics.slide.width, ctx.lyrics.slide.height] as [number, number],
    textColor: ctx.lyrics.text_color,
    stroke: ctx.lyrics.stroke,
  };
  const slides = pages(text);

  return (
    <div className="modal-backdrop">
      <div className="modal editor announcement-editor">
        <div className="modal-head">
          <h2>{item.title ? 'Edit announcement' : 'New announcement'}</h2>
          <div className="spacer" />
          <button onClick={onCancel}>Cancel</button>
          <button className="primary" disabled={!title.trim() && !text.trim()} onClick={() => onSave({ ...item, title: title.trim(), text })}>
            Save
          </button>
        </div>
        <div className="editor-body">
          <div className="editor-left">
            <label className="field">
              <span>Title</span>
              <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Welcome" />
            </label>
            <label className="field grow-field">
              <span>Text. An empty line starts a new slide.</span>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={'Coffee and tea after the service\n\nYouth night: Friday 19:30'}
              />
            </label>
          </div>
          <div className="editor-right">
            <div className="muted small">
              {Math.max(slides.length, title ? 1 : 0)} slide{slides.length === 1 ? '' : 's'}
            </div>
            <div className="editor-slides">
              {(slides.length ? slides : ['']).map((page, i) => (
                <div key={i} className="editor-slide">
                  <ScaledSlide
                    className="thumb"
                    style={style}
                    slide={textSlide(i === 0 && title ? [{ text: title, size: 'large' }, { text: page }] : [{ text: page }], ctx.lyrics)}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
