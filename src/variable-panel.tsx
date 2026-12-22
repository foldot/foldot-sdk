import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import type { Board, Shape, PrototypeVariable, VariableValue, Condition } from './model';

function ValueField({
  label,
  value,
  commit,
}: {
  label: string;
  value: VariableValue;
  commit: (v: VariableValue) => void;
}) {
  if (typeof value === 'boolean')
    return (
      <label>
        {label}
        <select value={String(value)} onChange={(e) => commit(e.target.value === 'true')}>
          <option value="true">True</option>
          <option value="false">False</option>
        </select>
      </label>
    );
  return (
    <label>
      {label}
      <input
        key={JSON.stringify(value)}
        type={typeof value === 'number' ? 'number' : 'text'}
        step="any"
        maxLength={256}
        defaultValue={value}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === 'Escape') {
            e.stopPropagation();
            e.currentTarget.value = String(value);
            e.currentTarget.blur();
          }
          if (e.key === 'Enter') {
            e.preventDefault();
            e.currentTarget.blur();
          }
        }}
        onBlur={(e) => {
          const el = e.currentTarget;
          const next = typeof value === 'number' ? el.valueAsNumber : el.value;
          if (typeof next === 'number' && (!Number.isFinite(next) || Math.abs(next) >= 1e8)) {
            el.value = String(value);
            return;
          }
          if (next !== value) commit(next);
        }}
      />
    </label>
  );
}

function VariableForm({
  board,
  original,
  close,
}: {
  board: Board;
  original?: PrototypeVariable;
  close: () => void;
}) {
  const [name, rename] = useState(original?.name ?? '');
  const [kind, pick] = useState<string>(original ? typeof original.initial : 'boolean');
  const [initial, change] = useState(String(original?.initial ?? false));
  const [error, warn] = useState('');
  const value = kind === 'boolean' ? initial === 'true' : kind === 'number' ? Number(initial) : initial;
  function submit() {
    if (
      !name.trim() ||
      (kind === 'number' && (!initial.trim() || !Number.isFinite(value) || Math.abs(Number(value)) >= 1e8))
    ) {
      warn('Enter a name and a valid initial value.');
      return;
    }
    try {
      if (original) {
        const live = board.get().variables?.find((v) => v.id === original.id);
        if (!live || live.name !== original.name || live.initial !== original.initial) {
          warn('Variable changed. Cancel and reopen to see the latest value.');
          return;
        }
        board.updateVariable(original.id, { name, initial: value });
      } else board.createVariable(name, value);
      close();
    } catch {
      warn('Choose a unique name and a valid value.');
    }
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          close();
        }
      }}
    >
      <label>
        Variable name
        <input
          autoFocus
          maxLength={80}
          placeholder="e.g. Tickets"
          value={name}
          onChange={(e) => rename(e.target.value)}
        />
      </label>
      {!original && (
        <label>
          Type
          <select
            aria-label="Variable type"
            value={kind}
            onChange={(e) => {
              const v = e.target.value;
              pick(v);
              change(v === 'number' ? '0' : v === 'boolean' ? 'false' : '');
            }}
          >
            <option value="boolean">Boolean</option>
            <option value="number">Number</option>
            <option value="string">Text</option>
          </select>
        </label>
      )}
      <label>
        Initial value
        {kind === 'boolean' ? (
          <select value={initial} onChange={(e) => change(e.target.value)}>
            <option value="false">False</option>
            <option value="true">True</option>
          </select>
        ) : (
          <input
            type={kind === 'number' ? 'number' : 'text'}
            maxLength={256}
            step="any"
            value={initial}
            onChange={(e) => change(e.target.value)}
          />
        )}
      </label>
      {error && <small role="alert">{error}</small>}
      <div className="pr-variable-row">
        <button type="button" onClick={close}>
          Cancel
        </button>
        <button type="submit">{original ? 'Save variable' : 'Create variable'}</button>
      </div>
    </form>
  );
}

const comparisons = {
  eq: 'Equals',
  ne: 'Does not equal',
  lt: 'Less than',
  lte: 'At most',
  gt: 'Greater than',
  gte: 'At least',
};

export function VariablePanel({ board, item, frames = [] }: { board: Board; item: Shape; frames?: Shape[] }) {
  const [editing, edit] = useState<PrototypeVariable | 'new'>();
  const [removing, remove] = useState<string>();
  const [error, warn] = useState('');
  const data = board.get(),
    list = data.variables ?? [];
  const lookup = (id: string) => list.find((v) => v.id === id);
  const action = item.assignment,
    test = item.condition;
  const current = action && lookup(action.variable);
  const choices = frames.filter((f) => f.id !== item.to);
  const canBranch =
    frames.some((f) => f.id === item.to) &&
    (!item.interaction || item.interaction.action === 'navigate') &&
    choices.length > 0;
  const options = list.map((v) => (
    <option key={v.id} value={v.id}>
      {v.name}
    </option>
  ));
  function update(patch: Partial<Shape>) {
    try {
      const live = board.get().shapes.find((s) => s.id === item.id);
      if (!live || live.locked) throw Error();
      board.update(item.id, patch);
      warn('');
    } catch {
      warn('This layer changed. Check its current settings.');
    }
  }
  return (
    <details className="pr-variables">
      <summary>
        Prototype variables <span>{list.length}</span>
      </summary>
      <div>
        {!!list.length && item.parent && (
          <>
            {['text', 'note', 'button', 'ellipse', 'rect'].includes(item.kind) && (
              <>
                <label>
                  Show value
                  <select
                    value={item.displayVariable ?? ''}
                    onChange={(e) => update({ displayVariable: e.target.value || undefined })}
                  >
                    <option value="">Original text</option>
                    {options}
                  </select>
                </label>
                {item.displayVariable && (
                  <small>During playback, this replaces the label or its {'{{value}}'} placeholder.</small>
                )}
              </>
            )}
            <label>
              Set on click
              <select
                value={action?.variable ?? ''}
                onChange={(e) => {
                  const v = lookup(e.target.value);
                  update({ assignment: v ? { variable: v.id, op: 'set', value: v.initial } : undefined });
                }}
              >
                <option value="">No change</option>
                {options}
              </select>
            </label>
            {action && current && (
              <div className="pr-variable-fields">
                <label>
                  Operation
                  <select
                    value={action.op}
                    onChange={(e) => {
                      const op = e.target.value;
                      const variable = current.id;
                      update({
                        assignment:
                          op === 'toggle'
                            ? { op, variable }
                            : op === 'add'
                              ? { op, variable, value: 1 }
                              : { op: 'set', variable, value: current.initial },
                      });
                    }}
                  >
                    <option value="set">Set</option>
                    {typeof current.initial === 'number' && <option value="add">Add</option>}
                    {typeof current.initial === 'boolean' && <option value="toggle">Toggle</option>}
                  </select>
                </label>
                {action.op !== 'toggle' && (
                  <ValueField
                    label={action.op === 'add' ? 'Amount' : 'Set value'}
                    value={action.value}
                    commit={(value) =>
                      update({
                        assignment:
                          action.op === 'add' ? { ...action, value: Number(value) } : { ...action, value },
                      })
                    }
                  />
                )}
              </div>
            )}
            {(canBranch || test) && (
              <label>
                Branch on
                <select
                  value={test?.variable ?? ''}
                  onChange={(e) => {
                    const v = lookup(e.target.value);
                    update({
                      condition: v
                        ? {
                            variable: v.id,
                            op: 'eq',
                            value: v.initial,
                            otherwise: test?.otherwise ?? choices[0].id,
                          }
                        : undefined,
                    });
                  }}
                >
                  <option value="">Always go to destination</option>
                  {options}
                </select>
              </label>
            )}
            {test && (
              <>
                <div className="pr-variable-fields">
                  <label>
                    Compare
                    <select
                      value={test.op}
                      onChange={(e) =>
                        update({ condition: { ...test, op: e.target.value as Condition['op'] } })
                      }
                    >
                      {Object.entries(comparisons)
                        .filter(([id]) => id === 'eq' || id === 'ne' || typeof test.value === 'number')
                        .map(([id, label]) => (
                          <option key={id} value={id}>
                            {label}
                          </option>
                        ))}
                    </select>
                  </label>
                  <ValueField
                    label="Test value"
                    value={test.value}
                    commit={(value) => update({ condition: { ...test, value } })}
                  />
                </div>
                <label>
                  Otherwise
                  <select
                    value={test.otherwise}
                    onChange={(e) => update({ condition: { ...test, otherwise: e.target.value } })}
                  >
                    {!choices.some((f) => f.id === test.otherwise) && (
                      <option value={test.otherwise} disabled>
                        Choose a different frame
                      </option>
                    )}
                    {choices.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name || f.text || 'Frame'}
                      </option>
                    ))}
                  </select>
                </label>
                <small>
                  {action ? 'Set the value first. ' : ''}A match follows Destination. The dashed link shows
                  the other path.
                </small>
              </>
            )}
            {!canBranch && !test && (
              <small>To branch, choose Navigate to and add two destination frames.</small>
            )}
          </>
        )}
        {error && <small role="alert">{error}</small>}
        <b>Board variables</b>
        <small>Each viewer starts with these values. Restart restores them.</small>
        {list.map((v) => (
          <div key={v.id} className="pr-variable-row">
            {removing === v.id ? (
              <>
                <small>Remove {v.name} and its bindings, including conditional links?</small>
                <button onClick={() => remove(undefined)}>Cancel</button>
                <button
                  onClick={() => {
                    board.removeVariable(v.id);
                    remove(undefined);
                  }}
                >
                  Remove
                </button>
              </>
            ) : (
              <>
                <button
                  title={'Edit ' + v.name}
                  aria-label={'Edit ' + v.name}
                  onClick={() => {
                    remove(undefined);
                    edit(v);
                  }}
                >
                  <Pencil />
                  <span>{v.name}</span>
                </button>
                <small title={String(v.initial)}>{String(v.initial) || 'Empty text'}</small>
                <button
                  aria-label={'Remove ' + v.name}
                  onClick={() => {
                    edit(undefined);
                    remove(v.id);
                  }}
                >
                  <Trash2 />
                </button>
              </>
            )}
          </div>
        ))}
        {editing ? (
          <VariableForm
            key={editing === 'new' ? 'new' : editing.id}
            board={board}
            original={editing === 'new' ? undefined : editing}
            close={() => edit(undefined)}
          />
        ) : (
          <button
            disabled={list.length >= 1000}
            onClick={() => {
              remove(undefined);
              edit('new');
            }}
          >
            <Plus />
            New variable
          </button>
        )}
      </div>
    </details>
  );
}
