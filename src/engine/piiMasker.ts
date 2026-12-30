export const EMAIL_MASK_TOKEN = '[REDACTED_EMAIL]';
export const PHONE_MASK_TOKEN = '[REDACTED_PHONE]';

export type MaskKind = 'email' | 'phone';

export interface MaskReplacement {
  kind: MaskKind;
  token: string;
  start: number;
  end: number;
}

export interface PiiMaskResult {
  maskedText: string;
  emailCount: number;
  phoneCount: number;
  replacements: MaskReplacement[];
}

const MASK_TOKEN_RE = /\[REDACTED_(?:EMAIL|PHONE)\]/i;
const EMAIL_PATTERN = '[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\\.[A-Za-z0-9-]+)*\\.[A-Za-z]{2,}';
const PHONE_CANDIDATE_PATTERN =
  '(?<![A-Za-z0-9₹$€£])(?:\\(\\+\\d{1,3}\\)[ \\t.-]?|\\+\\d{1,3}[ \\t.-]?)?(?:\\(\\d{2,5}\\)[ \\t.-]?)?\\d[\\d \\t().-]{5,18}\\d(?![A-Za-z0-9])';
const NUMERIC_SEPARATOR_PREFIX_RE = /\d[.,]$/;
const DECIMAL_LIKE_RE = /^\d{1,2}\.\d{6,}$/;
const DATE_LIKE_RE = /^\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4}$/;
const CURRENCY_OR_AMOUNT_PREFIX_RE =
  /(?:[₹$€£]|\b(?:rs\.?|inr|usd|eur|gbp|rupees?|dollars?|euros?|pounds?|budget|price|cost|amount)(?:[ \t]*(?:is|of|around|approx\.?|:|-|~))?)[ \t]*$/i;

const MIN_INTERNATIONAL_DIGITS = 7;
const MIN_DOMESTIC_DIGITS = 10;
const MAX_PHONE_DIGITS = 15;

function rangesOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number,
): boolean {
  return aStart < bEnd && aEnd > bStart;
}

function countDigits(value: string): number {
  let count = 0;
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code >= 48 && code <= 57) {
      count += 1;
    }
  }
  return count;
}

function isLikelyPhoneNumber(text: string, start: number, candidate: string): boolean {
  const trimmed = candidate.trim();
  if (trimmed.length === 0) {
    return false;
  }

  // Never mask numeric dates such as 2026-12-30 or 15.03.2026, or decimal numbers like 3.1415926535.
  if (DATE_LIKE_RE.test(trimmed) || DECIMAL_LIKE_RE.test(trimmed)) {
    return false;
  }

  // Never mask amounts/decimals glued after a digit and "." or "," (e.g. 1,50,000, 3.1415926535),
  // while still masking phones glued after labels such as "Ph.9876543210" or "WhatsApp,9876543210".
  const prefixStart = Math.max(0, start - 20);
  const prefix = text.slice(prefixStart, start);
  if (NUMERIC_SEPARATOR_PREFIX_RE.test(prefix)) {
    return false;
  }

  // Never mask amounts or budgets immediately preceded by currency/amount cues.
  if (CURRENCY_OR_AMOUNT_PREFIX_RE.test(prefix)) {
    return false;
  }

  // Balanced parentheses check prevents swallowing stray surrounding parens.
  const openCount = (trimmed.match(/\(/g) ?? []).length;
  const closeCount = (trimmed.match(/\)/g) ?? []).length;
  if (openCount !== closeCount) {
    return false;
  }

  const digits = countDigits(trimmed);
  if (digits > MAX_PHONE_DIGITS) {
    return false;
  }

  const hasInternationalPrefix = trimmed.startsWith('+') || trimmed.startsWith('(+');
  const minDigits = hasInternationalPrefix ? MIN_INTERNATIONAL_DIGITS : MIN_DOMESTIC_DIGITS;
  return digits >= minDigits;
}

/**
 * Returns true if the text contains any PII mask token produced by `maskPii`.
 */
export function containsMaskToken(text: string): boolean {
  if (typeof text !== 'string' || text.length === 0) {
    return false;
  }
  return MASK_TOKEN_RE.test(text);
}

/**
 * Masks email addresses and phone numbers while leaving dates (e.g. `15 March`,
 * `2026-12-30`) and monetary amounts (e.g. `₹25,000`, `$5,000`) intact.
 */
export function maskPii(text: string): PiiMaskResult {
  if (typeof text !== 'string' || text.length === 0) {
    return {
      maskedText: '',
      emailCount: 0,
      phoneCount: 0,
      replacements: [],
    };
  }

  const replacements: MaskReplacement[] = [];

  const emailRegex = new RegExp(EMAIL_PATTERN, 'g');
  for (const match of text.matchAll(emailRegex)) {
    const start = match.index;
    if (typeof start !== 'number') {
      continue;
    }
    replacements.push({
      kind: 'email',
      token: EMAIL_MASK_TOKEN,
      start,
      end: start + match[0].length,
    });
  }

  const phoneRegex = new RegExp(PHONE_CANDIDATE_PATTERN, 'g');
  for (const match of text.matchAll(phoneRegex)) {
    const start = match.index;
    if (typeof start !== 'number') {
      continue;
    }
    const raw = match[0];
    const leadTrim = raw.length - raw.trimStart().length;
    const trimmed = raw.trim();
    const adjStart = start + leadTrim;
    const adjEnd = adjStart + trimmed.length;

    if (
      replacements.some((existing) =>
        rangesOverlap(adjStart, adjEnd, existing.start, existing.end),
      )
    ) {
      continue;
    }

    if (!isLikelyPhoneNumber(text, adjStart, trimmed)) {
      continue;
    }

    replacements.push({
      kind: 'phone',
      token: PHONE_MASK_TOKEN,
      start: adjStart,
      end: adjEnd,
    });
  }

  replacements.sort((a, b) => a.start - b.start || a.end - b.end);

  let maskedText = '';
  let cursor = 0;
  let emailCount = 0;
  let phoneCount = 0;

  for (const replacement of replacements) {
    maskedText += text.slice(cursor, replacement.start);
    maskedText += replacement.token;
    cursor = replacement.end;
    if (replacement.kind === 'email') {
      emailCount += 1;
    } else {
      phoneCount += 1;
    }
  }
  maskedText += text.slice(cursor);

  return {
    maskedText,
    emailCount,
    phoneCount,
    replacements,
  };
}
