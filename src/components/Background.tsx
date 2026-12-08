// A picture or video filling its parent, with an optional darkening layer.
import { useEffect, useRef } from 'react';
import type { LiveBackground } from '../../shared/types';
import { mediaUrl } from '../api';

export function Background({ bg, forceMute = false }: { bg: LiveBackground | null; forceMute?: boolean }) {
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (bg?.playing) v.play().catch(() => undefined);
    else v.pause();
  }, [bg?.playing, bg?.file]);

  useEffect(() => {
    const v = video.current;
    if (!v || !bg?.restart) return;
    v.currentTime = 0;
    if (bg.playing) v.play().catch(() => undefined);
  }, [bg?.restart]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!bg) return null;
  const src = mediaUrl(bg.file);
  return (
    <div className="ln-bg">
      {bg.kind === 'image' ? (
        <img src={src} alt="" draggable={false} />
      ) : (
        <video
          key={bg.file}
          ref={video}
          src={src}
          loop={bg.loop}
          muted={forceMute || bg.muted}
          autoPlay={bg.playing}
          playsInline
        />
      )}
      {bg.dim > 0 && <div className="ln-dim" style={{ opacity: bg.dim }} />}
    </div>
  );
}
