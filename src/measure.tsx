type Bounds = { x: number; y: number; width: number; height: number };
export type Gap = { x: number; y: number; dx: number; dy: number };
// Both rectangles must be in projected board coordinates, before camera zoom.
export function measureGaps(a: Bounds, b: Bounds) {
  const result: Gap[] = [];
  function axis(start: number, end: number, lo: number, hi: number, at: number, vertical: boolean) {
    function line(from: number, to: number) {
      if (to <= from) return;
      result.push(
        vertical ? { x: at, y: from, dx: 0, dy: to - from } : { x: from, y: at, dx: to - from, dy: 0 },
      );
    }
    if (end <= lo) line(end, lo);
    else if (hi <= start) line(hi, start);
    else if (lo <= start && end <= hi) {
      line(lo, start);
      line(end, hi);
    } else if (start <= lo && hi <= end) {
      line(start, lo);
      line(hi, end);
    }
  }
  const center = (start: number, end: number, lo: number, hi: number) =>
    (Math.max(start, lo) + Math.min(end, hi)) / 2;
  const right = a.x + a.width,
    bottom = a.y + a.height,
    r = b.x + b.width,
    d = b.y + b.height;
  const diagonal = (right <= b.x || r <= a.x) && (bottom <= b.y || d <= a.y);
  if (diagonal) {
    axis(a.x, right, b.x, r, bottom <= b.y ? bottom : a.y, false);
    axis(a.y, bottom, b.y, d, right <= b.x ? b.x : r, true);
  } else if (right <= b.x || r <= a.x) axis(a.x, right, b.x, r, center(a.y, bottom, b.y, d), false);
  else if (bottom <= b.y || d <= a.y) axis(a.y, bottom, b.y, d, center(a.x, right, b.x, r), true);
  else {
    axis(a.x, right, b.x, r, center(a.y, bottom, b.y, d), false);
    axis(a.y, bottom, b.y, d, center(a.x, right, b.x, r), true);
  }
  return result;
}
export function Distances({ selection, target, zoom }: { selection: Bounds; target: Bounds; zoom: number }) {
  return <GapLines gaps={measureGaps(selection, target)} target={target} zoom={zoom} />;
}
export function GapLines({ gaps, target, zoom }: { gaps: Gap[]; target?: Bounds; zoom: number }) {
  const color = '#bd2859';
  return (
    <svg className="pr-wires" aria-hidden="true">
      {target && (
        <rect
          x={target.x}
          y={target.y}
          width={target.width}
          height={target.height}
          fill="none"
          stroke={color}
          strokeWidth={1 / zoom}
        />
      )}
      {gaps.map(({ x, y, dx, dy }, i) => {
        const label = dx + dy < 0.05 ? '<0.1' : String(Math.round((dx + dy) * 10) / 10);
        const w = label.length * 8 + 12;
        return (
          <g key={i}>
            <path
              d={dx ? 'M' + x + ' ' + y + 'h' + dx : 'M' + x + ' ' + y + 'v' + dy}
              stroke={color}
              strokeWidth={1 / zoom}
            />
            <g transform={'translate(' + (x + dx / 2) + ' ' + (y + dy / 2) + ') scale(' + 1 / zoom + ')'}>
              <g transform={dx ? 'translate(0 -14)' : 'translate(' + (w / 2 + 5) + ' 0)'}>
                <rect x={-w / 2} y={-10} width={w} height={20} rx={5} fill={color} />
                <text
                  data-gap=""
                  fill="white"
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="12"
                  fontWeight="600"
                >
                  {label}
                </text>
              </g>
            </g>
          </g>
        );
      })}
    </svg>
  );
}
