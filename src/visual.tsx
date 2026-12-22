import { arrowTip, tipPath, linkColor, wirePaint, type wirePath } from './connector';
import { compoundPath } from './boolean';
import { paintCSS, gradientGeometry } from './paint';
import { useId } from 'react';
import { WidgetBoundary } from './widgets';
import { memo } from 'react';
import { decoration, textRuns } from './runs';
import type { Shape, Board } from './model';
import type { Components } from './editor';
import { cellKey, tableHeaderRows } from './canvas-table';
import { Photo } from './crop';
import { lineParts } from './scene';
import { pathData } from './curves';
import { isPolygon, strokeDash, polygonPoints } from './geometry';
function styled(s: Shape) {
  if (!s.marks?.length) return s.text;
  return textRuns(s.text, s.marks).map(({ text, formats }, i) => (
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
export const Visual = memo(function Visual({
  s,
  components,
  playing = false,
  editorBoard,
}: {
  s: Shape;
  components?: Components;
  playing?: boolean;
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
        <span>{styled(s)}</span>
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
  return <span>{styled(s)}</span>;
});
export function box(s: Shape) {
  return {
    left: s.x,
    top: s.y,
    width: s.width,
    height: s.height,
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
    transform: 'rotate(' + s.angle + 'rad)',
  };
}

export function ArrowMarker({ id, color = linkColor, both }: { id: string; color?: string; both?: boolean }) {
  return (
    <marker id={id} {...arrowTip} orient={both ? 'auto-start-reverse' : 'auto'}>
      <path
        d={tipPath}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </marker>
  );
}

export function DiagramLine({
  wire,
  path,
  marker,
  selected = false,
  zoom = 1,
}: {
  wire: Shape;
  path: ReturnType<typeof wirePath>;
  marker: string;
  selected?: boolean;
  zoom?: number;
}) {
  const local = useId();
  const both = wire.arrowheads === 'both';
  const custom = both || !!wire.stroke;
  const props = wirePaint(wire, path, zoom, selected);
  const tip = wire.arrowheads === 'none' ? undefined : 'url(#' + (custom ? local : marker) + ')';
  return (
    <>
      {custom && tip && (
        <defs>
          <ArrowMarker id={local} color={props.stroke} both={both} />
        </defs>
      )}
      <path
        d={path.d}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        {...props}
        markerStart={both ? tip : undefined}
        markerEnd={tip}
      />
    </>
  );
}
