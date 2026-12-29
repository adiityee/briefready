export type Label = 'confirmed' | 'unclear' | 'missing';
export const LABELS: Label[] = ['confirmed', 'unclear', 'missing'];
export const FIELDS = ['pages', 'features', 'content_owner', 'deadline', 'budget', 'definition_of_done'] as const;

export function cohenKappa(a: Label[], b: Label[]): number {
  if (a.length === 0 || a.length !== b.length) throw new Error('label lists must be non-empty and equal length');
  const n = a.length;
  const po = a.filter((x, i) => x === b[i]).length / n;
  const pe = LABELS.reduce((s, l) => s + (a.filter((x) => x === l).length / n) * (b.filter((x) => x === l).length / n), 0);
  return pe === 1 ? 1 : (po - pe) / (1 - pe);
}

/** matrix[gold][predicted] */
export function confusion(pairs: [Label, Label][]) {
  const m = Object.fromEntries(LABELS.map((g) => [g, { confirmed: 0, unclear: 0, missing: 0 }])) as Record<Label, Record<Label, number>>;
  for (const [gold, pred] of pairs) m[gold][pred] += 1;
  return m;
}
