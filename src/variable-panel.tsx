import { ValueField } from './value-field';
import { useState } from 'react';
import { Pencil, Plus, Trash as Trash2, ArrowUp, ArrowDown } from 'kubai-icons-react/line';
import {
  assignmentSteps,
  conditionTests,
  orderedAssignment,
  branchCondition,
  maxRuleSteps,
  type Board,
  type Shape,
  type PrototypeVariable,
  type VariableTest,
  type VariableWrite,
} from './model';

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
  const [on, setOn] = useState(original?.labels?.on ?? '');
  const [off, setOff] = useState(original?.labels?.off ?? '');
  const labels =
    kind === 'boolean' && (on.trim() || off.trim())
      ? { on: on.trim() || 'Yes', off: off.trim() || 'No' }
      : undefined;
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
        if (
          !live ||
          live.name !== original.name ||
          live.initial !== original.initial ||
          live.labels?.on !== original.labels?.on ||
          live.labels?.off !== original.labels?.off
        ) {
          warn('Variable changed. Cancel and reopen to see the latest value.');
          return;
        }
        board.updateVariable(original.id, { name, initial: value, labels });
      } else board.createVariable(name, value, undefined, labels);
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
      {kind === 'boolean' && (
        <div className="pr-variable-fields">
          <label>
            True label
            <input
              type="text"
              maxLength={80}
              value={on}
              placeholder="Yes"
              onChange={(e) => setOn(e.currentTarget.value)}
            />
          </label>
          <label>
            False label
            <input
              type="text"
              maxLength={80}
              value={off}
              placeholder="No"
              onChange={(e) => setOff(e.currentTarget.value)}
            />
          </label>
        </div>
      )}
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

function replaceAt<T>(items: readonly T[], index: number, item: T | undefined) {
  const next = items.slice();
  if (item === undefined) next.splice(index, 1);
  else next[index] = item;
  return next;
}

function ActionRow({
  steps,
  index,
  variables,
  save,
}: {
  steps: VariableWrite[];
  index: number;
  variables: PrototypeVariable[];
  save: (next: VariableWrite[]) => void;
}) {
  const step = steps[index];
  const current = variables.find((v) => v.id === step?.variable);
  const multi = steps.length > 1;
  const suffix = index ? ' ' + (index + 1) : '';
  function update(next?: VariableWrite) {
    save(replaceAt(steps, index, next));
  }
  function move(delta: number) {
    const next = steps.slice();
    next.splice(index + delta, 0, ...next.splice(index, 1));
    save(next);
  }
  return (
    <div className="pr-rule-step">
      {multi && (
        <div className="pr-rule-tools">
          <strong>Action {index + 1}</strong>
          <button
            type="button"
            disabled={!index}
            aria-label={`Move action ${index + 1} up`}
            onClick={() => move(-1)}
          >
            <ArrowUp trigger="auto" />
          </button>
          <button
            type="button"
            disabled={index === steps.length - 1}
            aria-label={`Move action ${index + 1} down`}
            onClick={() => move(1)}
          >
            <ArrowDown trigger="auto" />
          </button>
          <button type="button" aria-label={`Remove action ${index + 1}`} onClick={() => update()}>
            <Trash2 trigger="auto" />
          </button>
        </div>
      )}
      <label>
        Set on click
        <select
          aria-label={'Set on click' + suffix}
          value={step?.variable ?? ''}
          onChange={(e) => {
            const v = variables.find((v) => v.id === e.target.value);
            update(v ? { variable: v.id, op: 'set', value: v.initial } : undefined);
          }}
        >
          {!multi && <option value="">No change</option>}
          {variables.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
      </label>
      {step && current && (
        <div className="pr-variable-fields">
          <label>
            Operation
            <select
              aria-label={'Operation' + suffix}
              value={step.op}
              onChange={(e) => {
                const op = e.target.value,
                  variable = current.id;
                update(
                  op === 'toggle'
                    ? { op, variable }
                    : op === 'add'
                      ? { op, variable, value: 1 }
                      : { op: 'set', variable, value: current.initial },
                );
              }}
            >
              <option value="set">Set</option>
              {typeof current.initial === 'number' && <option value="add">Add</option>}
              {typeof current.initial === 'boolean' && <option value="toggle">Toggle</option>}
            </select>
          </label>
          {step.op !== 'toggle' && (
            <ValueField
              label={(step.op === 'add' ? 'Amount' : 'Set value') + suffix}
              value={step.value}
              commit={(value) =>
                update(step.op === 'add' ? { ...step, value: Number(value) } : { ...step, value })
              }
            />
          )}
        </div>
      )}
    </div>
  );
}

function TestRow({
  tests,
  index,
  variables,
  save,
}: {
  tests: VariableTest[];
  index: number;
  variables: PrototypeVariable[];
  save: (next: VariableTest[]) => void;
}) {
  const test = tests[index];
  const multi = tests.length > 1;
  const suffix = index ? ' ' + (index + 1) : '';
  function update(next?: VariableTest) {
    save(replaceAt(tests, index, next));
  }
  return (
    <div className="pr-rule-step">
      {multi && (
        <div className="pr-rule-tools">
          <strong>Condition {index + 1}</strong>
          <button type="button" aria-label={`Remove condition ${index + 1}`} onClick={() => update()}>
            <Trash2 trigger="auto" />
          </button>
        </div>
      )}
      <label>
        Branch on
        <select
          aria-label={'Branch on' + suffix}
          value={test?.variable ?? ''}
          onChange={(e) => {
            const v = variables.find((v) => v.id === e.target.value);
            update(v ? { variable: v.id, op: 'eq', value: v.initial } : undefined);
          }}
        >
          {!multi && <option value="">Always go to destination</option>}
          {variables.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
      </label>
      {test && (
        <div className="pr-variable-fields">
          <label>
            Compare
            <select
              aria-label={'Compare' + suffix}
              value={test.op}
              onChange={(e) => update({ ...test, op: e.target.value as VariableTest['op'] })}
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
            label={'Test value' + suffix}
            value={test.value}
            commit={(value) => update({ ...test, value })}
          />
        </div>
      )}
    </div>
  );
}

export function VariablePanel({ board, item, frames = [] }: { board: Board; item: Shape; frames?: Shape[] }) {
  const [editing, edit] = useState<PrototypeVariable | 'new'>();
  const [removing, remove] = useState<string>();
  const [error, warn] = useState('');
  const data = board.get(),
    list = data.variables ?? [];
  const action = item.assignment,
    test = item.condition;
  const steps = assignmentSteps(action);
  const tests = conditionTests(test);
  function saveActions(next: VariableWrite[]) {
    update({ assignment: next.length ? orderedAssignment(next) : undefined });
  }
  function saveTests(next: VariableTest[]) {
    update({
      condition: next.length
        ? branchCondition(next, test?.otherwise ?? choices[0].id, test?.match)
        : undefined,
    });
  }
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
      if (
        !live ||
        live.locked ||
        ('assignment' in patch && live.assignment !== action) ||
        ('condition' in patch && live.condition !== test)
      )
        throw Error();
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
        {(steps.length > 1 || tests.length > 1) && (
          <small className="pr-rule-count">
            {[
              steps.length && steps.length + (steps.length === 1 ? ' action' : ' actions'),
              tests.length && tests.length + (tests.length === 1 ? ' condition' : ' conditions'),
            ]
              .filter(Boolean)
              .join(' · ')}
          </small>
        )}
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
            {Array.from({ length: steps.length || 1 }, (_, i) => (
              <ActionRow key={i} steps={steps} index={i} variables={list} save={saveActions} />
            ))}
            {steps.length > 0 && steps.length < maxRuleSteps && (
              <select
                value=""
                aria-label="Add action"
                onChange={(e) => {
                  const v = list.find((v) => v.id === e.target.value);
                  if (v) saveActions([...steps, { variable: v.id, op: 'set', value: v.initial }]);
                }}
              >
                <option disabled value="">
                  + Add action
                </option>
                {options}
              </select>
            )}
            {(canBranch || test) && (
              <>
                {tests.length > 1 && test && (
                  <label>
                    Match conditions
                    <select
                      aria-label="Match conditions"
                      value={test.match}
                      onChange={(e) =>
                        update({ condition: { ...test, match: e.target.value as 'all' | 'any' } })
                      }
                    >
                      <option value="all">All conditions</option>
                      <option value="any">Any condition</option>
                    </select>
                  </label>
                )}
                {Array.from({ length: tests.length || 1 }, (_, i) => (
                  <TestRow key={i} tests={tests} index={i} variables={list} save={saveTests} />
                ))}
              </>
            )}
            {test && (
              <>
                {tests.length < maxRuleSteps && (
                  <select
                    value=""
                    aria-label="Add condition"
                    onChange={(e) => {
                      const v = list.find((v) => v.id === e.target.value);
                      if (v) saveTests([...tests, { variable: v.id, op: 'eq', value: v.initial }]);
                    }}
                  >
                    <option disabled value="">
                      + Add condition
                    </option>
                    {options}
                  </select>
                )}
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
                  {action ? 'Actions run in order before testing. ' : ''}A match follows Destination. The
                  dashed link shows the other path.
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
                <small>
                  Remove {v.name} and its bindings? Affected action lists and conditional links will be
                  removed.
                </small>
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
                  <Pencil trigger="auto" />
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
                  <Trash2 trigger="auto" />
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
            <Plus trigger="auto" />
            New variable
          </button>
        )}
      </div>
    </details>
  );
}
