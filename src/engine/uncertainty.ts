import type { ChecklistField } from '../types/brief';

const HEDGE_SENTENCE =
  /^(?:not\s+(?:sure|decided|final)(?:\s+yet)?|still\s+deciding|undecided|tbd)\s*(?:[.!?\n]|$)/i;
const PAST_PRICE =
  /\b(?:last|previous|old|earlier)\b[^.!?\n]{0,40}\b(?:cost|budget|paid|spent|price)\b[^.!?\n]{0,20}$/i;
const SENTENCE_STOP = /[.!?\n]/;

function findSentenceStopIndex(text: string, from: number): number {
  for (let i = from; i < text.length; i += 1) {
    if (SENTENCE_STOP.test(text[i])) return i;
  }
  return -1;
}

/** Budget and deadline only: a question mark, a trailing hedge or a past price means "not settled". */
export function findUncertainty(
  text: string,
  field: ChecklistField,
  start: number,
  end: number,
): string | null {
  if (field !== 'budget' && field !== 'deadline') return null;
  const stop = findSentenceStopIndex(text, end);
  if (stop >= 0 && text[stop] === '?') return 'The client phrased this as a question.';
  if (stop >= 0) {
    let next = stop + 1;
    while (next < text.length && /\s/.test(text[next])) next += 1;
    if (HEDGE_SENTENCE.test(text.slice(next, next + 32))) {
      return 'The next sentence says it is not decided.';
    }
  }
  if (field === 'budget') {
    let prefixStart = Math.max(0, start - 100);
    while (prefixStart > 0 && prefixStart < start && /[A-Za-z0-9_]/.test(text[prefixStart - 1])) {
      prefixStart += 1;
    }
    if (PAST_PRICE.test(text.slice(prefixStart, start))) {
      return 'This reads as a past price, not the new budget.';
    }
  }
  return null;
}
