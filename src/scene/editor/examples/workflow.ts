export type Step = {
  id: string;
  requires: readonly string[];
};

export function orderWorkflow(steps: readonly Step[]) {
  const pending = new Map(
    steps.map(step => [step.id, step]),
  );
  const scheduled = new Set<string>();
  const order: string[] = [];

  if (pending.size !== steps.length) {
    throw new Error('Duplicate workflow step');
  }

  while (pending.size > 0) {
    const ready = [...pending.values()].filter(step =>
      step.requires.every(id => scheduled.has(id)),
    );

    if (ready.length === 0) {
      throw new Error('Unresolved workflow dependencies');
    }

    for (const step of ready) {
      order.push(step.id);
      scheduled.add(step.id);
      pending.delete(step.id);
    }
  }

  return order;
}
