import type { ChecklistField } from '../types/brief';
import { FIELD_PRIORITIES } from './checklist';
import { normalizeApostrophes, type TextRange } from './normalize';
import { canonicalizeFeatureName } from './rules';

export interface ExtractedFact {
  id: string;
  field: ChecklistField;
  label: string;
  status: 'confirmed';
  value: string;
  quote: string;
  start: number;
  end: number;
  reason: string;
  question: null;
  ruleId: string;
  priority: number;
  source: 'rule';
}

export interface FeatureGuardContext {
  negatedFeatures?: ReadonlySet<string>;
  negatedRanges?: readonly TextRange[];
  minimizedFeatureRanges?: readonly TextRange[];
  tentativeRanges?: readonly TextRange[];
}

interface PatternExtractorSpec {
  ruleId: string;
  field: ChecklistField;
  label: string;
  pattern: string;
  flags: string;
  reason: string;
  trimTrailingPunctuation?: boolean;
}

function rangesOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number,
): boolean {
  return aStart < bEnd && aEnd > bStart;
}

function hasVerifiedSpan(text: string, start: number, end: number, quote: string): boolean {
  return (
    quote.length > 0 &&
    start >= 0 &&
    end > start &&
    end <= text.length &&
    text.slice(start, end) === quote
  );
}

function isRangeInsideAny(
  start: number,
  end: number,
  ranges: readonly TextRange[],
): boolean {
  return ranges.some((range) => start >= range.start && end <= range.end);
}

function collectPatternMatches(
  text: string,
  spec: PatternExtractorSpec,
  seenKeys?: Set<string>,
  excludedRanges?: readonly TextRange[],
): ExtractedFact[] {
  const matchText = normalizeApostrophes(text);
  const regex = new RegExp(spec.pattern, spec.flags);
  const results: ExtractedFact[] = [];

  for (const match of matchText.matchAll(regex)) {
    const start = match.index;
    if (typeof start !== 'number') {
      continue;
    }

    let rawQuote = text.slice(start, start + match[0].length);
    if (spec.trimTrailingPunctuation) {
      rawQuote = rawQuote.replace(/[.,;:)!\]]+$/, '');
    }

    const trimmedStartOffset = rawQuote.length - rawQuote.trimStart().length;
    const adjustedStart = start + trimmedStartOffset;
    const trimmedQuote = rawQuote.trim();
    const end = adjustedStart + trimmedQuote.length;

    if (!hasVerifiedSpan(text, adjustedStart, end, trimmedQuote)) {
      continue;
    }

    if (excludedRanges && isRangeInsideAny(adjustedStart, end, excludedRanges)) {
      continue;
    }

    if (seenKeys) {
      const key = trimmedQuote.toLowerCase();
      if (seenKeys.has(key)) {
        continue;
      }
      seenKeys.add(key);
    }

    results.push({
      id: `${spec.ruleId}-${adjustedStart}`,
      field: spec.field,
      label: spec.label,
      status: 'confirmed',
      value: trimmedQuote,
      quote: trimmedQuote,
      start: adjustedStart,
      end,
      reason: spec.reason,
      question: null,
      ruleId: spec.ruleId,
      priority: FIELD_PRIORITIES[spec.field],
      source: 'rule',
    });
  }

  return results;
}

function isSameClauseTentative(
  text: string,
  featureStart: number,
  featureEnd: number,
  tentativeRanges: readonly TextRange[],
): boolean {
  return tentativeRanges.some((range) => {
    if (rangesOverlap(featureStart, featureEnd, range.start, range.end)) {
      return true;
    }
    if (range.end > featureStart || featureStart - range.end > 30) {
      return false;
    }
    const between = text.slice(range.end, featureStart);
    return !/[.!?;\n]/.test(between);
  });
}

const DELIVERABLE_SPEC: PatternExtractorSpec = {
  ruleId: 'extract-deliverable',
  field: 'deliverable',
  label: 'Deliverable',
  pattern: '\\b(?:web\\s+app|landing\\s+page|mobile\\s+app|website|portfolio|store|redesign)\\b',
  flags: 'gi',
  reason: 'Deliverable is explicitly stated in the client request.',
};

const PAGE_COUNT_SPEC: PatternExtractorSpec = {
  ruleId: 'extract-pages-count',
  field: 'pages',
  label: 'Pages',
  pattern:
    '\\b(?:\\d{1,3}(?:\\s*(?:-|to)\\s*\\d{1,3})?|one|two|three|four|five|six|seven|eight|nine|ten|single)[-\\s]+pages?\\b',
  flags: 'gi',
  reason: 'Explicit page count found in the client request.',
};

const PAGE_NAME_TOKEN =
  '(?:home|about(?:\\s+us)?|contact(?:\\s+us)?(?!\\s+(?:forms?|details?|info(?:rmation)?|number|email|address)\\b)|services?|pricing|faq|blog|portfolio|products?|shop|gallery|team|testimonials?|privacy(?:\\s+policy)?|terms|careers?|menu(?!\\s+(?:bar|button|dropdown|icon|item)\\b))(?:\\s+page)?';

const NAV_ANCHOR_RE =
  /\b(?:home|about|services?|pricing|faq|gallery|team|testimonials?|careers?|menu|contact(?:\s+us)?\s+page)\b/i;

const PAGE_LIST_SPEC: PatternExtractorSpec = {
  ruleId: 'extract-pages-list',
  field: 'pages',
  label: 'Pages',
  pattern: `\\b${PAGE_NAME_TOKEN}(?:\\s*(?:,\\s*(?:and\\b|&)|,|/|\\band\\b|&)\\s*${PAGE_NAME_TOKEN})+\\b`,
  flags: 'gi',
  reason: 'Named page list found in the client request.',
};

const CONTENT_OWNER_SPECS: readonly PatternExtractorSpec[] = [
  {
    ruleId: 'extract-content-owner-active',
    field: 'content_owner',
    label: 'Content Owner',
    pattern:
      "\\b(?:i|we|client|our\\s+team|my\\s+team|you|your\\s+team|developer|designer|agency|studio)(?:'ll|\\s+will|\\s+can|\\s+shall|\\s+already)?\\s+(?:provide|supply|send|share|write|handle|own|have|buy|set\\s+up|manage)\\b[^.!?\\n]{0,60}\\b(?:copy|text|content|images?|photos?|logo|branding|brand\\s+assets?|hosting|domain)\\b",
    flags: 'gi',
    reason: 'Content or asset ownership is explicitly stated.',
  },
  {
    ruleId: 'extract-content-owner-passive',
    field: 'content_owner',
    label: 'Content Owner',
    pattern:
      '\\b(?:copy|text|content|images?|photos?|logo|brand\\s+assets?|hosting|domain)\\s+(?:will\\s+be\\s+provided|is\\s+provided|is\\s+ready|already\\s+owned|provided|supplied)\\s+by\\s+(?:us|me|the\\s+client|you|our\\s+team|your\\s+team)\\b',
    flags: 'gi',
    reason: 'Content or asset ownership is explicitly stated.',
  },
  {
    ruleId: 'extract-content-owner-label',
    field: 'content_owner',
    label: 'Content Owner',
    pattern: '\\b(?:content|assets?|copy|logo)\\s+(?:owner|from)\\s*:\\s*[^.,;\\n]+',
    flags: 'gi',
    reason: 'Content or asset ownership is explicitly labeled.',
    trimTrailingPunctuation: true,
  },
  {
    ruleId: 'extract-content-owner-hinglish',
    field: 'content_owner',
    label: 'Content Owner',
    pattern:
      '\\b(?:copy|text|content|images?|photos?|logo|branding|brand\\s+assets?|hosting|domain)\\b[^.!?\\n]{0,60}\\bhum\\s+(?:de\\s+)?denge\\b',
    flags: 'gi',
    reason: 'Content or asset ownership is explicitly stated.',
  },
];

const MONTH_NAME =
  '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';

const DEADLINE_SPECS: readonly PatternExtractorSpec[] = [
  {
    ruleId: 'extract-deadline-labelled-duration',
    field: 'deadline',
    label: 'Deadline',
    pattern: '(?<=\\bdeadline\\b[^.!?\\n\\d]{0,12})\\d{1,3}\\s+(?:days?|weeks?|months?)\\b',
    flags: 'gi',
    reason: 'Explicit delivery duration provided.',
  },
  {
    ruleId: 'extract-deadline-iso',
    field: 'deadline',
    label: 'Deadline',
    pattern: '\\b\\d{4}-\\d{2}-\\d{2}\\b',
    flags: 'g',
    reason: 'Explicit target date provided.',
  },
  {
    ruleId: 'extract-deadline-dmy',
    field: 'deadline',
    label: 'Deadline',
    pattern: `\\b\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH_NAME}(?:\\s+\\d{4})?\\b`,
    flags: 'gi',
    reason: 'Explicit calendar date provided.',
  },
  {
    ruleId: 'extract-deadline-mdy',
    field: 'deadline',
    label: 'Deadline',
    pattern: `\\b${MONTH_NAME}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?\\b`,
    flags: 'gi',
    reason: 'Explicit calendar date provided.',
  },
  {
    ruleId: 'extract-deadline-numeric',
    field: 'deadline',
    label: 'Deadline',
    pattern: '\\b\\d{1,2}/\\d{1,2}/\\d{2,4}\\b',
    flags: 'g',
    reason: 'Explicit numeric date provided.',
  },
  {
    ruleId: 'extract-deadline-duration',
    field: 'deadline',
    label: 'Deadline',
    pattern:
      '\\b(?:in|within|over|delivery\\s+in|timeline(?:\\s+of)?)\\s+\\d{1,3}\\s+(?:business\\s+|working\\s+)?(?:days?|weeks?|months?)\\b',
    flags: 'gi',
    reason: 'Explicit delivery duration provided.',
  },
];

const BUDGET_AMOUNT_BODY = '\\d{1,3}(?:,\\d{2,3})*(?:\\.\\d{1,2})?(?:\\s?[kKlL])?';

const BUDGET_SPECS: readonly PatternExtractorSpec[] = [
  {
    ruleId: 'extract-budget-shorthand',
    field: 'budget',
    label: 'Budget',
    pattern: '(?<=\\bbudget\\b[^.!?\\n\\d₹$€£]{0,20})\\d{1,4}(?:\\.\\d{1,2})?\\s?(?:k|lakhs?|hazaa?r)\\b',
    flags: 'gi',
    reason: 'Explicit budget amount provided.',
  },
  {
    ruleId: 'extract-budget-symbol',
    field: 'budget',
    label: 'Budget',
    pattern: `(?<![A-Za-z0-9])(?:₹|\\$|€|£)\\s?${BUDGET_AMOUNT_BODY}(?:\\s*(?:-|–|to)\\s*(?:₹|\\$|€|£)?\\s?${BUDGET_AMOUNT_BODY})?`,
    flags: 'g',
    reason: 'Explicit currency budget amount provided.',
    trimTrailingPunctuation: true,
  },
  {
    ruleId: 'extract-budget-code-prefix',
    field: 'budget',
    label: 'Budget',
    pattern: `\\b(?:INR|USD|EUR|GBP|Rs\\.?)\\s*${BUDGET_AMOUNT_BODY}(?:\\s*(?:-|–|to)\\s*${BUDGET_AMOUNT_BODY})?\\b`,
    flags: 'gi',
    reason: 'Explicit currency budget amount provided.',
    trimTrailingPunctuation: true,
  },
  {
    ruleId: 'extract-budget-code-suffix',
    field: 'budget',
    label: 'Budget',
    pattern: `\\b${BUDGET_AMOUNT_BODY}\\s*(?:lakh|lakhs)?\\s*(?:INR|USD|EUR|GBP|rupees|dollars|euros|pounds)\\b`,
    flags: 'gi',
    reason: 'Explicit currency budget amount provided.',
    trimTrailingPunctuation: true,
  },
];

const DOD_SPECS: readonly PatternExtractorSpec[] = [
  {
    ruleId: 'extract-dod-revisions',
    field: 'definition_of_done',
    label: 'Definition of Done',
    pattern: '\\b(?:\\d+|one|two|three|four|five)\\s+(?:rounds?\\s+of\\s+)?revisions?\\b',
    flags: 'gi',
    reason: 'Explicit revision limit defines completion scope.',
  },
  {
    ruleId: 'extract-dod-targets',
    field: 'definition_of_done',
    label: 'Definition of Done',
    pattern:
      '\\b(?:works?\\s+on|tested\\s+on|supports?|compatible\\s+with|responsive\\s+(?:on|across))\\s+(?:mobile|desktop|tablet|ios|android|chrome|safari|firefox|edge|all\\s+browsers?)(?:[^.!?\\n]{0,40})?(?=[.!?\\n]|$)',
    flags: 'gi',
    reason: 'Explicit browser or device target criteria provided.',
    trimTrailingPunctuation: true,
  },
  {
    ruleId: 'extract-dod-criteria',
    field: 'definition_of_done',
    label: 'Definition of Done',
    pattern:
      '\\b(?:definition\\s+of\\s+done|acceptance\\s+criteria|sign[- ]?off|live\\s+on\\s+(?:production|our\\s+domain|[a-z0-9.-]+\\.[a-z]{2,})|handoff|handover|source\\s+code\\s+(?:delivery|transfer|included)|deployed?\\s+to\\s+\\w+|lighthouse\\s+score\\s*\\d+)\\b',
    flags: 'gi',
    reason: 'Explicit launch or handoff criterion provided.',
  },
  {
    ruleId: 'extract-dod-responsive',
    field: 'definition_of_done',
    label: 'Definition of Done',
    pattern: '\\b(?:mobile[- ]first|desktop\\s+and\\s+mobile|mobile\\s+and\\s+desktop)\\b',
    flags: 'gi',
    reason: 'Explicit device support target provided.',
  },
];

const STYLE_SPECS: readonly PatternExtractorSpec[] = [
  {
    ruleId: 'extract-style-url',
    field: 'style',
    label: 'Style & Tone',
    pattern: 'https?://[^\\s<>"{}|\\\\^`]+',
    flags: 'gi',
    reason: 'Concrete reference URL provided for visual direction.',
    trimTrailingPunctuation: true,
  },
  {
    ruleId: 'extract-style-guidelines',
    field: 'style',
    label: 'Style & Tone',
    pattern:
      '\\b(?:brand\\s+(?:guide(?:line)?s?|book|kit)|style\\s+guide|figma\\s+(?:link|file|design|mockup)|design\\s+system|color\\s+palette)\\b',
    flags: 'gi',
    reason: 'Concrete brand or design guideline reference provided.',
  },
  {
    ruleId: 'extract-style-hex',
    field: 'style',
    label: 'Style & Tone',
    pattern: '(?<![A-Za-z0-9&#])#[0-9a-f]{6}\\b',
    flags: 'gi',
    reason: 'Explicit brand hex color specified.',
  },
];

function extractPageLists(text: string, seen?: Set<string>): ExtractedFact[] {
  return collectPatternMatches(text, PAGE_LIST_SPEC, seen).filter((item) =>
    NAV_ANCHOR_RE.test(item.quote),
  );
}

export function extractDeliverables(
  text: string,
  pageListRanges?: readonly TextRange[],
): ExtractedFact[] {
  const excludedRanges = pageListRanges ?? extractPageLists(text);
  return collectPatternMatches(text, DELIVERABLE_SPEC, new Set<string>(), excludedRanges);
}

export function extractPages(text: string): ExtractedFact[] {
  const seen = new Set<string>();
  const counts = collectPatternMatches(text, PAGE_COUNT_SPEC, seen);
  const lists = extractPageLists(text, seen);
  return [...counts, ...lists].sort((a, b) => a.start - b.start || a.end - b.end);
}

export function extractFeatures(
  text: string,
  guards: FeatureGuardContext = {},
): ExtractedFact[] {
  const negatedFeatures = guards.negatedFeatures ?? new Set<string>();
  const negatedRanges = guards.negatedRanges ?? [];
  const minimizedRanges = guards.minimizedFeatureRanges ?? [];
  const tentativeRanges = guards.tentativeRanges ?? [];

  const regex = new RegExp(
    '\\b(?:contact\\s+form|booking|payments?|log-?in|blog|search|dashboard)\\b',
    'gi',
  );
  const seen = new Set<string>();
  const results: ExtractedFact[] = [];

  for (const match of text.matchAll(regex)) {
    const start = match.index;
    if (typeof start !== 'number') {
      continue;
    }

    const quote = match[0];
    const end = start + quote.length;
    if (!hasVerifiedSpan(text, start, end, quote)) {
      continue;
    }

    const canonical = canonicalizeFeatureName(quote);

    if (
      negatedFeatures.has(canonical) ||
      negatedRanges.some((r) => rangesOverlap(start, end, r.start, r.end)) ||
      minimizedRanges.some((r) => rangesOverlap(start, end, r.start, r.end)) ||
      isSameClauseTentative(text, start, end, tentativeRanges)
    ) {
      continue;
    }

    if (seen.has(canonical)) {
      continue;
    }
    seen.add(canonical);

    results.push({
      id: `extract-feature-${canonical.replace(/\s+/g, '-')}-${start}`,
      field: 'features',
      label: 'Features',
      status: 'confirmed',
      value: quote,
      quote,
      start,
      end,
      reason: 'Feature is explicitly requested and not negated.',
      question: null,
      ruleId: 'extract-features',
      priority: FIELD_PRIORITIES.features,
      source: 'rule',
    });
  }

  return results;
}

export function extractContentOwners(text: string): ExtractedFact[] {
  const seen = new Set<string>();
  const results = CONTENT_OWNER_SPECS.flatMap((spec) =>
    collectPatternMatches(text, spec, seen),
  );
  results.sort((a, b) => a.start - b.start || a.end - b.end);
  return results;
}

export function extractDeadlines(text: string): ExtractedFact[] {
  const results: ExtractedFact[] = [];
  for (const spec of DEADLINE_SPECS) {
    for (const candidate of collectPatternMatches(text, spec)) {
      if (results.some((existing) => rangesOverlap(candidate.start, candidate.end, existing.start, existing.end))) {
        continue;
      }
      results.push(candidate);
    }
  }
  results.sort((a, b) => a.start - b.start || a.end - b.end);
  return results;
}

export function extractBudgets(text: string): ExtractedFact[] {
  const results: ExtractedFact[] = [];
  for (const spec of BUDGET_SPECS) {
    for (const candidate of collectPatternMatches(text, spec)) {
      if (results.some((existing) => rangesOverlap(candidate.start, candidate.end, existing.start, existing.end))) {
        continue;
      }
      results.push(candidate);
    }
  }
  results.sort((a, b) => a.start - b.start || a.end - b.end);
  return results;
}

export function extractDefinitionsOfDone(text: string): ExtractedFact[] {
  const seen = new Set<string>();
  const results: ExtractedFact[] = [];
  for (const spec of DOD_SPECS) {
    for (const candidate of collectPatternMatches(text, spec, seen)) {
      if (results.some((existing) => rangesOverlap(candidate.start, candidate.end, existing.start, existing.end))) {
        continue;
      }
      results.push(candidate);
    }
  }
  results.sort((a, b) => a.start - b.start || a.end - b.end);
  return results;
}

export function extractStyles(text: string): ExtractedFact[] {
  const seen = new Set<string>();
  const results = STYLE_SPECS.flatMap((spec) => collectPatternMatches(text, spec, seen));
  results.sort((a, b) => a.start - b.start || a.end - b.end);
  return results;
}

/**
 * Runs all deterministic fact extractors against `text`, returning confirmed
 * items with exact verbatim `[start, end]` spans.
 */
export function extractFacts(
  text: string,
  guards: FeatureGuardContext = {},
): ExtractedFact[] {
  if (typeof text !== 'string' || text.length === 0) {
    return [];
  }

  const pages = extractPages(text);
  const pageListRanges = pages.filter((item) => item.ruleId === 'extract-pages-list');

  return [
    ...extractDeliverables(text, pageListRanges),
    ...pages,
    ...extractFeatures(text, guards),
    ...extractContentOwners(text),
    ...extractDeadlines(text),
    ...extractBudgets(text),
    ...extractDefinitionsOfDone(text),
    ...extractStyles(text),
  ];
}
