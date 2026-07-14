import { memo, useEffect, useRef, useState } from 'react';
import { Grid } from 'react-window';
import type { Photo } from '@/types';

interface VirtualPhotoGridProps {
  photos: Photo[];
  photoUrls: Map<string, string>;
  columnCount: number;
  rowHeight: number;
  onPhotoClick: (index: number) => void;
  onPhotoDelete: (id: string) => void;
}

const PhotoCard = memo(({
  photo,
  photoUrl,
  onClick,
  onDelete,
}: {
  photo: Photo;
  photoUrl: string | undefined;
  onClick: () => void;
  onDelete: (id: string) => void;
}) => {
  const isVideo = photo.mimeType?.startsWith('video/');

  return (
    <div
      className="group card cursor-pointer p-3 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-album"
      onClick={onClick}
    >
      <div className="relative aspect-square overflow-hidden rounded-3xl bg-surface-container-high">
        {photoUrl ? (
          isVideo ? (
            <>
              <video
                src={photoUrl}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-110"
                preload="metadata"
                muted
              />
              <span className="material-symbols-outlined absolute inset-0 m-auto flex h-12 w-12 items-center justify-center rounded-full bg-black/50 text-3xl text-white">
                play_arrow
              </span>
            </>
          ) : (
            <img
              src={photoUrl}
              alt={photo.description || photo.uploadedAt}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
              loading="lazy"
            />
          )
        ) : (
          <div className="w-full h-full flex items-center justify-center text-on-surface-variant">
            <svg className="animate-spin h-8 w-8" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
          </div>
        )}
      <div className="absolute inset-0 flex flex-col items-center justify-center bg-on-surface/45 opacity-0 transition-all duration-300 group-hover:opacity-100">
        <div className="text-white/90 text-sm mb-2">🔍 点击查看</div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete(photo.id);
          }}
          className="flex min-h-11 items-center gap-2 rounded-2xl bg-error px-5 py-2 font-bold text-on-error shadow-soft transition-all duration-200"
        >
          <span>🗑️</span>
          <span>删除</span>
        </button>
      </div>
      </div>
      <div className="mt-3 text-center">
        <p className="text-sm font-semibold text-on-surface-variant">
          {new Date(photo.takenAt || photo.uploadedAt).toLocaleDateString('zh-CN', {
            month: 'long',
            day: 'numeric',
          })}
        </p>
      </div>
    </div>
  );
});

PhotoCard.displayName = 'PhotoCard';

export default function VirtualPhotoGrid({
  photos,
  photoUrls,
  columnCount,
  rowHeight,
  onPhotoClick,
  onPhotoDelete,
}: VirtualPhotoGridProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = useState(0);
  const resolvedColumnCount = Math.max(1, columnCount);
  const columnWidth = containerWidth > 0 ? containerWidth / resolvedColumnCount : 1;

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    const updateWidth = () => {
      setContainerWidth(Math.max(1, element.clientWidth));
    };

    updateWidth();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateWidth);
      return () => window.removeEventListener('resize', updateWidth);
    }

    const observer = new ResizeObserver(updateWidth);
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  const Cell = ({ columnIndex, rowIndex, style }: any) => {
    const index = rowIndex * columnCount + columnIndex;
    const photo = photos[index];

    if (!photo) return null;

    return (
      <div style={style}>
        <PhotoCard
          photo={photo}
          photoUrl={photoUrls.get(photo.id)}
          onClick={() => onPhotoClick(index)}
          onDelete={onPhotoDelete}
        />
      </div>
    );
  };

  return (
    <div ref={containerRef} className="w-full min-w-0 overflow-hidden">
      {containerWidth > 0 && (
        <Grid
          className="w-full"
          columnCount={resolvedColumnCount}
          columnWidth={columnWidth}
          defaultHeight={600}
          rowCount={Math.ceil(photos.length / resolvedColumnCount)}
          rowHeight={rowHeight}
          defaultWidth={containerWidth}
          cellComponent={Cell}
          cellProps={{}}
        />
      )}
    </div>
  );
}
