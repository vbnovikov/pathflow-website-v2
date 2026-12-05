export type RecordEvent = {
  eventId: string;
  recordKey: string;
  revision: number;
  kind: 'updated' | 'archived';
};

export function groupRecordEvents(events: readonly RecordEvent[]) {
  const seen = new Set<string>();
  const groups = new Map<string, RecordEvent[]>();

  for (const event of events) {
    if (seen.has(event.eventId)) continue;
    seen.add(event.eventId);

    const queue = groups.get(event.recordKey) ?? [];
    queue.push(event);
    groups.set(event.recordKey, queue);
  }

  for (const queue of groups.values()) {
    queue.sort((a, b) => a.revision - b.revision);
  }

  return groups;
}
