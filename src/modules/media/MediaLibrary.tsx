// The media strip at the bottom: thumbnails of the Media folder.
import { api, mediaUrl } from '../../api';
import type { LibraryPanelProps } from '../../core/module';
import { DRAG_TYPE } from '../../core/drag';

export function MediaLibrary({ ctx, actions }: LibraryPanelProps) {
  const { background, backgroundVisible } = ctx.live;
  const media = ctx.library.media;

  const remove = async (file: string) => {
    const ok = await actions.confirm({
      title: `Delete "${file}"?`,
      message: 'The file goes to the Trash, for everyone sharing the Showflow folder.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (ok) await api().media.remove(file).then(() => actions.reloadLibrary()).catch(actions.report);
  };

  return (
    <div className="media-strip">
      <div className="media-add">
        <button
          onClick={() =>
            api()
              .media.import()
              .then(() => actions.reloadLibrary())
              .catch(actions.report)
          }
          title="Copy pictures or videos into the shared Media folder"
        >
          + Add
        </button>
      </div>
      {media.map((m) => (
        <div
          key={m.id}
          className={`media-item ${background?.file === m.file ? (backgroundVisible ? 'live' : 'live cleared') : ''}`}
          title={m.name}
          onContextMenu={(e) => {
            e.preventDefault();
            actions.openMenu(e, [
              { label: 'Show behind the lyrics', onClick: () => actions.showBackground({ file: m.file, name: m.name, kind: m.kind }) },
              { label: 'Add to playlist', onClick: () => actions.addToPlaylist({ type: 'media', mediaId: m.id }) },
              null,
              { label: 'Delete…', danger: true, onClick: () => void remove(m.file) },
            ]);
          }}
          draggable
          onDragStart={(e) => e.dataTransfer.setData(DRAG_TYPE, JSON.stringify({ type: 'media', mediaId: m.id }))}
        >
          <button
            className="media-thumb"
            title="Show behind the lyrics"
            onClick={() => actions.showBackground({ file: m.file, name: m.name, kind: m.kind })}
          >
            {m.kind === 'image' ? (
              <img src={mediaUrl(m.file)} alt="" loading="lazy" />
            ) : (
              <video src={`${mediaUrl(m.file)}#t=1`} muted preload="metadata" />
            )}
            {m.kind === 'video' && <span className="badge">▶</span>}
          </button>
          <div className="media-name">{m.name}</div>
          <div className="media-actions">
            <button className="mini" title="Add to the playlist" onClick={() => actions.addToPlaylist({ type: 'media', mediaId: m.id })}>
              +
            </button>
            <button className="mini" title="Delete from the shared Media folder" onClick={() => void remove(m.file)}>
              ×
            </button>
          </div>
        </div>
      ))}
      {!media.length && (
        <div className="media-empty muted">
          No media yet. Add pictures or videos to use as backgrounds; they're copied into the shared Media folder.
        </div>
      )}
    </div>
  );
}
