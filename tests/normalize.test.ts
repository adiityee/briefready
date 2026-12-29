import { describe, expect, it } from 'vitest';
import { analyzeRequest } from '../src/engine/analyzeRequest';
import { normalizeRequest } from '../src/engine/normalize';
import { detectVagueWords } from '../src/engine/vagueWords';

const FIXED_SIX_FIELDS = [
  'pages',
  'features',
  'content_owner',
  'deadline',
  'budget',
  'definition_of_done',
] as const;

describe('normalizeRequest', () => {
  it('normalizes CRLF line endings to LF with predictable indices', () => {
    const raw = 'Line one\r\nLine two\r\nmodern';
    const result = normalizeRequest(raw);

    expect(result.originalText).toBe('Line one\nLine two\nmodern');
    expect(result.cleanedText).toBe('Line one\nLine two\nmodern');
    expect(result.strippedHeaderCount).toBe(0);
    expect(result.originalText.indexOf('modern')).toBe(18);
  });

  it('strips forwarded email headers, separators, reply attributions, and quoted lines', () => {
    const raw = [
      'From: client@example.com',
      'Sent: Monday, December 28, 2026 9:00 AM',
      'To: studio@example.com',
      'Subject: Re: Website redesign',
      '',
      'Please build a modern website quickly.',
      '',
      '-----Original Message-----',
      'On Mon, Dec 28, 2026 at 8:30 AM Alice wrote:',
      '> We previously wanted a cheap blog ASAP.',
      '> Budget was unclear.',
    ].join('\r\n');

    const result = normalizeRequest(raw);

    expect(result.strippedHeaderCount).toBe(8);
    expect(result.cleanedText).toBe('Please build a modern website quickly.');
    expect(result.originalText).toContain('From: client@example.com');
    expect(result.originalText).toContain('> Budget was unclear.');
    expect(result.originalText).not.toContain('\r');
  });

  it('handles empty and whitespace-only input safely', () => {
    expect(normalizeRequest('')).toEqual({
      cleanedText: '',
      originalText: '',
      strippedHeaderCount: 0,
    });

    const whitespace = normalizeRequest('   \r\n\t  ');
    expect(whitespace.cleanedText).toBe('');
    expect(whitespace.originalText).toBe('   \n\t  ');
    expect(whitespace.strippedHeaderCount).toBe(0);
  });

  it('preserves <script> and HTML tags strictly as inert plain text', () => {
    const raw = 'Need a clean site <script>alert(1)</script> with a <b>hero</b>.';
    const result = normalizeRequest(raw);

    expect(result.strippedHeaderCount).toBe(0);
    expect(result.originalText).toBe(raw);
    expect(result.cleanedText).toBe(raw);
  });
});

describe('detectVagueWords', () => {
  it('detects all 10 core vague terms with exact verbatim offsets', () => {
    const text =
      'Make a modern, simple, clean, nice, user-friendly site quickly and fast, affordable, ASAP, soon.';
    const matches = detectVagueWords(text);
    const matchedTerms = matches.map((m) => m.term.toLowerCase());

    for (const expected of [
      'modern',
      'simple',
      'quickly',
      'asap',
      'clean',
      'fast',
      'affordable',
      'user-friendly',
      'soon',
      'nice',
    ]) {
      expect(matchedTerms).toContain(expected);
    }

    for (const match of matches) {
      expect(text.slice(match.start, match.end)).toBe(match.quote);
    }
  });

  it('respects word boundaries and ignores substring false positives', () => {
    const text = 'We serve breakfast, do a faster cleanup, and stay modernized.';
    expect(detectVagueWords(text)).toEqual([]);
  });
});

describe('analyzeRequest', () => {
  it('returns all 6 fixed checklist items as missing for blank or whitespace input', () => {
    for (const input of ['', '   ', '\r\n\t\n']) {
      const result = analyzeRequest(input);

      expect(result.engineMode).toBe('rules-only');
      expect(result.rejectedQuotes).toEqual([]);
      expect(result.items).toHaveLength(6);
      expect(result.items.map((item) => item.field)).toEqual([...FIXED_SIX_FIELDS]);
      expect(result.items.every((item) => item.status === 'missing')).toBe(true);
      expect(
        result.items.every(
          (item) => item.quote === null && item.start === null && item.end === null,
        ),
      ).toBe(true);
    }
  });

  it('returns all 6 checklist items as missing when input contains only forwarded headers', () => {
    const headersOnly = [
      'From: client@example.com',
      'To: team@example.com',
      'Subject: ASAP affordable modern site',
    ].join('\n');

    const result = analyzeRequest(headersOnly);

    expect(result.strippedHeaderCount).toBe(3);
    expect(result.items).toHaveLength(6);
    expect(result.items.every((item) => item.status === 'missing')).toBe(true);
  });

  it('keeps Proof Lock offsets exact and ignores vague words in stripped lines', () => {
    const raw = [
      'Subject: affordable modern site ASAP',
      '',
      'Build a clean site quickly.',
      '> Make it nice and simple soon.',
    ].join('\r\n');

    const result = analyzeRequest(raw);

    expect(result.strippedHeaderCount).toBe(2);
    expect(result.rejectedQuotes).toEqual([]);

    const quotedItems = result.items.filter((item) => item.status !== 'missing');
    expect(quotedItems.map((item) => item.quote)).toEqual(['clean', 'quickly']);

    for (const item of quotedItems) {
      expect(item.start).not.toBeNull();
      expect(item.end).not.toBeNull();
      expect(result.originalText.slice(item.start!, item.end!)).toBe(item.quote);
    }

    const budgetItem = result.items.find((item) => item.field === 'budget');
    expect(budgetItem?.status).toBe('missing');

    const deadlineItem = result.items.find((item) => item.field === 'deadline');
    expect(deadlineItem?.status).toBe('unclear');
    expect(deadlineItem?.quote).toBe('quickly');
  });

  it('treats <script>alert(1)</script> as plain text during full analysis', () => {
    const raw = 'Need a modern landing page <script>alert(1)</script> soon';
    const result = analyzeRequest(raw);

    expect(result.originalText).toBe(raw);
    expect(result.rejectedQuotes).toEqual([]);

    for (const item of result.items) {
      if (item.status !== 'missing') {
        expect(result.originalText.slice(item.start!, item.end!)).toBe(item.quote);
      }
    }
  });
});
