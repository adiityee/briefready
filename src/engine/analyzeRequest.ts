import type { BriefItem, ReviewResult } from '../types/brief';
import { FIELD_PRIORITIES, applyFixedChecklist } from './checklist';
import { extractFacts, type FeatureGuardContext } from './extractors';
import {
  findStrippedLineRanges,
  isRangeInStrippedLines,
  normalizeRequest,
  type TextRange,
} from './normalize';
import { verifyWithProofLock } from './proofLock';
import { detectEdgeCaseRules, findClauseBounds, type EdgeCaseRuleMatch } from './rules';
import { detectVagueWords } from './vagueWords';

export const MAX_INPUT_CHARS = 20000;

function rangesOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number,
): boolean {
  return aStart < bEnd && aEnd > bStart;
}

function buildGuardContext(ruleMatches: readonly EdgeCaseRuleMatch[]): FeatureGuardContext {
  const negatedFeatures = new Set<string>();
  const negatedRanges: TextRange[] = [];
  const minimizedFeatureRanges: TextRange[] = [];
  const tentativeRanges: TextRange[] = [];

  for (const match of ruleMatches) {
    if (match.ruleId === 'negation_guard') {
      negatedRanges.push({ start: match.start, end: match.end });
      if (match.feature) {
        negatedFeatures.add(match.feature);
      }
    } else if (match.ruleId === 'minimized_complexity') {
      minimizedFeatureRanges.push({ start: match.start, end: match.end });
    } else if (match.ruleId === 'tentative_scope') {
      tentativeRanges.push({ start: match.start, end: match.end });
    }
  }

  return {
    negatedFeatures,
    negatedRanges,
    minimizedFeatureRanges,
    tentativeRanges,
  };
}

/**
 * Analyzes a raw client request locally using deterministic normalizer,
 * edge-case rules, vague-term detection, fact extractors, fixed 6-item
 * checklist enforcement, and Proof Lock quote verification.
 */
export function analyzeRequest(rawText: string): ReviewResult {
  const startMs = performance.now();
  const analyzedAt = new Date().toISOString();
  const cappedText = typeof rawText === 'string' ? rawText.slice(0, MAX_INPUT_CHARS) : '';
  const { cleanedText, originalText, strippedHeaderCount } = normalizeRequest(cappedText);

  if (cleanedText.length === 0) {
    const { items, rejectedQuotes } = verifyWithProofLock(
      originalText,
      applyFixedChecklist([]),
    );
    const durationMs = Math.round((performance.now() - startMs) * 100) / 100;
    return {
      originalText,
      strippedHeaderCount,
      items,
      rejectedQuotes,
      engineMode: 'rules-only',
      analyzedAt,
      durationMs,
    };
  }

  const strippedRanges = findStrippedLineRanges(originalText);

  const ruleMatches = detectEdgeCaseRules(originalText).filter(
    (match) => !isRangeInStrippedLines(match.start, match.end, strippedRanges),
  );

  // Build guard context with tentativeRanges cleared so we can detect extracted
  // features that share a clause with a tentative_scope match (before or after)
  // and merge them into a single unclear clause-quoted item.
  const guardContext = buildGuardContext(ruleMatches);
  const featureGuardWithoutTentative: FeatureGuardContext = {
    negatedFeatures: guardContext.negatedFeatures,
    negatedRanges: guardContext.negatedRanges,
    minimizedFeatureRanges: guardContext.minimizedFeatureRanges,
    tentativeRanges: [],
  };

  const allExtractedFacts = extractFacts(originalText, featureGuardWithoutTentative).filter(
    (fact) => !isRangeInStrippedLines(fact.start, fact.end, strippedRanges),
  );

  // Group tentative_scope rule matches by clause bounds.
  const tentativeByClause = new Map<
    string,
    { start: number; end: number; matches: EdgeCaseRuleMatch[]; features: string[] }
  >();
  for (const match of ruleMatches) {
    if (match.ruleId !== 'tentative_scope') {
      continue;
    }
    const bounds = findClauseBounds(originalText, match.start, match.end);
    const key = `${bounds.start}:${bounds.end}`;
    const bucket = tentativeByClause.get(key);
    if (bucket) {
      bucket.matches.push(match);
    } else {
      tentativeByClause.set(key, {
        start: bounds.start,
        end: bounds.end,
        matches: [match],
        features: [],
      });
    }
  }

  // Move extracted features that fall in the same clause as a tentative_scope
  // match into that clause's bucket; features in other clauses stay confirmed.
  const extractedFacts = allExtractedFacts.filter((fact) => {
    if (fact.field !== 'features') {
      return true;
    }
    const bounds = findClauseBounds(originalText, fact.start, fact.end);
    const key = `${bounds.start}:${bounds.end}`;
    const bucket = tentativeByClause.get(key);
    if (!bucket) {
      return true;
    }
    if (!bucket.features.some((name) => name.toLowerCase() === fact.value.toLowerCase())) {
      bucket.features.push(fact.value);
    }
    return false;
  });

  // Reuse Day 1 vague-word detector without duplicating spans already covered
  // by an edge-case rule (e.g., "simple" inside "simple login") or a confirmed
  // extractor (e.g., a URL containing a vague word).
  const vagueMatches = detectVagueWords(originalText).filter(
    (match) =>
      !isRangeInStrippedLines(match.start, match.end, strippedRanges) &&
      !ruleMatches.some((rule) =>
        rangesOverlap(match.start, match.end, rule.start, rule.end),
      ) &&
      !extractedFacts.some((fact) =>
        rangesOverlap(match.start, match.end, fact.start, fact.end),
      ),
  );

  const mergedRuleMatches: EdgeCaseRuleMatch[] = ruleMatches.filter(
    (match) => match.ruleId !== 'tentative_scope',
  );
  const tentativeItems: BriefItem[] = [];
  for (const bucket of tentativeByClause.values()) {
    const first = bucket.matches[0];
    if (bucket.features.length > 0) {
      const clauseQuote = originalText.slice(bucket.start, bucket.end);
      tentativeItems.push({
        id: `tentative_scope-${bucket.start}`,
        field: 'features',
        label: 'Features',
        status: 'unclear',
        value: bucket.features.join(', '),
        quote: clauseQuote,
        start: bucket.start,
        end: bucket.end,
        reason: first.reason,
        ruleId: first.ruleId,
        question: first.question,
        priority: first.priority,
        source: 'rule',
      });
    } else {
      for (const match of bucket.matches) {
        tentativeItems.push({
          id: `${match.ruleId}-${match.start}`,
          field: match.field,
          label: match.label,
          status: 'unclear',
          value: match.quote,
          quote: match.quote,
          start: match.start,
          end: match.end,
          reason: match.reason,
          ruleId: match.ruleId,
          question: match.question,
          priority: match.priority,
          source: 'rule',
        });
      }
    }
  }

  const ruleItems: BriefItem[] = [
    ...mergedRuleMatches.map((match) => ({
      id: `${match.ruleId}-${match.start}`,
      field: match.field,
      label: match.label,
      status: 'unclear' as const,
      value: match.quote,
      quote: match.quote,
      start: match.start,
      end: match.end,
      reason: match.reason,
      ruleId: match.ruleId,
      question: match.question,
      priority: match.priority,
      source: 'rule' as const,
    })),
    ...tentativeItems,
  ];

  const vagueItems: BriefItem[] = vagueMatches.map((match) => ({
    id: `${match.ruleId}-${match.start}`,
    field: match.field,
    label: match.field === 'style' ? 'Style & Tone' : match.field,
    status: 'unclear',
    value: match.quote,
    quote: match.quote,
    start: match.start,
    end: match.end,
    reason: match.reason,
    ruleId: match.ruleId,
    question: match.question,
    priority: FIELD_PRIORITIES[match.field],
    source: 'rule',
  }));

  const labelByField = new Map<string, string>([
    ['deliverable', 'Deliverable'],
    ['pages', 'Pages'],
    ['features', 'Features'],
    ['content_owner', 'Content Owner'],
    ['deadline', 'Deadline'],
    ['budget', 'Budget'],
    ['definition_of_done', 'Definition of Done'],
    ['style', 'Style & Tone'],
  ]);

  const normalizedVagueItems: BriefItem[] = vagueItems.map((item) => ({
    ...item,
    label: labelByField.get(item.field) ?? item.label,
  }));

  const allMatchedItems: BriefItem[] = [
    ...extractedFacts,
    ...ruleItems,
    ...normalizedVagueItems,
  ];

  // Keep non-checklist items grouped cleanly (deliverables first, then style)
  // before the fixed 6-item checklist slots.
  const deliverableItems = allMatchedItems
    .filter((item) => item.field === 'deliverable')
    .sort((a, b) => (a.start ?? 0) - (b.start ?? 0));
  const styleItems = allMatchedItems
    .filter((item) => item.field === 'style')
    .sort((a, b) => (a.start ?? 0) - (b.start ?? 0));
  const checklistCandidates = allMatchedItems
    .filter((item) => item.field !== 'deliverable' && item.field !== 'style')
    .sort((a, b) => (a.start ?? 0) - (b.start ?? 0));

  const checklistApplied = applyFixedChecklist([
    ...deliverableItems,
    ...styleItems,
    ...checklistCandidates,
  ]);

  const { items, rejectedQuotes } = verifyWithProofLock(originalText, checklistApplied);
  const durationMs = Math.round((performance.now() - startMs) * 100) / 100;

  return {
    originalText,
    strippedHeaderCount,
    items,
    rejectedQuotes,
    engineMode: 'rules-only',
    analyzedAt,
    durationMs,
  };
}
