import type { ChecklistField } from '../types/brief';

export interface VagueTermRule {
  term: string;
  ruleId: string;
  field: ChecklistField;
  reason: string;
  question: string;
}

export interface VagueWordMatch {
  term: string;
  quote: string;
  start: number;
  end: number;
  field: ChecklistField;
  reason: string;
  question: string;
  ruleId: string;
}

export const VAGUE_TERM_RULES: readonly VagueTermRule[] = [
  {
    term: 'user-friendly',
    ruleId: 'vague-user-friendly',
    field: 'style',
    reason: '"user-friendly" is subjective without specific usability goals or user flows.',
    question: 'Which specific user tasks need to be easiest, or what usability criteria matter most?',
  },
  {
    term: 'affordable',
    ruleId: 'vague-affordable',
    field: 'budget',
    reason: '"affordable" does not define a concrete budget or price range.',
    question: 'What target budget range or cap do you have in mind for this project?',
  },
  {
    term: 'quickly',
    ruleId: 'vague-quickly',
    field: 'deadline',
    reason: '"quickly" signals urgency without a measurable target date.',
    question: 'What exact launch date or week are you aiming for?',
  },
  {
    term: 'modern',
    ruleId: 'vague-modern',
    field: 'style',
    reason: '"modern" is subjective without visual references or brand guidelines.',
    question: 'Could you share 2–3 reference sites that capture the modern look you want?',
  },
  {
    term: 'simple',
    ruleId: 'vague-simple',
    field: 'style',
    reason: '"simple" does not clarify how minimal the layout, copy, or features should be.',
    question: 'What should be kept minimal—visual layout, number of pages, or feature set?',
  },
  {
    term: 'clean',
    ruleId: 'vague-clean',
    field: 'style',
    reason: '"clean" is subjective without concrete visual or layout examples.',
    question: 'Can you share examples of layouts or brands that feel "clean" to you?',
  },
  {
    term: 'ASAP',
    ruleId: 'vague-asap',
    field: 'deadline',
    reason: '"ASAP" implies urgency without specifying a firm delivery date.',
    question: 'Is there a hard deadline or event date this needs to be live before?',
  },
  {
    term: 'fast',
    ruleId: 'vague-fast',
    field: 'deadline',
    reason: '"fast" is non-measurable—it could mean delivery speed or page load performance.',
    question: 'Do you mean a quick delivery date, fast page load speed, or both?',
  },
  {
    term: 'soon',
    ruleId: 'vague-soon',
    field: 'deadline',
    reason: '"soon" does not specify a target delivery date or timeline.',
    question: 'What specific date or timeframe does "soon" mean for launch?',
  },
  {
    term: 'nice',
    ruleId: 'vague-nice',
    field: 'style',
    reason: '"nice" is subjective and gives no measurable design direction.',
    question: 'What specific qualities or reference sites would make the result feel "nice" to you?',
  },
  {
    term: 'jaldi',
    ruleId: 'vague-jaldi',
    field: 'deadline',
    reason: '"jaldi" signals urgency without specifying a firm delivery date.',
    question: 'What exact launch date or week are you aiming for?',
  },
];

const RULES_BY_LOWER_TERM = new Map<string, VagueTermRule>(
  VAGUE_TERM_RULES.map((rule) => [rule.term.toLowerCase(), rule]),
);

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function createVagueWordRegex(): RegExp {
  const alternation = VAGUE_TERM_RULES.map((rule) => escapeRegex(rule.term)).join('|');
  return new RegExp(`\\b(?:${alternation})\\b`, 'gi');
}

/**
 * Detects subjective/non-measurable terms in `text` and returns exact
 * `[start, end]` character offsets verified against `text.slice(start, end)`.
 */
export function detectVagueWords(text: string): VagueWordMatch[] {
  if (typeof text !== 'string' || text.length === 0) {
    return [];
  }

  const regex = createVagueWordRegex();
  const matches: VagueWordMatch[] = [];

  for (let match = regex.exec(text); match !== null; match = regex.exec(text)) {
    const start = match.index;
    const rawQuote = match[0];
    const end = start + rawQuote.length;
    const verifiedQuote = text.slice(start, end);

    if (verifiedQuote.length === 0 || verifiedQuote !== rawQuote) {
      continue;
    }

    const rule = RULES_BY_LOWER_TERM.get(verifiedQuote.toLowerCase());
    if (!rule) {
      continue;
    }

    matches.push({
      term: rule.term,
      quote: verifiedQuote,
      start,
      end,
      field: rule.field,
      reason: rule.reason,
      question: rule.question,
      ruleId: rule.ruleId,
    });
  }

  matches.sort((a, b) => a.start - b.start || a.end - b.end);
  return matches;
}
