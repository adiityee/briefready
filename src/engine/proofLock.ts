import type { BriefItem, ChecklistField, EvidenceCheck } from '../types/brief';
import { FIXED_CHECKLIST_SPECS } from './checklist';
import { normalizeApostrophes } from './normalize';
import { NEGATION_GUARD_QUESTION, detectEdgeCaseRules, type EdgeCaseRuleId } from './rules';
import { findUncertainty } from './uncertainty';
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
  /\b(?:no|not|never|neither|nor|without|don'?t|doesn'?t|didn'?t|won'?t|can'?t|cannot|couldn'?t|wouldn'?t|shouldn'?t|isn'?t|aren'?t|exclude[ds]?|omit(?:ted)?|skip(?:ped)?|cancel(?:s|l?ed|ling)?|nahi|nahin|nhi|mat|bina)\b/i;
const EXTRA_TENTATIVE_RE =
  /\b(?:probably|possibly|perhaps|tbd|to be decided|tentative(?:ly)?|shayad|baad\s+mein)\b/i;
const INDEPENDENT_CLAUSE_RE =
  /\b(?:is|are|was|were|am|will|would|should|shall|must|can|could|may|have|has|had|need|needs|want|wants|chahiye|include|includes|add|build|make|create|launch|deliver|provide|supply|send|share|use|prefer|require|requires|support|supports|expect|aim)\b|'(?:ll|re|ve|m|s|d)\b|^\s*(?:(?:and|then)\s+)?(?:i|we|you|they|he|she|it|our|my|your|just|only|please|instead|however|also|actually)\b/i;

interface TextClause {
  start: number;
  end: number;
  text: string;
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

/**
 * Finds the sentence segment containing `[start, end]`, bounded by `.`, `!`,
 * `?`, `;`, newline, or the standalone word `but`. Never splits inside
 * `[start, end]` itself so URLs and multi-token quotes stay intact.
 */
function findSentenceSegmentBounds(
  text: string,
  start: number,
  end: number,
): { start: number; end: number } {
  let segStart = 0;
  for (let i = start - 1; i >= 0; i -= 1) {
    if (STRONG_CLAUSE_DELIMITER_RE.test(text[i])) {
      segStart = i + 1;
      break;
    }
    if (i >= 2 && isButKeywordAt(text, i - 2)) {
      segStart = i + 1;
      break;
    }
  }

  let segEnd = text.length;
  for (let i = end; i < text.length; i += 1) {
    if (STRONG_CLAUSE_DELIMITER_RE.test(text[i]) || isButKeywordAt(text, i)) {
      segEnd = i;
      break;
    }
  }

  return { start: segStart, end: segEnd };
}

/**
 * Splits a sentence segment into clauses on a comma followed by a space
 * (never splitting numbers like `₹25,000` and never splitting inside
 * `[protectedStart, protectedEnd]`).
 */
function splitSegmentIntoClauses(
  text: string,
  segStart: number,
  segEnd: number,
  protectedStart: number,
  protectedEnd: number,
): TextClause[] {
  const clauses: TextClause[] = [];
  let cursor = segStart;

  for (let i = segStart; i < segEnd; i += 1) {
    const insideProtected = i >= protectedStart && i < protectedEnd;
    if (insideProtected) {
      continue;
    }

    if (text[i] === ',' && i + 1 < segEnd && text[i + 1] === ' ') {
      const raw = text.slice(cursor, i);
      const leadTrim = raw.length - raw.trimStart().length;
      const trimmed = raw.trim();
      if (trimmed.length > 0) {
        const clauseStart = cursor + leadTrim;
        clauses.push({ start: clauseStart, end: clauseStart + trimmed.length, text: trimmed });
      }
      cursor = i + 2;
      i += 1;
    }
  }

  const tail = text.slice(cursor, segEnd);
  const tailLeadTrim = tail.length - tail.trimStart().length;
  const trimmedTail = tail.trim();
  if (trimmedTail.length > 0) {
    const clauseStart = cursor + tailLeadTrim;
    clauses.push({
      start: clauseStart,
      end: clauseStart + trimmedTail.length,
      text: trimmedTail,
    });
  }

  return clauses;
}

function hasNegationTrigger(text: string): boolean {
  const matchText = normalizeApostrophes(text);
  if (GENERIC_NEGATION_RE.test(matchText)) {
    return true;
  }
  return detectEdgeCaseRules(text).some((match) => match.ruleId === 'negation_guard');
}

function isNegatedByClauseOrList(
  clauses: readonly TextClause[],
  targetIndex: number,
): boolean {
  const target = clauses[targetIndex];
  if (hasNegationTrigger(target.text)) {
    return true;
  }

  // Carry a preceding negation across comma-separated list items such as
  // "We don't want a blog, contact form or booking" until a new independent
  // clause introduces its own subject or verb.
  if (INDEPENDENT_CLAUSE_RE.test(normalizeApostrophes(target.text))) {
    return false;
  }

  for (let j = targetIndex - 1; j >= 0; j -= 1) {
    const prev = clauses[j];
    if (hasNegationTrigger(prev.text)) {
      return true;
    }
    if (INDEPENDENT_CLAUSE_RE.test(normalizeApostrophes(prev.text))) {
      return false;
    }
  }

  return false;
}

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
  return normalizeApostrophes(text)
    .toLowerCase()
    .replace(/'/g, '')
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

function recordCheck(checks: EvidenceCheck[], entry: EvidenceCheck): void {
  const existingIndex = checks.findIndex((check) => check.id === entry.id);
  if (existingIndex >= 0) {
    checks[existingIndex] = entry;
  } else {
    checks.push(entry);
  }
}

function downgradeToMissing(
  item: BriefItem,
  reason: string,
  rejectedQuotes: string[],
  checks: EvidenceCheck[],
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
    checks,
  };
}

function applyClarityAndNegationCheck(
  item: BriefItem,
  originalText: string,
  quote: string,
  start: number,
  end: number,
  checks: EvidenceCheck[],
): BriefItem {
  const segmentBounds = findSentenceSegmentBounds(originalText, start, end);
  const clauses = splitSegmentIntoClauses(
    originalText,
    segmentBounds.start,
    segmentBounds.end,
    start,
    end,
  );
  const targetIndex = clauses.findIndex(
    (clause) => start >= clause.start && end <= clause.end,
  );
  const clauseText =
    targetIndex >= 0
      ? clauses[targetIndex].text
      : originalText.slice(segmentBounds.start, segmentBounds.end).trim();

  // Check negation across the enclosing clause and any preceding negated list
  // items in the same sentence segment (never crossing . ! ? ; newline or "but").
  if (
    targetIndex >= 0
      ? isNegatedByClauseOrList(clauses, targetIndex)
      : hasNegationTrigger(clauseText)
  ) {
    const clauseNegation = detectEdgeCaseRules(clauseText).find(
      (match) => match.ruleId === 'negation_guard',
    );
    const reason =
      clauseNegation?.reason ?? 'Clause contains a negation trigger and cannot be confirmed.';
    recordCheck(checks, { id: 'not_negated', passed: false, note: reason });
    return {
      ...item,
      status: 'unclear',
      ruleId: 'negation_guard',
      reason,
      question: NEGATION_GUARD_QUESTION,
      checks,
    };
  }
  recordCheck(checks, { id: 'not_negated', passed: true });

  const doubt = findUncertainty(originalText, item.field, start, end);
  if (doubt) {
    recordCheck(checks, { id: 'not_tentative', passed: false, note: doubt });
    return {
      ...item,
      status: 'unclear',
      ruleId: 'uncertainty_guard',
      reason: doubt,
      question: getChecklistQuestion(item.field),
      checks,
    };
  }

  // Check tentative wording across the enclosing clause.
  const clauseTentative = detectEdgeCaseRules(clauseText).find(
    (match) => match.ruleId === 'tentative_scope',
  );
  if (clauseTentative) {
    recordCheck(checks, {
      id: 'not_tentative',
      passed: false,
      note: clauseTentative.reason,
    });
    return {
      ...item,
      status: 'unclear',
      ruleId: 'tentative_scope',
      reason: clauseTentative.reason,
      question: clauseTentative.question,
      checks,
    };
  }

  if (EXTRA_TENTATIVE_RE.test(normalizeApostrophes(clauseText))) {
    const reason = 'Tentative wording suggests this scope item may be optional or deferred.';
    recordCheck(checks, { id: 'not_tentative', passed: false, note: reason });
    return {
      ...item,
      status: 'unclear',
      ruleId: 'tentative_scope',
      reason,
      question: 'Should this be included in phase 1 or moved to a later phase?',
      checks,
    };
  }
  recordCheck(checks, { id: 'not_tentative', passed: true });

  // Check remaining edge-case ambiguity and vague words on the quote itself so
  // sibling vague terms (e.g. "modern" in "Build a modern website quickly") do
  // not falsely downgrade an explicit deliverable.
  const ruleMatches = detectEdgeCaseRules(quote);
  for (const ruleId of EDGE_CASE_PRIORITY) {
    const hit = ruleMatches.find((match) => match.ruleId === ruleId);
    if (hit) {
      const checkId: EvidenceCheck['id'] =
        hit.ruleId === 'negation_guard'
          ? 'not_negated'
          : hit.ruleId === 'tentative_scope'
            ? 'not_tentative'
            : 'not_vague';
      recordCheck(checks, { id: checkId, passed: false, note: hit.reason });
      return {
        ...item,
        status: 'unclear',
        ruleId: hit.ruleId,
        reason: hit.reason,
        question: hit.question,
        checks,
      };
    }
  }

  if (!PURE_URL_RE.test(quote.trim())) {
    const vagueMatches = detectVagueWords(quote);
    if (vagueMatches.length > 0) {
      const firstVague = vagueMatches[0];
      recordCheck(checks, { id: 'not_vague', passed: false, note: firstVague.reason });
      return {
        ...item,
        status: 'unclear',
        ruleId: firstVague.ruleId,
        reason: firstVague.reason,
        question: firstVague.question,
        checks,
      };
    }
    recordCheck(checks, { id: 'not_vague', passed: true });
  } else {
    recordCheck(checks, {
      id: 'not_vague',
      passed: true,
      note: 'Skipped vague-word check for concrete URL.',
    });
  }

  return { ...item, checks };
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

  const items: BriefItem[] = candidates.map((item): BriefItem => {
    if (item.status === 'missing') {
      return item;
    }

    const checks: EvidenceCheck[] = [];

    // Step B.1: Exact verbatim substring span check
    if (!isValidQuoteSpan(originalText, item.quote, item.start, item.end)) {
      const reason = 'Claim dropped because its source quote could not be verified verbatim.';
      recordCheck(checks, { id: 'exact_quote', passed: false, note: reason });
      return downgradeToMissing(item, reason, rejectedQuotes, checks);
    }
    recordCheck(checks, { id: 'exact_quote', passed: true });

    // Step B.2: Supported-value check for confirmed claims and merged tentative claims
    if (
      item.status === 'confirmed' ||
      (item.status === 'unclear' && item.ruleId === 'tentative_scope')
    ) {
      if (!isValueSupportedByQuote(item.value, item.quote)) {
        const reason =
          'Claim dropped because its value contains details not supported by the source quote.';
        recordCheck(checks, { id: 'value_supported', passed: false, note: reason });
        return downgradeToMissing(item, reason, rejectedQuotes, checks);
      }
      recordCheck(checks, { id: 'value_supported', passed: true });
    }

    // Step C: Clarity & negation check against the enclosing clause
    if (item.status === 'confirmed') {
      return applyClarityAndNegationCheck(
        item,
        originalText,
        item.quote,
        item.start!,
        item.end!,
        checks,
      );
    }

    // Keep tentative_scope items unclear while recording the actual negation/tentative check
    if (item.status === 'unclear' && item.ruleId === 'tentative_scope') {
      const checked = applyClarityAndNegationCheck(
        item,
        originalText,
        item.quote,
        item.start!,
        item.end!,
        checks,
      );
      if (checked.status === 'unclear') {
        return checked;
      }
      recordCheck(checks, { id: 'not_tentative', passed: false, note: item.reason });
      return { ...item, status: 'unclear', checks };
    }

    return { ...item, checks };
  });

  return { items, rejectedQuotes };
}
