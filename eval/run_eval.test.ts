import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { analyzeRequest } from '../src/engine/analyzeRequest';
import data from './dataset_30_anonymized.json';
import { confusion, FIELDS, LABELS, type Label } from './metrics';

type Row = { language: string; split: string; text: string; id: string; expected: Record<string, Label> };
const pct = (a: number, b: number) => (b === 0 ? 0 : Math.round((1000 * a) / b) / 10);

function scoreRows(rows: Row[], prefix: string) {
  const out: string[] = [];
  const misses: string[] = [];
  for (const [name, subset] of [
    ['en', rows.filter((r) => r.language === 'en')],
    ['hinglish', rows.filter((r) => r.language === 'hinglish')],
    ['combined', rows],
  ] as const) {
    if (subset.length === 0) continue;
    const pairs: [Label, Label][] = [];
    let pass = 0, total = 0;
    for (const row of subset) {
      const res = analyzeRequest(row.text);
      for (const i of res.items) if (i.status !== 'missing') { total++; if (res.originalText.slice(i.start!, i.end!) === i.quote) pass++; }
      for (const f of FIELDS) {
        const s = res.items.filter((i) => i.field === f).map((i) => i.status);
        const pred: Label = s.includes('confirmed') ? 'confirmed' : s.includes('unclear') ? 'unclear' : 'missing';
        pairs.push([row.expected[f], pred]);
        if (name === 'combined' && pred !== row.expected[f]) misses.push(`${row.id} ${f}: gold ${row.expected[f]}, got ${pred}`);
      }
    }
    const m = confusion(pairs);
    const predConfirmed = LABELS.reduce((s, g) => s + m[g].confirmed, 0);
    const falseConfirmed = predConfirmed - m.confirmed.confirmed;
    for (const l of LABELS) {
      const tp = m[l][l];
      const fp = LABELS.reduce((s, g) => s + m[g][l], 0) - tp;
      const fn = LABELS.reduce((s, p) => s + m[l][p], 0) - tp;
      out.push([`${name}_${prefix}`, l, subset.length, pairs.length, tp, fp, fn, pct(tp, tp + fp), pct(tp, tp + fn), pct(2 * tp, 2 * tp + fp + fn), falseConfirmed, pct(falseConfirmed, predConfirmed), pass, total, pct(pass, total)].join(','));
    }
    console.log(`${name}_${prefix}`, JSON.stringify(m));
  }
  return { out, misses };
}

const CSV_HEADER = 'subset,label,requests,decisions,tp,fp,fn,precision_pct,recall_pct,f1_pct,false_confirmed_count,false_confirmed_rate_pct,exact_quote_pass,exact_quote_total,exact_quote_rate_pct';

it('held-out report', () => {
  const held = (data as Row[]).filter((r) => r.split === 'held_out');
  const { out: rowsOut, misses } = scoreRows(held, 'held_out');
  const out = [CSV_HEADER, ...rowsOut];
  console.log(out.join('\n'));
  console.log(misses.join('\n'));
  if (process.env.WRITE_EVAL) writeFileSync('eval/score_summary_latest.csv', out.join('\n') + '\n');
  expect(out).toHaveLength(10);
});

it('blind-10 report (runs when eval/blind_10.json exists)', () => {
  if (!existsSync('eval/blind_10.json')) {
    console.log('eval/blind_10.json not found yet — waiting for Samruddhi blind messages.');
    return;
  }
  const blind = JSON.parse(readFileSync('eval/blind_10.json', 'utf8')) as Row[];
  const { out: rowsOut, misses } = scoreRows(blind, 'blind_10');
  const out = [CSV_HEADER, ...rowsOut];
  console.log(out.join('\n'));
  console.log(misses.join('\n'));
  if (process.env.WRITE_EVAL) writeFileSync('eval/score_summary_blind10.csv', out.join('\n') + '\n');
  expect(blind.length).toBeGreaterThan(0);
});
