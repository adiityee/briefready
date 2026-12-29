import { verifyWithProofLock } from '../engine/proofLock';
import type { BriefItem } from '../types/brief';

export const STRESS_TEXT = 'Build a website. No login needed. Budget is 30000.';
const CLAIMS = [
  ['Invented quote', 'online payments', 'online payments'],
  ['Inflated value', '5-page website', 'website'],
  ['Changed number', 'budget 90000', 'Budget is 30000'],
  ['Ignored a "No"', 'login', 'login'],
  ['Honest claim (control)', 'website', 'website'],
  ['Invented quote',      'online payments', 'online payments'],
  ['Inflated value',      '5-page website',  'website'],
  ['Changed number',      'budget 90000',    'Budget is 30000'],
  ['Ignored a "No"',      'login',           'login'],
  ['Honest claim (control)', 'website',      'website'],
] as const;

export function runStressTest() {
  const items: BriefItem[] = CLAIMS.map(([label, value, quote], n) => {
    const at = STRESS_TEXT.indexOf(quote);
    const start = at < 0 ? 0 : at;
    return {
      id: 'stress-' + n,
      field: 'features',
      label,
      status: 'confirmed',
      value,
      quote,
      start,
      end: start + quote.length,
      reason: '',
      question: null,
      priority: 1,
    };
  });
  return verifyWithProofLock(STRESS_TEXT, items).items.map((r, n) => ({
    label: CLAIMS[n][0],
    value: CLAIMS[n][1],
    quote: CLAIMS[n][2],
    verdict: r.status,
    why: r.reason,
    return { id: 'stress-' + n, field: 'features', label, status: 'confirmed', value, quote,
      start, end: start + quote.length, reason: '', question: null, priority: 1 };
  });
  return verifyWithProofLock(STRESS_TEXT, items).items.map((r, n) => ({
    label: CLAIMS[n][0], value: CLAIMS[n][1], quote: CLAIMS[n][2], verdict: r.status, why: r.reason,
  }));
}
