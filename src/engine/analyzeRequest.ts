import type { BriefItem, ChecklistField, ReviewResult } from '../types/brief';
import {
  findStrippedLineRanges,
  isRangeInStrippedLines,
  normalizeRequest,
} from './normalize';
import { detectVagueWords, type VagueWordMatch } from './vagueWords';

interface MissingChecklistSpec {
  id: string;
  field: Exclude<ChecklistField, 'deliverable' | 'style'>;
  label: string;
  reason: string;
  question: string;
  priority: number;
}

const FIXED_CHECKLIST_SPECS: readonly MissingChecklistSpec[] = [
  {
    id: 'missing-pages',
    field: 'pages',
    label: 'Pages',
    reason: 'No page count or sitemap found in the message.',
    question: 'Which specific pages do you need included?',
    priority: 3,
  },
  {
    id: 'missing-features',
    field: 'features',
    label: 'Features',
    reason: 'No functional features or integrations listed.',
    question: 'What features are required (e.g., contact form, CMS, booking)?',
    priority: 4,
  },
  {
    id: 'missing-content-owner',
    field: 'content_owner',
    label: 'Content Owner',
    reason: 'Copy, images, and brand asset ownership is unspecified.',
    question: 'Who will provide the text copy, logo, and images?',
    priority: 5,
  },
  {
    id: 'missing-deadline',
    field: 'deadline',
    label: 'Deadline',
    reason: 'No target launch date or timeline mentioned.',
    question: 'What is your target launch date?',
    priority: 6,
  },
  {
    id: 'missing-budget',
    field: 'budget',
    label: 'Budget',
    reason: 'No budget or investment range found.',
    question: 'Do you have a target budget range for this project?',
    priority: 7,
  },
  {
    id: 'missing-definition-of-done',
    field: 'definition_of_done',
    label: 'Definition of Done',
    reason: 'Acceptance criteria and launch sign-off steps are missing.',
    question: 'What needs to be true for you to consider the project complete?',
    priority: 8,
  },
];

function createMissingItem(spec: MissingChecklistSpec): BriefItem {
  return {
    id: spec.id,
    field: spec.field,
    label: spec.label,
    status: 'missing',
    value: 'To be confirmed',
    quote: null,
    start: null,
    end: null,
    reason: spec.reason,
    question: spec.question,
    priority: spec.priority,
  };
}

function isValidQuoteSpan(
  originalText: string,
  quote: string | null,
  start: number | null,
  end: number | null,
): boolean {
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

function enforceProofLock(
  originalText: string,
  items: BriefItem[],
): { items: BriefItem[]; rejectedQuotes: string[] } {
  const rejectedQuotes: string[] = [];

  const verifiedItems = items.map((item) => {
    if (item.status === 'missing') {
      return item;
    }

    if (isValidQuoteSpan(originalText, item.quote, item.start, item.end)) {
      return item;
    }

    if (item.quote !== null && item.quote.length > 0) {
      rejectedQuotes.push(item.quote);
    }

    return {
      ...item,
      status: 'missing' as const,
      value: 'To be confirmed',
      quote: null,
      start: null,
      end: null,
      reason: 'Claim dropped because its source quote could not be verified verbatim.',
    };
  });

  return { items: verifiedItems, rejectedQuotes };
}

/**
 * Analyzes a raw client request locally using deterministic rules and Proof Lock
 * quote verification. Returns all 6 fixed checklist items safely even for
 * blank, whitespace-only, or header-only inputs.
 */
export function analyzeRequest(rawText: string): ReviewResult {
  const analyzedAt = new Date().toISOString();
  const { cleanedText, originalText, strippedHeaderCount } = normalizeRequest(rawText);

  if (cleanedText.length === 0) {
    return {
      originalText,
      strippedHeaderCount,
      items: FIXED_CHECKLIST_SPECS.map(createMissingItem),
      rejectedQuotes: [],
      engineMode: 'rules-only',
      analyzedAt,
    };
  }

  const strippedRanges = findStrippedLineRanges(originalText);
  const vagueMatches = detectVagueWords(originalText).filter(
    (match) => !isRangeInStrippedLines(match.start, match.end, strippedRanges),
  );

  const firstMatchByChecklistField = new Map<ChecklistField, VagueWordMatch>();
  const styleItems: BriefItem[] = [];

  for (const match of vagueMatches) {
    if (match.field === 'style') {
      styleItems.push({
        id: `${match.ruleId}-${match.start}`,
        field: 'style',
        label: 'Style & Tone',
        status: 'unclear',
        value: match.quote,
        quote: match.quote,
        start: match.start,
        end: match.end,
        reason: match.reason,
        ruleId: match.ruleId,
        question: match.question,
        priority: 2,
      });
      continue;
    }

    if (!firstMatchByChecklistField.has(match.field)) {
      firstMatchByChecklistField.set(match.field, match);
    }
  }

  const checklistItems = FIXED_CHECKLIST_SPECS.map((spec): BriefItem => {
    const match = firstMatchByChecklistField.get(spec.field);
    if (!match) {
      return createMissingItem(spec);
    }

    return {
      id: `${match.ruleId}-${spec.field}`,
      field: spec.field,
      label: spec.label,
      status: 'unclear',
      value: match.quote,
      quote: match.quote,
      start: match.start,
      end: match.end,
      reason: match.reason,
      ruleId: match.ruleId,
      question: match.question,
      priority: spec.priority,
    };
  });

  const { items, rejectedQuotes } = enforceProofLock(originalText, [
    ...styleItems,
    ...checklistItems,
  ]);

  return {
    originalText,
    strippedHeaderCount,
    items,
    rejectedQuotes,
    engineMode: 'rules-only',
    analyzedAt,
  };
}
