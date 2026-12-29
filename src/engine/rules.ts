import type { ChecklistField } from '../types/brief';
import { FIELD_PRIORITIES } from './checklist';

export type EdgeCaseRuleId =
  | 'tentative_scope'
  | 'negated_style'
  | 'comparison_ref'
  | 'open_ended_list'
  | 'relative_deadline'
  | 'minimized_complexity'
  | 'negation_guard';

export interface EdgeCaseRuleMatch {
  ruleId: EdgeCaseRuleId;
  field: ChecklistField;
  label: string;
  quote: string;
  start: number;
  end: number;
  reason: string;
  question: string;
  priority: number;
  /** Canonical feature name when matched by `negation_guard` or `minimized_complexity`. */
  feature?: string;
}

interface EdgeCaseRuleSpec {
  ruleId: EdgeCaseRuleId;
  field: ChecklistField;
  label: string;
  pattern: string;
  flags: string;
  reason: string;
  question: string;
  featureGroupIndex?: number;
}

export const NEGATION_GUARD_QUESTION = 'Sounds excluded. Can you confirm we leave it out?';

const EDGE_CASE_RULE_SPECS: readonly EdgeCaseRuleSpec[] = [
  {
    ruleId: 'tentative_scope',
    field: 'features',
    label: 'Features',
    pattern: '\\b(maybe|might|later|eventually|if possible|phase 2)\\b',
    flags: 'gi',
    reason: 'Tentative wording suggests this scope item may be optional or deferred.',
    question: 'Should this be included in phase 1 or moved to a later phase?',
  },
  {
    ruleId: 'negated_style',
    field: 'style',
    label: 'Style & Tone',
    pattern: '\\b(not|nothing|no)\\s+(too\\s+)?(fancy|complex|complicated|expensive|flashy)\\b',
    flags: 'gi',
    reason: 'Negative preference describes what to avoid without defining what you want.',
    question: 'Could you share 1–2 examples of the restrained style or target scope you do want?',
  },
  {
    ruleId: 'comparison_ref',
    field: 'style',
    label: 'Style & Tone',
    pattern: "(?<!would\\s)(?<!'d\\s)\\b(?:[Ll]ike|[Ss]imilar to)\\s+[A-Z]\\w+",
    flags: 'g',
    reason: 'Brand comparison is ambiguous without specifying which traits to borrow.',
    question: 'Which specific aspects of that reference (layout, tone, features, or visual style) should we match?',
  },
  {
    ruleId: 'open_ended_list',
    field: 'features',
    label: 'Features',
    pattern: '\\b(etc\\b|and so on\\b|and more\\b|the usual\\b|all the basics\\b)',
    flags: 'gi',
    reason: 'Open-ended list wording leaves exact items or features unspecified.',
    question: 'Could you list the exact items you need included so nothing is assumed?',
  },
  {
    ruleId: 'relative_deadline',
    field: 'deadline',
    label: 'Deadline',
    pattern: '\\b(by|before)\\s+(diwali|christmas|new year|next\\s+\\w+|month[- ]end|the event)\\b',
    flags: 'gi',
    reason: 'Relative deadline depends on an unconfirmed calendar date.',
    question: 'What exact calendar date does this deadline correspond to?',
  },
  {
    ruleId: 'minimized_complexity',
    field: 'features',
    label: 'Features',
    pattern: '\\b(just|only|simple|quick)\\b[^.!?\\n]{0,60}\\b(payments?|log-?in|booking|dashboard|chat)\\b',
    flags: 'gi',
    reason: 'Minimized wording describes a complex feature without defining its full workflow.',
    question: 'Can you outline the exact scope needed for this feature (flows, providers, roles, or edge cases)?',
    featureGroupIndex: 2,
  },
  {
    ruleId: 'negation_guard',
    field: 'features',
    label: 'Features',
    pattern: "\\b(no|not|don'?t\\s+need|without)\\s+(?:\\w+\\s+){0,2}(payments?|log-?in|booking|blog|chat)\\b",
    flags: 'gi',
    reason: 'Sounds excluded. Feature appears negated in the client request.',
    question: NEGATION_GUARD_QUESTION,
    featureGroupIndex: 2,
  },
];

/**
 * Normalizes captured feature tokens (e.g. `payment` -> `payments`,
 * `log-in` -> `login`) so guards and extractors share consistent keys.
 */
export function canonicalizeFeatureName(rawFeature: string): string {
  const normalized = rawFeature.toLowerCase().trim();
  if (normalized === 'payment' || normalized === 'payments') {
    return 'payments';
  }
  if (normalized === 'log-in' || normalized === 'login') {
    return 'login';
  }
  return normalized.replace(/\s+/g, ' ');
}

function rangesOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number,
): boolean {
  return aStart < bEnd && aEnd > bStart;
}

/**
 * Runs all 7 deterministic edge-case regex rules using fresh `RegExp` instances
 * with `matchAll` so no stateful `/g` regex is ever reused across calls.
 * `comparison_ref` stays strictly case-sensitive.
 */
export function detectEdgeCaseRules(text: string): EdgeCaseRuleMatch[] {
  if (typeof text !== 'string' || text.length === 0) {
    return [];
  }

  const rawMatches: EdgeCaseRuleMatch[] = [];

  for (const spec of EDGE_CASE_RULE_SPECS) {
    const regex = new RegExp(spec.pattern, spec.flags);

    for (const match of text.matchAll(regex)) {
      const start = match.index;
      if (typeof start !== 'number') {
        continue;
      }

      const rawQuote = match[0];
      const end = start + rawQuote.length;
      const verifiedQuote = text.slice(start, end);

      if (verifiedQuote.length === 0 || verifiedQuote !== rawQuote) {
        continue;
      }

      const capturedFeature =
        spec.featureGroupIndex !== undefined ? match[spec.featureGroupIndex] : undefined;

      rawMatches.push({
        ruleId: spec.ruleId,
        field: spec.field,
        label: spec.label,
        quote: verifiedQuote,
        start,
        end,
        reason: spec.reason,
        question: spec.question,
        priority: FIELD_PRIORITIES[spec.field],
        feature: capturedFeature ? canonicalizeFeatureName(capturedFeature) : undefined,
      });
    }
  }

  // `negation_guard` always takes precedence over overlapping `minimized_complexity`.
  const negationMatches = rawMatches.filter((m) => m.ruleId === 'negation_guard');
  const deduped = rawMatches.filter((match) => {
    if (match.ruleId !== 'minimized_complexity') {
      return true;
    }

    return !negationMatches.some((neg) =>
      rangesOverlap(match.start, match.end, neg.start, neg.end),
    );
  });

  deduped.sort((a, b) => a.start - b.start || a.end - b.end);
  return deduped;
}
