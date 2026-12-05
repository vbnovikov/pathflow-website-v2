export type RecordSnapshot = {
  key: string;
  revision: number;
  fingerprint: string;
};

export type Reconciliation = {
  updates: RecordSnapshot[];
  conflicts: RecordSnapshot[];
  unchanged: number;
};

export function reconcileRecords(
  incoming: readonly RecordSnapshot[],
  stored: readonly RecordSnapshot[],
): Reconciliation {
  const byKey = new Map(
    stored.map(item => [item.key, item]),
  );
  const updates: RecordSnapshot[] = [];
  const conflicts: RecordSnapshot[] = [];
  let unchanged = 0;

  for (const next of incoming) {
    const previous = byKey.get(next.key);
    if (!previous || next.revision > previous.revision) {
      updates.push(next);
      byKey.set(next.key, next);
    } else if (next.fingerprint === previous.fingerprint) {
      unchanged += 1;
    } else {
      conflicts.push(next);
    }
  }

  return { updates, conflicts, unchanged };
}
