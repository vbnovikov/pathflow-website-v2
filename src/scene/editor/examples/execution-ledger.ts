export type Outcome =
  | { state: 'verified' }
  | { state: 'review'; reason: string }
  | { state: 'failed'; reason: string };

export type Entry = {
  recordKey: string;
  outcome: Outcome;
  elapsedMs: number;
};

export function summarizeExecution(entries: readonly Entry[]) {
  const totals = { verified: 0, review: 0, failed: 0 };
  let totalMs = 0;

  for (const entry of entries) {
    totals[entry.outcome.state] += 1;
    totalMs += entry.elapsedMs;
  }

  return {
    ...totals,
    processed: entries.length,
    meanLatencyMs: entries.length ? totalMs / entries.length : 0,
  };
}
