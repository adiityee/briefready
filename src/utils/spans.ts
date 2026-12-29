import type { BriefItem, ItemStatus } from '../types/brief';

export interface Segment {
  start: number;
  end: number;
  status: ItemStatus | null; // null = plain text
  itemIds: string[];         // every item covering this slice, most specific first
}

const RANK: Record<ItemStatus, number> = { unclear: 2, confirmed: 1, missing: 0 };

/** Splits text at every span boundary so overlapping quotes never nest or duplicate. */
export function segmentSpans(text: string, items: readonly BriefItem[]): Segment[] {
  const spans = items.filter(
    (i) => i.status !== 'missing' && i.quote !== null && i.start !== null && i.end !== null &&
      text.slice(i.start, i.end) === i.quote,
  );
  const cuts = [...new Set([0, text.length, ...spans.flatMap((s) => [s.start!, s.end!])])]
    .sort((a, b) => a - b);
  return cuts.slice(0, -1).map((start, n) => {
    const end = cuts[n + 1];
    const cover = spans
      .filter((s) => s.start! <= start && s.end! >= end)
      .sort((a, b) => RANK[b.status] - RANK[a.status] || (a.end! - a.start!) - (b.end! - b.start!));
    return { start, end, status: cover[0]?.status ?? null, itemIds: cover.map((s) => s.id) };
  });
}
