import type { ChecklistField } from '../types/brief';
import { FIELD_PRIORITIES } from './checklist';
import { normalizeApostrophes } from './normalize';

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
    pattern: '\\b(maybe|might|later|eventually|if possible|phase 2|baad\\s+mein)\\b',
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
    pattern:
      '\\b(?:(by|before)\\s+(diwali|christmas|new year|next\\s+\\w+|month[- ]end|the event)|mahine\\s+ke\\s+end\\s+tak)\\b',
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

const STRONG_CLAUSE_DELIMITER_RE = /[.!?;\n]/;

function isWordBoundaryChar(text: string, index: number): boolean {
  return index < 0 || index >= text.length || !/[A-Za-z0-9_]/.test(text[index]);
}

function isButKeywordAt(text: string, index: number): boolean {
  return (
    index >= 0 &&
    index + 3 <= text.length &&
    text.slice(index, index + 3).toLowerCase() === 'but' &&
    isWordBoundaryChar(text, index - 1) &&
    isWordBoundaryChar(text, index + 3)
  );
}

function isClauseCommaAt(text: string, index: number): boolean {
  if (text[index] !== ',') {
    return false;
  }
  const prevIsDigit = index > 0 && /\d/.test(text[index - 1]);
  const nextIsDigit = index + 1 < text.length && /\d/.test(text[index + 1]);
  return !(prevIsDigit && nextIsDigit);
}

/**
 * Returns the trimmed `[start, end]` bounds of the clause enclosing `[start, end]`,
 * splitting on `.`, `!`, `?`, `;`, newline, non-numeric `,`, and standalone `but`.
 * Never splits inside `[start, end]` itself.
 */
export function findClauseBounds(
  text: string,
  start: number,
  end: number,
): { start: number; end: number } {
  let clauseStart = start;
  while (clauseStart > 0) {
    const prev = clauseStart - 1;
    if (STRONG_CLAUSE_DELIMITER_RE.test(text[prev]) || isClauseCommaAt(text, prev)) {
      break;
    }
    if (prev >= 2 && isButKeywordAt(text, prev - 2)) {
      break;
    }
    clauseStart -= 1;
  }

  let clauseEnd = end;
  while (clauseEnd < text.length) {
    if (
      STRONG_CLAUSE_DELIMITER_RE.test(text[clauseEnd]) ||
      isClauseCommaAt(text, clauseEnd) ||
      isButKeywordAt(text, clauseEnd)
    ) {
      break;
    }
    clauseEnd += 1;
  }

  while (clauseStart < clauseEnd && /\s/.test(text[clauseStart])) {
    clauseStart += 1;
  }
  while (clauseEnd > clauseStart && /\s/.test(text[clauseEnd - 1])) {
    clauseEnd -= 1;
  }

  return { start: clauseStart, end: clauseEnd };
}

/**
 * Merges multiple `tentative_scope` matches within the same clause into one
 * match whose quote spans the entire trimmed clause (e.g. "maybe add a blog later").
 * Single tentative matches within a clause are left untouched.
 */
function mergeTentativeScopeClauses(
  text: string,
  matches: readonly EdgeCaseRuleMatch[],
): EdgeCaseRuleMatch[] {
  const nonTentative: EdgeCaseRuleMatch[] = [];
  const grouped = new Map<
    string,
    { start: number; end: number; items: EdgeCaseRuleMatch[] }
  >();

  for (const match of matches) {
    if (match.ruleId !== 'tentative_scope') {
      nonTentative.push(match);
      continue;
    }

    const bounds = findClauseBounds(text, match.start, match.end);
    const key = `${bounds.start}:${bounds.end}`;
    const existing = grouped.get(key);
    if (existing) {
      existing.items.push(match);
    } else {
      grouped.set(key, {
        start: bounds.start,
        end: bounds.end,
        items: [match],
      });
    }
  }

  const mergedTentative: EdgeCaseRuleMatch[] = [];
  for (const group of grouped.values()) {
    if (group.items.length === 1) {
      mergedTentative.push(group.items[0]);
      continue;
    }

    const clauseQuote = text.slice(group.start, group.end);
    if (clauseQuote.length === 0) {
      mergedTentative.push(...group.items);
      continue;
    }

    const first = group.items[0];
    mergedTentative.push({
      ...first,
      quote: clauseQuote,
      start: group.start,
      end: group.end,
    });
  }

  return [...nonTentative, ...mergedTentative];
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

  const matchText = normalizeApostrophes(text);
  const rawMatches: EdgeCaseRuleMatch[] = [];

  for (const spec of EDGE_CASE_RULE_SPECS) {
    const regex = new RegExp(spec.pattern, spec.flags);

    for (const match of matchText.matchAll(regex)) {
      const start = match.index;
      if (typeof start !== 'number') {
        continue;
      }

      const rawQuote = match[0];
      const end = start + rawQuote.length;
      const verifiedQuote = text.slice(start, end);

      if (verifiedQuote.length === 0 || matchText.slice(start, end) !== rawQuote) {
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

  const merged = mergeTentativeScopeClauses(text, deduped);
  merged.sort((a, b) => a.start - b.start || a.end - b.end);
  return merged;
}
