import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, X } from 'kubai-icons-react/line';
import { firstSheet } from './contract';
import type { Board, Shape } from './model';
import { similarLayers, similarAttributes, type SimilarAttribute, type SimilarScope } from './similar';
import { layerTitle } from './layer-names';
import { shortcutLabel } from './controls';

const labels: Record<SimilarAttribute, string> = {
  type: 'Type',
  fill: 'Fill',
  stroke: 'Stroke color',
  'text style': 'Text style',
  name: 'Layer name',
  size: 'Size',
  text: 'Text',
  opacity: 'Opacity',
  component: 'Component',
};

export function SimilarDialog({
  board,
  reference,
  page,
  close,
  apply,
}: {
  board: Board;
  reference: string;
  page: string;
  close: () => void;
  apply: (ids: string[], zoom: boolean) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [base, refresh] = useState(board.get);
  const [parent] = useState(() => base.shapes.find((s) => s.id === reference)?.parent);
  const [scope, choose] = useState<SimilarScope>('page');
  const [keys, setKeys] = useState<SimilarAttribute[]>(['type']);
  const [omit, exclude] = useState<Set<string>>(new Set());
  const [zoom, fit] = useState(false);
  const [limit, more] = useState(40);
  const stale = base !== board.get();
  const items = useMemo(() => new Map(base.shapes.map((s) => [s.id, s])), [base]);
  const anchor = items.get(reference);
  const options = anchor ? similarAttributes(anchor) : [];
  const matches = useMemo(
    () => similarLayers(base.shapes, reference, keys, scope),
    [base, reference, keys, scope],
  );
  const selected = matches.filter((id) => !omit.has(id));
  const moved =
    anchor && ((anchor.page ?? firstSheet.id) !== page || (scope !== 'page' && anchor.parent !== parent));
  const unavailable = !anchor || moved || (keys.length > 0 && !matches.length);
  // Keep the reference visible even when it occurs after the first batch.
  const shown = matches.filter((id) => id !== reference).slice(0, limit - 1);
  if (matches.length) shown.unshift(reference);
  const title = (s: Shape) => layerTitle(s).replace(/\s+/g, ' ').slice(0, 160);

  useLayoutEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  useLayoutEffect(() => {
    const selector = stale ? 'button[type=submit]' : unavailable ? 'header button' : '[aria-pressed=true]';
    dialog.current?.querySelector<HTMLButtonElement>(selector)?.focus({ preventScroll: true });
  }, [stale, unavailable]);
  function submit() {
    if (stale) {
      refresh(board.get());
      more(40);
      return;
    }
    if (!unavailable && board.get() === base && selected.length) apply(selected, zoom);
  }
  return (
    <dialog
      className="pr-insert-step pr-similar"
      aria-label="Select similar"
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
          e.preventDefault();
          if (!e.repeat && !e.nativeEvent.isComposing) submit();
        }
      }}
      onPaste={(e) => e.stopPropagation()}
      onCopy={(e) => e.stopPropagation()}
      onCut={(e) => e.stopPropagation()}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <header>
          <h2>Select similar</h2>
          <button type="button" aria-label="Close selection preview" onClick={close}>
            <X trigger="auto" />
          </button>
        </header>
        <div className="pr-step-body">
          {stale ? (
            <p role="alert">The board changed. Refresh to check the matches again.</p>
          ) : unavailable ? (
            <p role="alert">
              The reference layer or its properties changed. Close and select a visible, unlocked layer.
            </p>
          ) : (
            <>
              <div className="pr-similar-scope" role="group" aria-label="Search within">
                {(
                  [
                    ['page', 'Page'],
                    ['frame', 'Frame'],
                    ['siblings', 'Siblings'],
                  ] as const
                ).map(
                  ([id, label]) =>
                    (id !== 'frame' || anchor.parent) && (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={scope === id}
                        onClick={() => {
                          choose(id);
                          more(40);
                        }}
                      >
                        {label}
                      </button>
                    ),
                )}
              </div>
              <section>
                <p className="pr-similar-caption">Match all selected properties</p>
                <div className="pr-similar-keys" role="group" aria-label="Match properties">
                  {options.map((key) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={keys.includes(key)}
                      onClick={() => {
                        setKeys(keys.includes(key) ? keys.filter((k) => key !== k) : [...keys, key]);
                        more(40);
                      }}
                    >
                      <Check trigger="parent" aria-hidden="true" />
                      {labels[key]}
                    </button>
                  ))}
                </div>
              </section>
              <section className="pr-similar-results">
                <div className="pr-similar-count">
                  <strong role="status" aria-live="polite">
                    {keys.length
                      ? selected.length + ' of ' + matches.length + ' selected'
                      : 'Choose a property'}
                  </strong>
                  {!!matches.length && (
                    <button
                      type="button"
                      onClick={() => exclude(selected.length ? new Set(matches) : new Set())}
                    >
                      {selected.length ? 'Clear' : 'All'}
                    </button>
                  )}
                </div>
                {!!matches.length && (
                  <div
                    key={scope + keys.join()}
                    className="pr-similar-list"
                    role="group"
                    aria-label="Matching layers"
                  >
                    {shown.map((id) => {
                      const item = items.get(id)!;
                      const parent = item.parent && items.get(item.parent);
                      return (
                        <label key={id}>
                          <input
                            type="checkbox"
                            checked={!omit.has(id)}
                            onChange={() => {
                              const next = new Set(omit);
                              if (next.has(id)) next.delete(id);
                              else next.add(id);
                              exclude(next);
                            }}
                          />
                          <span title={title(item)}>{title(item)}</span>
                          {id === reference ? (
                            <b>Reference</b>
                          ) : (
                            <small>{parent ? title(parent) : item.kind}</small>
                          )}
                        </label>
                      );
                    })}
                    {matches.length > limit && (
                      <button type="button" onClick={() => more(limit + 40)}>
                        Show more
                      </button>
                    )}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
        <footer>
          {!stale && !unavailable && (
            <label>
              <input type="checkbox" checked={zoom} onChange={(e) => fit(e.target.checked)} />
              Zoom to fit
            </label>
          )}
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button
            type="submit"
            disabled={!stale && (unavailable || !selected.length)}
            title={shortcutLabel('Ctrl Enter')}
          >
            {stale ? 'Refresh' : 'Select'}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
