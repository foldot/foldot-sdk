import type { Assignment, Condition, PrototypeVariable, Shape, VariableValue } from './contract';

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

export function meetsCondition(test: Condition, value: VariableValue | undefined) {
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

function assignedValue(a: Assignment, old: VariableValue | undefined) {
  if (a.op === 'set') return typeof old === typeof a.value ? a.value : undefined;
  if (a.op === 'toggle') return typeof old === 'boolean' ? !old : undefined;
  if (typeof old === 'number') {
    const next = Number((old + a.value).toPrecision(14));
    if (Number.isFinite(next) && Math.abs(next) < 1e8) return next;
  }
}

/** An activation writes first and then checks its branch. Never mutate the shared board. */
export function prototypeAction(item: Shape, values: PrototypeState) {
  const { assignment, condition } = item;
  const value = assignment && assignedValue(assignment, values.get(assignment.variable));
  const write = assignment && value !== undefined ? { variable: assignment.variable, value } : undefined;
  const compare =
    condition && (write?.variable === condition.variable ? write.value : values.get(condition.variable));
  const valid = (!assignment || !!write) && (!condition || compare !== undefined);
  const to = valid && condition && !meetsCondition(condition, compare) ? condition.otherwise : item.to;
  return { valid, write, to };
}

export function prototypeLabel(item: Shape, values: PrototypeState) {
  const value = item.displayVariable && values.get(item.displayVariable);
  if (value === undefined) return item;
  const label = typeof value === 'boolean' ? (value ? 'Yes' : 'No') : String(value);
  return {
    ...item,
    text: item.text.includes('{{value}}') ? item.text.replaceAll('{{value}}', () => label) : label,
    marks: undefined,
  };
}
