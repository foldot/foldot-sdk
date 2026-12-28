import { useLayoutEffect, useMemo, useState } from 'react';
import { ChevronDown, RotateCcw, Scan, Plus, Eye, EyeOff } from 'kubai-icons-react/line';
import type { EditorContext } from './inspector';
import type { Shape } from './contract';
import { hex, paintChanges, paintScope } from './selection-colors';

export type PreviewColors = (updates: ReadonlyMap<string, Shape> | undefined) => void;

export function SelectionPalette({
  ctx,
  preview,
  onOpen,
}: {
  ctx: EditorContext;
  preview: PreviewColors;
  onOpen: (open: boolean) => void;
}) {
  const { board, selection } = ctx;
  const data = board.get();
  const scope = useMemo(
    () =>
      paintScope(
        data,
        selection.map((s) => s.id),
      ),
    [data, selection],
  );
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [style, create] = useState<string>();
  const [name, rename] = useState('');
  const [query, filter] = useState('');
  const [limit, more] = useState(32);
  const [open, expand] = useState(false);
  const [original, compare] = useState(false);
  const [error, warn] = useState('');
  const [baseline, remember] = useState<string>();
  // A collaborator may move an object while the user is choosing colors.
  // Only abort if the actual color targets or their bindings changed.
  const signature = useMemo(
    () =>
      open
        ? JSON.stringify(
            scope.layers.map(({ shape: s, fields }) => [
              s.id,
              s.style,
              s.instanceOf,
              fields.map((field) => [field, s[field]]),
            ]),
          )
        : undefined,
    [scope, open],
  );
  const stale = baseline !== undefined && signature !== baseline;
  const valid = Object.values(draft).every((v) => hex(v));
  const dirty = !!style || Object.keys(draft).length > 0;
  const edits = useMemo(
    () => (!dirty || !valid || stale ? [] : paintChanges(scope, draft)),
    [scope, draft, dirty, valid, stale],
  );
  useLayoutEffect(() => {
    if (!edits.length || original) return;
    preview(new Map(edits.map((s) => [s.id, s])));
    return () => preview(undefined);
  }, [edits, preview, original]);
  useLayoutEffect(() => {
    if (!open || (!scope.colors.length && !scope.protectedOriginals && !dirty)) return;
    onOpen(true);
    return () => onOpen(false);
  }, [open, onOpen, scope.colors.length, scope.protectedOriginals, dirty]);
  const { colors, protectedOriginals } = scope;
  if (!colors.length && !protectedOriginals && !dirty) return null;
  const targets = colors.find((c) => c.color === style)?.styleTargets ?? [];
  const naming = style !== undefined;
  const nameTaken = data.styles?.some((s) => s.name.toLowerCase() === name.trim().toLowerCase());
  const matches = colors.filter((c) => c.color.includes(query.trim().toLowerCase()));
  function cancel() {
    compare(false);
    create(undefined);
    rename('');
    setDraft({});
    remember(undefined);
    warn('');
  }
  function change(from: string, value?: string) {
    compare(false);
    const next = { ...draft };
    if (value === undefined || value.toLowerCase() === from) delete next[from];
    else next[from] = value;
    if (!Object.keys(next).length) cancel();
    else {
      setDraft(next);
      remember(baseline ?? signature);
      warn('');
    }
  }
  function apply() {
    if (stale || (!style && !edits.length)) return;
    if (style && (!name.trim() || nameTaken || !targets.length)) return;
    if (board.get() !== data) {
      warn('Selection changed. Cancel and try again.');
      return;
    }
    try {
      if (style) board.saveColor(name.trim(), style, targets);
      else board.edit(edits);
      cancel();
    } catch {
      warn('Unable to apply colors. Check the selection.');
    }
  }
  const changed = colors.filter((c) => draft[c.color] !== undefined && hex(draft[c.color]) !== c.color);
  return (
    <details
      className="pr-selection-colors"
      open={open}
      onToggle={(e) => {
        expand(e.currentTarget.open);
        if (!e.currentTarget.open) {
          cancel();
          filter('');
          more(32);
        }
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && dirty) {
          e.preventDefault();
          e.stopPropagation();
          cancel();
        }
      }}
    >
      <summary>
        Selection colors <span>{colors.length}</span>
        <ChevronDown trigger="parent" aria-hidden="true" />
      </summary>
      {open && (
        <div className="pr-palette-body">
          {protectedOriginals > 0 && (
            <small>Shared originals stay unchanged. Edit an original directly to update its instances.</small>
          )}
          {naming ? (
            <form
              className="pr-palette-footer"
              onSubmit={(e) => {
                e.preventDefault();
                apply();
              }}
            >
              <div className="pr-style-source">
                <i style={{ background: style }} aria-hidden="true" />
                {style.toUpperCase()}
              </div>
              <small>
                {stale
                  ? 'Colors changed. Cancel to see the latest selection.'
                  : `Link ${targets.length} unstyled ${targets.length === 1 ? 'layer' : 'layers'}. Existing styles and instance overrides stay unchanged.`}
              </small>
              <input
                autoFocus
                aria-label="New selection color name"
                placeholder="Name this style"
                value={name}
                onChange={(e) => rename(e.currentTarget.value)}
                maxLength={100}
              />
              {nameTaken && <small role="alert">Choose a different style name.</small>}
              {error && <small role="alert">{error}</small>}
              <div>
                <button type="button" onClick={cancel}>
                  Cancel
                </button>
                <button type="submit" disabled={stale || !name.trim() || nameTaken || !targets.length}>
                  Create style
                </button>
              </div>
            </form>
          ) : (
            <>
              {(colors.length > 8 || query) && (
                <input
                  type="search"
                  aria-label="Filter selection colors"
                  placeholder="Find hex color"
                  value={query}
                  onChange={(e) => {
                    filter(e.target.value);
                    more(32);
                  }}
                />
              )}
              {colors.length > 0 && (
                <small>Edit a color or select its layers by count. Use + to save a style.</small>
              )}
              <div className="pr-palette-rows">
                {matches.slice(0, limit).map(({ color, layerIds, styleTargets }) => {
                  const value = draft[color] ?? color.toUpperCase();
                  const code = color.toUpperCase();
                  const label =
                    layerIds.length + ' ' + (layerIds.length === 1 ? 'layer' : 'layers') + ' using ' + code;
                  return (
                    <div key={color} className="pr-palette-row">
                      <input
                        type="color"
                        aria-label={'Pick color ' + code}
                        value={hex(value) ?? color}
                        disabled={stale}
                        onChange={(e) => change(color, e.target.value)}
                      />
                      <input
                        type="text"
                        aria-label={'Replace color ' + code}
                        value={value}
                        title={'Original color ' + code}
                        disabled={stale}
                        autoComplete="off"
                        maxLength={7}
                        spellCheck={false}
                        aria-invalid={!hex(value)}
                        onChange={(e) => change(color, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                            e.preventDefault();
                            apply();
                          }
                        }}
                      />
                      {!dirty && styleTargets.length > 0 && (data.styles?.length ?? 0) < 1000 ? (
                        <button
                          className="pr-style-link"
                          title={'Create style from ' + code}
                          aria-label={'Create style from ' + code}
                          type="button"
                          onClick={() => {
                            create(color);
                            remember(signature);
                          }}
                        >
                          <Plus trigger="auto" />
                        </button>
                      ) : draft[color] !== undefined ? (
                        <span
                          className="pr-palette-original"
                          title={'Original ' + code}
                          style={{ background: color }}
                        />
                      ) : (
                        <span />
                      )}
                      {draft[color] !== undefined ? (
                        <button
                          type="button"
                          className="pr-palette-reset"
                          aria-label={'Restore ' + code}
                          title={'Restore ' + code}
                          onClick={() => change(color)}
                        >
                          <RotateCcw trigger="auto" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          title={'Select ' + label}
                          aria-label={'Select ' + label}
                          disabled={dirty}
                          onClick={() => ctx.select(layerIds)}
                        >
                          <Scan trigger="auto" />
                          {layerIds.length}
                        </button>
                      )}
                    </div>
                  );
                })}
                {colors.length > 0 && !matches.length && <small>No matching colors</small>}
              </div>
              {matches.length > limit && (
                <button type="button" onClick={() => more(limit + 32)}>
                  Show more colors
                </button>
              )}
              {dirty && (
                <div className="pr-palette-footer">
                  <small role="status">
                    {stale
                      ? 'Colors changed. Cancel to see the latest selection.'
                      : !valid
                        ? 'Enter 3 or 6 hex digits.'
                        : original
                          ? 'Showing original colors'
                          : `Previewing ${edits.length} ${edits.length === 1 ? 'layer' : 'layers'}`}
                  </small>
                  {changed.some((c) => c.linked > 0) && (
                    <small>Changed colors detach from shared styles.</small>
                  )}
                  {changed.some((c) => c.instances > 0) && <small>Instance changes become overrides.</small>}
                  {error && <small role="alert">{error}</small>}
                  <div className="pr-palette-compare">
                    <button
                      type="button"
                      aria-label="Show original colors"
                      title={original ? 'Show preview' : 'Show original colors'}
                      aria-pressed={original}
                      disabled={!edits.length}
                      onClick={() => compare((v) => !v)}
                    >
                      {original ? <EyeOff trigger="auto" /> : <Eye trigger="auto" />}
                    </button>
                    <button type="button" onClick={cancel}>
                      Cancel
                    </button>
                    <button type="button" disabled={!edits.length} onClick={apply}>
                      Apply colors
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </details>
  );
}
