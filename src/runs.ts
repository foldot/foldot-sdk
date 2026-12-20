import type { Mark, Format } from './contract';
export function textRuns(text: string, marks: Mark[] = [], offset = 0) {
  const events = new Map<number, { key: Format; delta: number }[]>();
  const add = (at: number, key: Format, delta: number) => {
    const group = events.get(at) ?? [];
    group.push({ key, delta });
    events.set(at, group);
  };
  for (const m of marks) {
    const start = Math.max(0, m.start - offset),
      end = Math.min(text.length, m.end - offset);
    if (start >= end) continue;
    add(start, m.format, 1);
    add(end, m.format, -1);
  }
  const runs: { text: string; formats: Format[] }[] = [];
  const active = new Map<Format, number>();
  let start = 0;
  for (const [end, group] of [...events].sort(([a], [b]) => a - b)) {
    if (start < end) runs.push({ text: text.slice(start, end), formats: [...active.keys()] });
    for (const { key, delta } of group) {
      const count = (active.get(key) ?? 0) + delta;
      if (count) active.set(key, count);
      else active.delete(key);
    }
    start = end;
  }
  if (start < text.length) runs.push({ text: text.slice(start), formats: [] });
  return runs;
}
export function decoration(keys: Format[]) {
  return [keys.includes('underline') ? 'underline' : '', keys.includes('strike') ? 'line-through' : '']
    .filter(Boolean)
    .join(' ');
}

// A textarea owns a local draft until blur. Merge disjoint replacements against
// the text seen on focus, and never silently overwrite overlapping changes.
export function mergeDraft(base: string, local: string, remote: string) {
  if (local === remote || base === remote) return local;
  if (base === local) return remote;
  const source = Array.from(base);
  function change(value: string) {
    const next = Array.from(value);
    let a = 0,
      b = 0;
    while (a < source.length && source[a] === next[a]) a++;
    while (
      b < source.length - a &&
      b < next.length - a &&
      source[source.length - 1 - b] === next[next.length - 1 - b]
    )
      b++;
    return { start: a, end: source.length - b, insert: next.slice(a, next.length - b) };
  }
  const [left, right] = [change(local), change(remote)].sort((a, b) => a.start - b.start || a.end - b.end);
  if (left.end > right.start || left.start === right.start) return undefined;
  return [
    ...source.slice(0, left.start),
    ...left.insert,
    ...source.slice(left.end, right.start),
    ...right.insert,
    ...source.slice(right.end),
  ].join('');
}
