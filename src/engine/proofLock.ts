import type { BriefItem, ChecklistField } from '../types/brief';
import { FIXED_CHECKLIST_SPECS } from './checklist';
import { NEGATION_GUARD_QUESTION, detectEdgeCaseRules, type EdgeCaseRuleId } from './rules';
import { detectVagueWords } from './vagueWords';

export interface ProofLockResult {
  items: BriefItem[];
  rejectedQuotes: string[];
}

const CHECKLIST_QUESTIONS_BY_FIELD = new Map<ChecklistField, string>(
  FIXED_CHECKLIST_SPECS.map((spec) => [spec.field, spec.question]),
);

const FALLBACK_FIELD_QUESTIONS: Readonly<Record<ChecklistField, string>> = {
  deliverable: 'What primary deliverable are you looking to build?',
  pages: CHECKLIST_QUESTIONS_BY_FIELD.get('pages') ?? 'Which specific pages do you need included?',
  features:
    CHECKLIST_QUESTIONS_BY_FIELD.get('features') ??
    'What features are required (e.g., contact form, CMS, booking)?',
  content_owner:
    CHECKLIST_QUESTIONS_BY_FIELD.get('content_owner') ??
    'Who will provide the text copy, logo, and images?',
  deadline:
    CHECKLIST_QUESTIONS_BY_FIELD.get('deadline') ?? 'What is your target launch date?',
  budget:
    CHECKLIST_QUESTIONS_BY_FIELD.get('budget') ??
    'Do you have a target budget range for this project?',
  definition_of_done:
    CHECKLIST_QUESTIONS_BY_FIELD.get('definition_of_done') ??
    'What needs to be true for you to consider the project complete?',
  style: 'Could you share 1–2 reference sites or brand guidelines for the visual direction?',
};

const STOP_WORDS = new Set([
  'a',
  'an',
  'the',
  'and',
  'or',
  'of',
  'to',
  'in',
  'on',
  'for',
  'with',
  'by',
  'at',
  'is',
  'are',
  'be',
  'as',
  'from',
  'that',
  'this',
  'it',
  'will',
  'can',
  'shall',
  'our',
  'my',
  'your',
  'we',
  'i',
  'me',
  'us',
  'you',
  'll',
  're',
  've',
]);

const PURE_URL_RE = /^https?:\/\/\S+$/i;
const CURRENCY_SYMBOL_RE = /[₹$€£]/g;
const NUMBER_TOKEN_RE = /\d+(?:,\d+)*(?:\.\d+)?/g;
const GENERIC_NEGATION_RE =
  /\b(?:no|not|never|without|don'?t|doesn'?t|won'?t|can'?t|cannot|exclude[ds]?|omit(?:ted)?|skip(?:ped)?)\b/i;
const EXTRA_TENTATIVE_RE =
  /\b(?:probably|possibly|perhaps|tbd|to be decided|tentative(?:ly)?)\b/i;

const EDGE_CASE_PRIORITY: readonly EdgeCaseRuleId[] = [
  'negation_guard',
  'negated_style',
  'tentative_scope',
  'relative_deadline',
  'minimized_complexity',
  'open_ended_list',
  'comparison_ref',
];

function getChecklistQuestion(field: ChecklistField): string {
  return FALLBACK_FIELD_QUESTIONS[field];
}

function isValidQuoteSpan(
  originalText: string,
  quote: string | null,
  start: number | null,
  end: number | null,
): quote is string {
  if (
    quote === null ||
    quote.length === 0 ||
    start === null ||
    end === null ||
    !Number.isInteger(start) ||
    !Number.isInteger(end)
  ) {
    return false;
  }

  return (
    start >= 0 &&
    end > start &&
    end <= originalText.length &&
    originalText.slice(start, end) === quote
  );
}

function extractNormalizedNumbers(text: string): string[] {
  const matches = text.match(NUMBER_TOKEN_RE);
  if (!matches) {
    return [];
  }
  return matches.map((token) => token.replace(/,/g, ''));
}

function extractCurrencySymbols(text: string): string[] {
  return text.match(CURRENCY_SYMBOL_RE) ?? [];
}

function tokenizeContentKeywords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/['’]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token) && !/^\d+$/.test(token));
}

function keywordsMatch(valueToken: string, quoteToken: string): boolean {
  return (
    valueToken === quoteToken ||
    `${valueToken}s` === quoteToken ||
    `${quoteToken}s` === valueToken ||
    `${valueToken}es` === quoteToken ||
    `${quoteToken}es` === valueToken
  );
}

/**
 * Verifies that every key number, currency symbol, and core content keyword
 * in a confirmed item's `value` is actually backed by its verbatim `quote`
 * (e.g., quote `"website"` can never back value `"5-page website"`).
 */
export function isValueSupportedByQuote(value: string, quote: string): boolean {
  const trimmedValue = value.trim();
  const trimmedQuote = quote.trim();

  if (trimmedValue.length === 0 || trimmedQuote.length === 0) {
    return false;
  }

  if (trimmedValue.toLowerCase() === trimmedQuote.toLowerCase()) {
    return true;
  }

  const valueCurrencies = extractCurrencySymbols(trimmedValue);
  if (valueCurrencies.length > 0) {
    const quoteCurrencies = new Set(extractCurrencySymbols(trimmedQuote));
    if (valueCurrencies.some((symbol) => !quoteCurrencies.has(symbol))) {
      return false;
    }
  }

  const valueNumbers = extractNormalizedNumbers(trimmedValue);
  if (valueNumbers.length > 0) {
    const quoteNumbers = new Set(extractNormalizedNumbers(trimmedQuote));
    if (valueNumbers.some((num) => !quoteNumbers.has(num))) {
      return false;
    }
  }

  const valueKeywords = tokenizeContentKeywords(trimmedValue);
  if (valueKeywords.length > 0) {
    const quoteKeywords = tokenizeContentKeywords(trimmedQuote);
    for (const token of valueKeywords) {
      if (!quoteKeywords.some((qToken) => keywordsMatch(token, qToken))) {
        return false;
      }
    }
  }

  if (
    valueCurrencies.length === 0 &&
    valueNumbers.length === 0 &&
    valueKeywords.length === 0
  ) {
    return trimmedQuote.toLowerCase().includes(trimmedValue.toLowerCase());
  }

  return true;
}

function downgradeToMissing(
  item: BriefItem,
  reason: string,
  rejectedQuotes: string[],
): BriefItem {
  const rejected =
    item.quote !== null && item.quote.length > 0 ? item.quote : item.value;
  if (rejected.length > 0) {
    rejectedQuotes.push(rejected);
  }

  return {
    ...item,
    status: 'missing',
    value: 'To be confirmed',
    quote: null,
    start: null,
    end: null,
    reason,
    question: getChecklistQuestion(item.field),
  };
}

function applyClarityAndNegationCheck(item: BriefItem, quote: string): BriefItem {
  const ruleMatches = detectEdgeCaseRules(quote);

  for (const ruleId of EDGE_CASE_PRIORITY) {
    if (ruleId === 'tentative_scope') {
      // Check generic negation before tentative phrases so negated claims
      // always surface as exclusion clarifications first.
      if (GENERIC_NEGATION_RE.test(quote)) {
        return {
          ...item,
          status: 'unclear',
          ruleId: 'negation_guard',
          reason: 'Quote contains a negation trigger and cannot be confirmed.',
          question: NEGATION_GUARD_QUESTION,
        };
      }
    }

    const hit = ruleMatches.find((match) => match.ruleId === ruleId);
    if (hit) {
      return {
        ...item,
        status: 'unclear',
        ruleId: hit.ruleId,
        reason: hit.reason,
        question: hit.question,
      };
    }
  }

  if (EXTRA_TENTATIVE_RE.test(quote)) {
    return {
      ...item,
      status: 'unclear',
      ruleId: 'tentative_scope',
      reason: 'Tentative wording suggests this scope item may be optional or deferred.',
      question: 'Should this be included in phase 1 or moved to a later phase?',
    };
  }

  if (!PURE_URL_RE.test(quote.trim())) {
    const vagueMatches = detectVagueWords(quote);
    if (vagueMatches.length > 0) {
      const firstVague = vagueMatches[0];
      return {
        ...item,
        status: 'unclear',
        ruleId: firstVague.ruleId,
        reason: firstVague.reason,
        question: firstVague.question,
      };
    }
  }

  return item;
}

/**
 * Deterministic 3-step Proof Lock gate over every candidate `BriefItem`:
 * - Step A (Propose): receives proposed `{ field, status, value, quote, start, end }`.
 * - Step B (Exact Quote & Support Check): verifies exact substring span and,
 *   for `confirmed` items, verifies key numbers, currency symbols, and core
 *   keywords in `value` are backed by `quote`. Failures are recorded in
 *   `rejectedQuotes[]` and downgraded to `missing`.
 * - Step C (Clarity & Negation Check): downgrades `confirmed` items whose
 *   verified quote contains a vague word, tentative phrase, edge-case
 *   ambiguity, or negation trigger to `unclear` with a clarifying question.
 */
export function verifyWithProofLock(
  originalText: string,
  candidates: readonly BriefItem[],
): ProofLockResult {
  const rejectedQuotes: string[] = [];

  const items = candidates.map((item) => {
    if (item.status === 'missing') {
      return item;
    }

    // Step B.1: Exact verbatim substring span check
    if (!isValidQuoteSpan(originalText, item.quote, item.start, item.end)) {
      return downgradeToMissing(
        item,
        'Claim dropped because its source quote could not be verified verbatim.',
        rejectedQuotes,
      );
    }

    // Step B.2: Supported-value check for confirmed claims
    if (item.status === 'confirmed' && !isValueSupportedByQuote(item.value, item.quote)) {
      return downgradeToMissing(
        item,
        'Claim dropped because its value contains details not supported by the source quote.',
        rejectedQuotes,
      );
    }

    // Step C: Clarity & negation check for confirmed claims
    if (item.status === 'confirmed') {
      return applyClarityAndNegationCheck(item, item.quote);
    }

    return item;
  });

  return { items, rejectedQuotes };
}
