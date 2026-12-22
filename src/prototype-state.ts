import {
  assignmentSteps,
  conditionTests,
  type VariableWrite,
  type VariableTest,
  type PrototypeVariable,
  type Shape,
  type VariableValue,
} from './contract';

export type PrototypeState = ReadonlyMap<string, VariableValue>;

/** Reconcile a player's own choices with the definitions still in the document. */
export function prototypeValues(
  variables: readonly PrototypeVariable[] = [],
  overrides?: PrototypeState,
): PrototypeState {
  return new Map(
    variables.map((v) => {
      const value = overrides?.get(v.id);
      return [v.id, value !== undefined && typeof value === typeof v.initial ? value : v.initial];
    }),
  );
}

export function meetsCondition(test: VariableTest, value: VariableValue | undefined) {
  if (typeof value !== typeof test.value) return false;
  if (test.op === 'eq') return value === test.value;
  if (test.op === 'ne') return value !== test.value;
  if (typeof value !== 'number' || typeof test.value !== 'number') return false;
  switch (test.op) {
    case 'lt':
      return value < test.value;
    case 'lte':
      return value <= test.value;
    case 'gt':
      return value > test.value;
    case 'gte':
      return value >= test.value;
  }
}

function assignedValue(a: VariableWrite, old: VariableValue | undefined) {
  if (a.op === 'set') return typeof old === typeof a.value ? a.value : undefined;
  if (a.op === 'toggle') return typeof old === 'boolean' ? !old : undefined;
  if (typeof old === 'number') {
    const next = Number((old + a.value).toPrecision(14));
    if (Number.isFinite(next) && Math.abs(next) < 1e8) return next;
  }
}

type Change = { variable: string; value: VariableValue };

/** Calculate the whole activation before changing the viewer. Later steps see prior writes. */
export function prototypeAction(item: Shape, values: PrototypeState) {
  const { assignment, condition } = item;
  const writes: Change[] = [];
  const invalid = () => ({ valid: false, write: undefined, writes: [] as Change[], to: undefined });
  const pending = assignment ? new Map<string, VariableValue>() : undefined;
  const read = (id: string) => pending?.get(id) ?? values.get(id);
  if (assignment) {
    for (const a of assignmentSteps(assignment)) {
      const value = assignedValue(a, read(a.variable));
      if (value === undefined) return invalid();
      pending!.set(a.variable, value);
      writes.push({ variable: a.variable, value });
    }
  }
  let to = item.to;
  if (condition) {
    const results: boolean[] = [];
    for (const test of conditionTests(condition)) {
      const value = read(test.variable);
      if (value === undefined || typeof value !== typeof test.value) return invalid();
      results.push(meetsCondition(test, value));
    }
    const match = condition.match === 'any' ? results.some(Boolean) : results.every(Boolean);
    if (!match) to = condition.otherwise;
  }
  // Preserve the single-step API. Multi-step callers must apply the entire list.
  return { valid: true, write: writes.length === 1 ? writes[0] : undefined, writes, to };
}

export function prototypeLabel(item: Shape, values: PrototypeState, labels?: PrototypeVariable['labels']) {
  const value = item.displayVariable && values.get(item.displayVariable);
  if (value === undefined) return item;
  const label =
    typeof value === 'boolean' ? (value ? (labels?.on ?? 'Yes') : (labels?.off ?? 'No')) : String(value);
  return {
    ...item,
    text: item.text.includes('{{value}}') ? item.text.replaceAll('{{value}}', () => label) : label,
    marks: undefined,
  };
}
