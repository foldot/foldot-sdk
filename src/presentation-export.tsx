import { useMemo, useState } from 'react';
import { Play, ChevronDown, Sync as RefreshCw } from 'kubai-icons-react/line';
import type { Board } from './model';
import { prototypeUpdates, type PrototypeUpdate } from './storyboard';
import { ancestors, firstSheet, type DocumentData, type Shape } from './contract';
import { presentationDocument, prototypeFlow, type Presentation } from './presentation';

function summary(update: PrototypeUpdate) {
  const { changes, kept, connected } = update;
  if (update.unavailable) return 'Could not check linked screens';
  return [
    changes && (changes === 1 ? '1 change' : changes + ' changes'),
    connected && (connected === 1 ? '1 new step' : connected + ' new steps'),
    kept && kept + ' kept',
  ]
    .filter(Boolean)
    .join(' · ');
}

export function PresentationExport({
  board,
  review,
  data,
  page,
  frames,
  selected,
  preview,
  download,
}: {
  board: Board;
  review: (frameId: string, trigger: HTMLButtonElement) => void;
  data: DocumentData;
  page: string;
  frames: Shape[];
  selected?: string;
  preview: (presentation: Presentation) => void;
  download: (presentation: Presentation) => void;
}) {
  const starts = frames.filter((f) => f.flowName);
  const names = new Map<string, number>();
  for (const f of starts) names.set(f.flowName!, (names.get(f.flowName!) ?? 0) + 1);
  const [previewed, remember] = useState<DocumentData>();
  const [start, choose] = useState(() => {
    if (!selected) return starts[0]?.id ?? '';
    const current = frames.find((f) => f.id === selected);
    // A selected generated screen still belongs to the prototype. Prefer
    // its entry rather than including the source diagram via page scope.
    return (
      starts.find((f) => f.id === selected)?.id ?? starts.find((f) => f.id === current?.storyRoot)?.id ?? ''
    );
  });
  const flow = useMemo(
    () =>
      start
        ? prototypeFlow(
            data.shapes.filter((s) => (s.page ?? firstSheet.id) === page),
            start,
          )
        : undefined,
    [data, page, start],
  );
  const included = start ? (flow?.frames ?? []) : frames;
  const sourceFrames = useMemo(() => {
    const ids = new Map(data.shapes.map((s) => [s.id, s]));
    const owners = new Set<string>();
    for (const frame of frames) {
      if (!frame.sourceNote) continue;
      const source = ids.get(frame.sourceNote);
      if (!source?.parent) continue;
      const top = ancestors(source, ids).at(-1);
      if (top) owners.add(top.id);
    }
    return owners;
  }, [frames, data]);
  const exposed = included.filter((f) => sourceFrames.has(f.id));
  const disabled = !included.length;
  const updates = useMemo(() => {
    if (!included.some((f) => f.sourceNote)) return [];
    const ids = new Map(frames.map((s) => [s.id, s]));
    return prototypeUpdates(
      board,
      included.map((f) => f.id),
    ).map((update) => {
      const frame = ids.get(update.frameId)!;
      const root = ids.get(frame.storyRoot ?? frame.id);
      return { ...update, name: root?.flowName || root?.text || frame.text || 'Prototype' };
    });
  }, [board, data, frames, included]);
  function build() {
    return presentationDocument(data, page, start || selected, start ? 'flow' : 'page');
  }
  return (
    <section className="pr-presentation-export" aria-label="Presentation settings">
      <label>
        Include
        <select
          aria-label="Presentation scope"
          value={start}
          onChange={(e) => {
            choose(e.target.value);
            remember(undefined);
          }}
        >
          <option value="">All visible frames</option>
          {start && !flow && (
            <option value={start} disabled>
              Start unavailable
            </option>
          )}
          {starts.length > 0 && (
            <optgroup label="Flows">
              {starts.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.flowName}
                  {names.get(f.flowName!)! > 1 ? ' · ' + f.text : ''}
                </option>
              ))}
            </optgroup>
          )}
          {frames.length > starts.length && (
            <optgroup label="Follow links from">
              {frames.map(
                (f, i) =>
                  !f.flowName && (
                    <option key={f.id} value={f.id}>
                      {i + 1}. {f.text || 'Frame'}
                    </option>
                  ),
              )}
            </optgroup>
          )}
        </select>
      </label>
      {disabled ? (
        <small role="status">
          {start
            ? 'Starting frame unavailable. Choose a new scope.'
            : 'Add a visible frame to present this page.'}
        </small>
      ) : (
        <details>
          <summary>
            {included.length} of {frames.length} {frames.length === 1 ? 'frame' : 'frames'} included
            <ChevronDown trigger="parent" aria-hidden="true" />
          </summary>
          <ol>
            {included.map((f) => (
              <li key={f.id}>{f.text || 'Frame'}</li>
            ))}
          </ol>
        </details>
      )}
      {exposed.length > 0 && (
        <small role="status" className="pr-source-warning">
          Includes {exposed.length === 1 ? 'source frame' : 'source frames'} ·{' '}
          {exposed.map((f) => f.text || 'Untitled frame').join(' · ')}.
          {!start && starts.length > 0 ? ' Choose a flow to share only its linked screens.' : ''}
        </small>
      )}
      {updates.length > 0 && (
        <section className="pr-source-updates" aria-label="Linked prototypes">
          <strong>Linked prototypes</strong>
          {updates.map((update) => (
            <button
              type="button"
              key={update.frameId}
              onClick={(e) => review(update.frameId, e.currentTarget)}
            >
              <RefreshCw trigger="auto" aria-hidden="true" />
              <span>
                Review {update.name}
                <small>{summary(update)}</small>
              </span>
            </button>
          ))}
          <small role="status">Exports use the current screens.</small>
        </section>
      )}
      <div>
        <button aria-label="Presentation HTML" disabled={disabled} onClick={() => download(build())}>
          Presentation HTML
        </button>
        <button
          aria-label="Preview presentation"
          title="Preview presentation"
          disabled={disabled}
          onClick={() => {
            remember(data);
            preview(build());
          }}
        >
          <Play trigger="auto" />
        </button>
      </div>
      {previewed && previewed !== data && !disabled && (
        <small role="status">Board updated since preview. Export uses the latest version.</small>
      )}
      <small>Playback only. Includes original images, even cropped areas.</small>
    </section>
  );
}
