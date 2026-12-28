import { useState } from 'react';
import { Component as Boxes, Plus, X } from 'kubai-icons-react/line';
import { hasVariantConflict, canBeVariant, type Shape, type VariantSet, type Board } from './model';
import {
  availableVariants,
  createVariantSet,
  duplicateVariant,
  dissolveVariantSet,
  removeVariant,
  renameVariantSet,
  setVariantValues,
  switchVariant,
  variantCaption,
} from './variants';

type Props = {
  reveal: (id: string) => boolean;
  board: Board;
  selection: readonly Shape[];
  index: Map<string, Shape>;
};
function SetEditor({
  items,
  board,
  set,
  close,
  renaming = false,
}: {
  items: readonly Shape[];
  board: Board;
  set?: VariantSet;
  close: () => void;
  renaming?: boolean;
}) {
  const names = items.map((s) => (s.name || s.text || s.kind).trim().slice(0, 80));
  const signature = JSON.stringify([set?.name, set?.axes, items.map((s) => s.variantValues)]);
  const [initial] = useState(signature);
  const stale = signature !== initial;
  const [name, change] = useState(set?.name ?? '');
  const [axes, properties] = useState(set?.axes ?? ['State']);
  const [rows, values] = useState(() =>
    items.map(
      (s, i) =>
        s.variantValues ??
        axes.map((_, j) =>
          j ? 'Default' : names[i] && names.indexOf(names[i]) === i ? names[i] : 'Variant ' + (i + 1),
        ),
    ),
  );
  const [error, report] = useState('');
  const members = items.map((s, i) => ({ id: s.id, values: rows[i] }));
  const submit = () => {
    if (stale) return;
    try {
      if (!set) createVariantSet(board, name, axes, members);
      else if (renaming) renameVariantSet(board, set.id, name, axes);
      else setVariantValues(board, set.id, members);
      close();
    } catch (e) {
      report(e instanceof Error ? e.message : 'Could not save this set.');
    }
  };
  return (
    <form
      className="pr-variant-editor"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {(!set || renaming) && (
        <>
          <label>
            Set name
            <input
              autoFocus
              placeholder="Button"
              maxLength={80}
              required
              value={name}
              onChange={(e) => change(e.target.value)}
            />
          </label>
          {axes.map((axis, i) => (
            <div className="pr-variant-axis" key={i}>
              <label>
                Property {i + 1}
                <input
                  required
                  maxLength={80}
                  value={axis}
                  onChange={(e) => properties(axes.map((k, j) => (j === i ? e.target.value : k)))}
                />
              </label>
              {!set && i > 0 && (
                <button
                  type="button"
                  aria-label={'Remove property ' + (i + 1)}
                  onClick={() => {
                    properties(axes.filter((_, k) => k !== i));
                    values(rows.map((row) => row.filter((_, k) => k !== i)));
                  }}
                >
                  <X trigger="auto" size={14} />
                </button>
              )}
            </div>
          ))}
          {!set && axes.length < 6 && (
            <button
              type="button"
              onClick={() => {
                properties([...axes, '']);
                values(rows.map((row) => [...row, 'Default']));
              }}
            >
              <Plus trigger="auto" size={14} />
              Add property
            </button>
          )}
        </>
      )}
      {!renaming &&
        items.map((s, i) => (
          <fieldset key={s.id}>
            <legend>
              <i style={{ background: s.kind === 'text' ? s.ink : s.fill }} />
              {i + 1}. {names[i]}
            </legend>
            {axes.map((axis, j) => (
              <label key={j}>
                {axis || 'Value'}
                <input
                  aria-label={(axis || 'Property ' + (j + 1)) + ' for variant ' + (i + 1)}
                  required
                  maxLength={80}
                  value={rows[i][j]}
                  onChange={(e) =>
                    values(
                      rows.map((row, k) =>
                        k === i ? row.map((v, l) => (l === j ? e.target.value : v)) : row,
                      ),
                    )
                  }
                />
              </label>
            ))}
          </fieldset>
        ))}
      {stale && (
        <small role="alert">
          Variant settings changed. Copy your draft, then cancel and reopen to see the new values.
        </small>
      )}
      {error && <small role="alert">{error}</small>}
      <div className="pr-inspect-grid">
        <button type="button" onClick={close}>
          Cancel
        </button>
        <button type="submit" disabled={stale}>
          {!set ? 'Create set' : renaming ? 'Rename' : 'Save values'}
        </button>
      </div>
    </form>
  );
}

function Choices({
  set,
  masters,
  board,
  selection,
}: {
  set: VariantSet;
  masters: Shape[];
  board: Board;
  selection: readonly Shape[];
}) {
  const choices = availableVariants(board, set.id);
  const [error, report] = useState('');
  const seen = new Set<string>();
  const duplicate = choices.some((v) => {
    const key = JSON.stringify(v.variantValues);
    if (seen.has(key)) return true;
    seen.add(key);
    return false;
  });
  return (
    <>
      {set.axes.map((axis, i) => {
        const current = masters[0].variantValues![i];
        const mixed = masters.some((v) => v.variantValues![i] !== current);
        const options = new Set([...masters, ...choices].map((s) => s.variantValues![i]));
        // Each candidate must exist for all other property combinations selected.
        const rest = (s: Shape) => JSON.stringify(s.variantValues!.filter((_, j) => i !== j));
        const needed = new Set(masters.map(rest));
        const coverage = new Map<string, Set<string>>();
        for (const candidate of choices) {
          const key = rest(candidate);
          if (!needed.has(key)) continue;
          const value = candidate.variantValues![i];
          if (!coverage.has(value)) coverage.set(value, new Set());
          coverage.get(value)!.add(key);
        }
        return (
          <label className="pr-swap" key={axis}>
            {axis}
            <select
              aria-label={'Variant ' + axis}
              value={mixed ? '' : current}
              onChange={(e) => {
                try {
                  switchVariant(
                    board,
                    selection.map((s) => s.id),
                    { [axis]: e.target.value },
                  );
                  report('');
                } catch (e) {
                  report(e instanceof Error ? e.message : 'Cannot switch variant.');
                }
              }}
            >
              {mixed && (
                <option disabled value="">
                  Mixed
                </option>
              )}
              {[...options].map((option) => {
                const possible = coverage.get(option)?.size === needed.size;
                return (
                  <option key={option} value={option} disabled={!possible}>
                    {option}
                  </option>
                );
              })}
            </select>
          </label>
        );
      })}
      {selection.some(hasVariantConflict) && (
        <>
          <small role="alert">
            These changes don’t match a single variant. Showing the original until you choose a combination.
          </small>
          <button
            onClick={() => {
              try {
                switchVariant(
                  board,
                  selection.map((s) => s.id),
                  {},
                );
                report('');
              } catch (e) {
                report(e instanceof Error ? e.message : 'Choose another combination.');
              }
            }}
          >
            Keep displayed variant
          </button>
        </>
      )}
      {duplicate && <small>Duplicate combinations. Use Swap component to choose an original.</small>}
      {error && <small role="alert">{error}</small>}
    </>
  );
}

export function VariantPanel({ board, selection, index, reveal }: Props) {
  const [step, choose] = useState('');
  const [error, report] = useState('');
  const first = selection[0];
  const definitions = board.get().variantSets ?? [];
  const sources = selection.map((s) => (s.instanceOf ? index.get(s.instanceOf)! : s));
  const set = definitions.find((t) => t.id === sources[0]?.variantSet);
  const close = () => {
    choose('');
    report('');
  };
  const action = (run: () => void) => {
    try {
      run();
      close();
    } catch (e) {
      report(e instanceof Error ? e.message : 'Cannot edit the variant.');
    }
  };
  if (set && sources.every((s) => s?.variantSet === set.id)) {
    const instances = selection.every((s) => s.instanceOf);
    if (!instances && selection.some((s) => s.instanceOf)) return null;
    return (
      <div className="pr-variants">
        <b>
          <Boxes trigger="auto" size={16} />
          {set.name}
        </b>
        {instances ? (
          <Choices board={board} selection={selection} masters={sources} set={set} />
        ) : step === 'edit' || step === 'rename' ? (
          <SetEditor
            key={step}
            renaming={step === 'rename'}
            items={selection}
            board={board}
            set={set}
            close={close}
          />
        ) : step === 'dissolve' ? (
          <>
            <small>Keep all originals and their instances but remove the set and property controls?</small>
            <div className="pr-inspect-grid">
              <button onClick={close}>Cancel</button>
              <button onClick={() => action(() => dissolveVariantSet(board, set.id))}>Dissolve</button>
            </div>
          </>
        ) : (
          <>
            <small>
              {board.query({ variantSet: set.id }).length} variants · {set.axes.join(' / ')}
            </small>
            {selection.length === 1 && <span>{variantCaption(first)}</span>}
            {selection.length === 1 && !first.group && (
              <button onClick={() => action(() => reveal(duplicateVariant(board, first.id)))}>
                <Plus trigger="auto" size={14} />
                Add variant
              </button>
            )}
            <button onClick={() => choose('edit')}>Edit variant values</button>
            <button onClick={() => choose('rename')}>Rename set or properties</button>
            {selection.length === 1 && (
              <button onClick={() => action(() => removeVariant(board, first.id))}>Remove from set</button>
            )}
            <button onClick={() => choose('dissolve')}>Dissolve set</button>
          </>
        )}
        {error && <small role="alert">{error}</small>}
      </div>
    );
  }
  if (!selection.every((s) => s.kind === first.kind && !s.group && !s.variantSet && canBeVariant(s)))
    return null;
  const compatible = definitions.filter((set) => set.kind === first.kind);
  if (selection.length < 2 && !compatible.length) return null;
  const chosen = compatible.find((t) => 'set:' + t.id === step);
  return (
    <div className="pr-variants">
      {step === 'new' || chosen ? (
        <SetEditor items={selection} board={board} set={chosen} close={close} />
      ) : (
        <>
          {selection.length > 1 && (
            <button onClick={() => choose('new')}>
              <Boxes trigger="auto" size={16} />
              Combine as variants
            </button>
          )}
          {!!compatible.length && (
            <select aria-label="Add to variant set" value="" onChange={(e) => choose(e.target.value)}>
              <option value="" disabled>
                Add to variant set…
              </option>
              {compatible.map((t) => (
                <option key={t.id} value={'set:' + t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          )}
        </>
      )}
    </div>
  );
}
