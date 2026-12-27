import { underlay } from './theme';
import type { CanvasViewport } from './viewport';

// Draw the selection outside the image so it never enters exported artwork.
export function PlacementPreview({
  image,
  alt,
  preview,
  bounds,
  background,
}: {
  image: string;
  alt: string;
  preview: CanvasViewport;
  bounds: CanvasViewport;
  background?: string;
}) {
  return (
    <div
      className="pr-move-preview"
      data-underlay={underlay(background ?? '#ffffff')}
      style={{
        aspectRatio: String(preview.width / preview.height),
        width: 'min(100%, ' + (100 * preview.width) / preview.height + 'cqh)',
      }}
    >
      <img src={image} alt={alt} />
      <svg
        aria-hidden="true"
        className="pr-selection-ring"
        style={{
          left: 'calc(' + (100 * (bounds.x - preview.x)) / preview.width + '% - 4px)',
          top: 'calc(' + (100 * (bounds.y - preview.y)) / preview.height + '% - 4px)',
          width: 'calc(' + (100 * bounds.width) / preview.width + '% + 8px)',
          height: 'calc(' + (100 * bounds.height) / preview.height + '% + 8px)',
        }}
      >
        <rect width="100%" height="100%" stroke="var(--fd-ui-halo)" strokeWidth="3.5" />
        <rect width="100%" height="100%" strokeWidth="1.5" />
      </svg>
    </div>
  );
}
