import { arrowTip, tipPaint, wireMarkers, linkColor, wirePaint, type WirePaint, type wirePath } from './connector';
import { compoundPath } from './boolean';
import { paintCSS, gradientGeometry } from './paint';
import { useId } from 'react';
import { WidgetBoundary } from './widgets';
import { memo } from 'react';
import { decoration, textRuns } from './runs';
import type { Shape, Board, WireTip } from './model';
import type { Components } from './editor';
import { cellKey, tableHeaderRows } from './canvas-table';
import { Photo } from './crop';
import { lineParts } from './scene';
import { pathData } from './curves';
import { isPolygon, strokeDash, polygonPoints } from './geometry';
import { shapeLabelLayout } from './label-layout';
function styled(s: Shape, content = s.text, offset = 0) {
  if (!s.marks?.length) return content;
  return textRuns(content, s.marks, offset).map(({ text, formats }, i) => (
    <span
      key={i}
      style={{
        fontWeight: formats.includes('bold') ? 700 : undefined,
        fontStyle: formats.includes('italic') ? 'italic' : undefined,
        textDecoration: decoration(formats) || undefined,
      }}
    >
      {text}
    </span>
  ));
}
function diagramLabel(s: Shape) {
  const layout = shapeLabelLayout(s);
  if (!layout) return <span>{styled(s)}</span>;
  // Fallback fonts can extend above and below the line box, particularly
  // CJK in Firefox. Keep the line origins fixed and allow for glyph overhang.
  const bleed = Math.min(layout.size * 0.2, layout.y, s.height - layout.y - layout.height);
  const inset = (s.stroke || s.outline) && (s.kind === 'rect' || s.kind === 'ellipse') ? (s.weight ?? 2) : 0;
  return (
    <div
      className="pr-fitted-text"
      data-truncated={layout.truncated || undefined}
      style={{
        position: 'absolute',
        left: layout.x - inset,
        top: layout.y - inset - bleed,
        width: layout.width,
        height: layout.height + 2 * bleed,
        paddingBlock: bleed,
        boxSizing: 'border-box',
        fontFamily: s.font ?? 'system-ui, sans-serif',
        fontWeight: s.bold ? 700 : 500,
        fontSize: layout.size,
        // A computed letter spacing inherited from the parent is in pixels
        // at the authored size. Resolve em again at the actual display size.
        letterSpacing: (s.letterSpacing ?? -0.02) + 'em',
        lineHeight: layout.lineHeight + 'px',
        whiteSpace: 'pre',
        tabSize: 4,
        overflow: 'hidden',
      }}
    >
      {layout.lines.map((line, i) => (
        <div key={i} style={{ height: layout.lineHeight }}>
          {styled(s, line.text, line.start)}
        </div>
      ))}
    </div>
  );
}
export const Visual = memo(function Visual({
  s,
  components,
  playing = false,
  hideLabel = false,
  editorBoard,
}: {
  s: Shape;
  components?: Components;
  playing?: boolean;
  hideLabel?: boolean;
  editorBoard?: Board;
}) {
  const gradientId = 'paint' + useId().replaceAll(':', '');
  if (s.kind === 'stack')
    return (
      <>
        <span>{styled(s)}</span>
        <div className="pr-paper" style={{ background: s.fill }} data-peel="" />
      </>
    );
  if (s.kind === 'line' || s.kind === 'arrow') {
    const w = s.width,
      h = s.height;
    const { shaft, tip } = lineParts(s);
    return (
      <svg
        width={w}
        height={h}
        style={{ overflow: 'visible' }}
        fill="none"
        stroke={s.fill}
        strokeWidth={s.weight ?? 2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path className="pr-hit" stroke="transparent" strokeWidth="14" d={shaft} />
        <path strokeDasharray={strokeDash(s)} d={shaft} />
        {tip && <path d={tip} />}
      </svg>
    );
  }
  if (isPolygon(s.kind) || s.kind === 'compound')
    return (
      <>
        <svg
          className="pr-diamond-body"
          viewBox={'0 0 ' + s.width + ' ' + s.height}
          preserveAspectRatio="none"
        >
          {s.gradient &&
            (() => {
              const { x1, y1, x2, y2, cx, cy, r } = gradientGeometry(s);
              const stops = (
                <>
                  <stop stopColor={s.fill} />
                  <stop offset="1" stopColor={s.gradient.color} />
                </>
              );
              return (
                <defs>
                  {s.gradient.type === 'linear' ? (
                    <linearGradient
                      id={gradientId}
                      gradientUnits="userSpaceOnUse"
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                    >
                      {stops}
                    </linearGradient>
                  ) : (
                    <radialGradient id={gradientId} gradientUnits="userSpaceOnUse" cx={cx} cy={cy} r={r}>
                      {stops}
                    </radialGradient>
                  )}
                </defs>
              );
            })()}
          {s.kind === 'compound' ? (
            <path
              d={compoundPath(s)}
              fillRule="evenodd"
              fill={s.outline ? 'none' : s.gradient ? 'url(#' + gradientId + ')' : s.fill}
              stroke={s.stroke ?? (s.outline ? s.ink : 'none')}
              strokeWidth={s.weight ?? 2}
              strokeDasharray={strokeDash(s)}
              strokeLinejoin="round"
              style={{ pointerEvents: 'visiblePainted' }}
            />
          ) : (
            <polygon
              points={polygonPoints(s)
                .map((p) => p.join(','))
                .join(' ')}
              stroke={s.stroke ?? s.ink}
              fill={s.outline ? 'transparent' : s.gradient ? 'url(#' + gradientId + ')' : s.fill}
              strokeWidth={s.weight ?? 2}
              strokeDasharray={strokeDash(s)}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}{' '}
        </svg>
        {!hideLabel && diagramLabel(s)}
      </>
    );
  if (s.kind === 'image') return <Photo image={s} />;
  if (s.kind === 'path' && (s.closed || s.points?.some((p) => p.length === 6)))
    return (
      <svg width={s.width} height={s.height}>
        <path d={pathData(s)} className="pr-hit" stroke="transparent" strokeWidth={14} fill="none" />
        <path
          d={pathData(s)}
          stroke={s.noStroke ? 'none' : s.fill}
          strokeWidth={s.weight ?? 3}
          strokeDasharray={strokeDash(s)}
          strokeLinejoin="round"
          strokeLinecap="round"
          fill={s.closed && s.interior ? s.interior : 'none'}
          style={{ pointerEvents: s.closed && s.interior ? 'painted' : 'stroke' }}
        />
      </svg>
    );
  if (s.kind === 'path')
    return (
      <svg width="100%" height="100%" viewBox={'0 0 ' + s.width + ' ' + s.height} preserveAspectRatio="none">
        <polyline
          strokeLinejoin="round"
          strokeLinecap="round"
          fill="none"
          strokeDasharray={strokeDash(s)}
          strokeWidth={s.weight ?? 3}
          stroke={s.noStroke ? 'none' : s.fill}
          points={s.points?.map((p) => p.join(',')).join(' ')}
        />
      </svg>
    );
  if (s.kind === 'table' && s.table) {
    const t = s.table;
    return (
      <div className="pr-cells" style={{ gridTemplateColumns: 'repeat(' + t.columns.length + ',1fr)' }}>
        {tableHeaderRows(t) > 0 && t.columns.map((c) => <b key={c.id}>{c.title}</b>)}
        {Array.from({ length: t.rowCount }, (_, i) =>
          t.columns.map((c, j) => <span key={i + ':' + j}>{t.cells[cellKey(i, c.id)]}</span>),
        )}
      </div>
    );
  }
  if (s.kind === 'embed' && s.component && components && Object.hasOwn(components, s.component)) {
    const C = components[s.component];
    return (
      <WidgetBoundary item={s}>
        <C shape={s} playing={playing} editorBoard={editorBoard} />
      </WidgetBoundary>
    );
  }
  return diagramLabel(s);
});
// Selection overlays only need placement. Repainting the shape would cover its label.
export function placement(s: Shape) {
  return {
    left: s.x,
    top: s.y,
    width: s.width,
    height: s.height,
    transform: 'rotate(' + s.angle + 'rad)',
  };
}

export function box(s: Shape) {
  return {
    ...placement(s),
    fontSize: s.size,
    lineHeight: s.lineHeight,
    letterSpacing: s.letterSpacing === undefined ? undefined : s.letterSpacing + 'em',
    color: s.ink,
    fontFamily: s.font,
    fontWeight: s.bold ? 700 : undefined,
    textAlign: s.align,
    border:
      (s.outline || s.stroke) && ['rect', 'ellipse'].includes(s.kind)
        ? (s.weight ?? 2) + 'px ' + (s.dash ?? 'solid') + ' ' + (s.stroke ?? s.ink)
        : undefined,
    opacity: s.opacity,
    borderRadius:
      s.kind === 'ellipse'
        ? '50%'
        : (s.radius ??
          (s.kind === 'rect' && s.outline ? Math.min(32, s.width / 4, s.height / 4) : undefined)),
    background:
      s.kind === 'stack'
        ? 'white'
        : s.outline ||
            isPolygon(s.kind) ||
            s.kind === 'compound' ||
            ['text', 'line', 'arrow', 'path', 'image', 'diamond'].includes(s.kind)
          ? 'transparent'
          : paintCSS(s),
  };
}

export function ArrowMarker({
  id,
  color = linkColor,
  reverse,
  tip = 'open',
}: {
  id: string;
  color?: string;
  reverse?: boolean;
  tip?: Exclude<WireTip, 'none'>;
}) {
  return (
    <marker id={id} {...arrowTip} orient={reverse ? 'auto-start-reverse' : 'auto'}>
      <path {...tipPaint(tip, color)} />
    </marker>
  );
}

export function DiagramLine({
  wire,
  path,
  marker,
  preview,
  selected = false,
  zoom = 1,
}: {
  wire: WirePaint;
  path: ReturnType<typeof wirePath>;
  marker: string;
  preview?: 'quick' | 'drop' | 'drag';
  selected?: boolean;
  zoom?: number;
}) {
  const local = useId();
  const props = wirePaint(wire, path, zoom, selected);
  const { start, end, defs } = wireMarkers(wire, local, marker);
  return (
    <>
      {defs.length > 0 && (
        <defs>
          {defs.map((def) => (
            <ArrowMarker key={def.id} {...def} color={props.stroke} />
          ))}
        </defs>
      )}
      <path
        d={path.d}
        data-quick-path={preview === 'quick' || preview === 'drop' ? '' : undefined}
        data-connection-preview={preview === 'drag' || preview === 'drop' ? '' : undefined}
        pointerEvents={preview ? 'none' : undefined}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        {...props}
        markerStart={start ? 'url(#' + start + ')' : undefined}
        markerEnd={end ? 'url(#' + end + ')' : undefined}
      />
    </>
  );
}
