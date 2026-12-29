import { describe, expect, it } from 'vitest';
import { MAX_INPUT_CHARS, analyzeRequest } from '../src/engine/analyzeRequest';
import { extractDeliverables, extractFacts } from '../src/engine/extractors';

const status = (text: string, field: string) =>
  analyzeRequest(text).items.filter((i) => i.field === field).map((i) => i.status).join();

function assertProofLock(result: ReturnType<typeof analyzeRequest>) {
  expect(result.rejectedQuotes).toEqual([]);
  for (const item of result.items) {
    if (item.status === 'missing') {
      expect(item.quote).toBeNull();
      expect(item.start).toBeNull();
      expect(item.end).toBeNull();
    } else {
      expect(item.quote).not.toBeNull();
      expect(item.start).not.toBeNull();
      expect(item.end).not.toBeNull();
      expect(result.originalText.slice(item.start!, item.end!)).toBe(item.quote);
    }
  }
}

describe('unsettled budget and deadline', () => {
  it.each([
    ['Budget is ₹30,000? Not sure yet.', 'budget', 'unclear'],
    ['Our last site cost ₹50,000. New budget undecided.', 'budget', 'unclear'],
    ['Can we launch on 15 March 2027?', 'deadline', 'unclear'],
    ['Budget is ₹30,000. Not sure about colours.', 'budget', 'confirmed'],
    ['Budget is ₹30,000. Can you do it?', 'budget', 'confirmed'],
    ['Budget 25k.', 'budget', 'confirmed'],
    ['Budget around 1.5 lakh', 'budget', 'confirmed'],
    ['Website chahiye, budget 20 hazar', 'budget', 'confirmed'],
    ['Deadline 3 weeks.', 'deadline', 'confirmed'],
    ['We have 25k users.', 'budget', 'missing'],
  ])('%s -> %s %s', (text, field, expected) => {
    expect(status(text, field)).toBe(expected);
  });
});

describe('negation table', () => {
  it.each([
    ['Blog nahi chahiye', 'features', 'unclear'],
    ['Login ki zarurat nahi', 'features', 'unclear'],
    ['No need for booking', 'features', 'unclear'],
    ['We do not want any payments', 'features', 'unclear'],
    ['Skip the blog', 'features', 'unclear'],
    ["Don't launch on 15 March 2027", 'deadline', 'unclear'],
    ['Budget is not ₹30,000', 'budget', 'unclear'],
    ['Cancel the booking feature', 'features', 'unclear'],
    ['Payments are cancelled', 'features', 'unclear'],
    ['Client cancels booking', 'features', 'unclear'],
    ['Blog is canceled', 'features', 'unclear'],
    ['Cancelling login now', 'features', 'unclear'],
  ])('%s -> %s %s (never confirmed)', (text, field, expected) => {
    const result = analyzeRequest(text);
    assertProofLock(result);
    const matching = result.items.filter((i) => i.field === field);
    expect(matching.length).toBeGreaterThan(0);
    expect(matching.some((i) => i.status === 'confirmed')).toBe(false);
    expect(matching.every((i) => i.status === expected)).toBe(true);
  });

  it('keeps positive Hinglish and whole-word non-matches confirmed', () => {
    const positive = analyzeRequest('Booking chahiye');
    assertProofLock(positive);
    expect(
      positive.items.find((i) => i.field === 'features' && i.quote === 'Booking')?.status,
    ).toBe('confirmed');

    const nonMatch = analyzeRequest('Booking cancellation flow');
    assertProofLock(nonMatch);
    expect(
      nonMatch.items.find((i) => i.field === 'features' && i.quote === 'Booking')?.status,
    ).toBe('confirmed');
  });

  it('keeps payments confirmed and login unconfirmed in "no login but we need payments"', () => {
    const result = analyzeRequest('no login but we need payments');
    assertProofLock(result);

    const confirmedFeatures = result.items
      .filter((i) => i.field === 'features' && i.status === 'confirmed')
      .map((i) => i.quote?.toLowerCase());
    expect(confirmedFeatures).toEqual(['payments']);

    const loginItems = result.items.filter(
      (i) => i.field === 'features' && i.quote?.toLowerCase().includes('login'),
    );
    expect(loginItems.length).toBeGreaterThan(0);
    expect(loginItems.every((i) => i.status === 'unclear')).toBe(true);
  });
});

describe('portfolio deliverable inside page list', () => {
  it('ignores Portfolio when it falls inside a page-list span', () => {
    const text = 'Need a website with Home, About, Portfolio, and Contact pages.';
    const result = analyzeRequest(text);
    assertProofLock(result);

    expect(result.items.filter((i) => i.field === 'deliverable').map((i) => i.quote)).toEqual([
      'website',
    ]);
    expect(result.items.filter((i) => i.field === 'pages').map((i) => i.quote)).toEqual([
      'Home, About, Portfolio, and Contact',
    ]);
    expect(extractDeliverables(text).map((i) => i.quote)).toEqual(['website']);
  });

  it('ignores Portfolio when it falls after an Oxford comma in a page list', () => {
    const text = 'Need a website with Home, About, and Portfolio pages.';
    const result = analyzeRequest(text);
    assertProofLock(result);

    expect(result.items.filter((i) => i.field === 'deliverable').map((i) => i.quote)).toEqual([
      'website',
    ]);
    expect(result.items.filter((i) => i.field === 'pages').map((i) => i.quote)).toEqual([
      'Home, About, and Portfolio',
    ]);
  });

  it('emits no deliverable when Portfolio only appears inside a page list', () => {
    const text = 'Pages: Home, About, Portfolio, Contact.';
    const facts = extractFacts(text);
    expect(facts.filter((i) => i.field === 'deliverable')).toEqual([]);
    expect(facts.filter((i) => i.field === 'pages').map((i) => i.quote)).toEqual([
      'Home, About, Portfolio, Contact',
    ]);
  });

  it('still extracts a real portfolio deliverable outside the page list even if listed earlier', () => {
    const text = 'Home, About, Portfolio, and Contact for my new portfolio.';
    const deliverables = extractDeliverables(text);
    expect(deliverables.map((i) => i.quote)).toEqual(['portfolio']);
    expect(deliverables[0].start).toBe(text.lastIndexOf('portfolio'));
    expect(text.slice(deliverables[0].start, deliverables[0].end)).toBe('portfolio');
  });
});

describe('input cap and timing', () => {
  it('exports MAX_INPUT_CHARS = 20000 and ignores text beyond that cap', () => {
    expect(MAX_INPUT_CHARS).toBe(20000);

    const padding = 'Hello world. '.repeat(Math.ceil(MAX_INPUT_CHARS / 'Hello world. '.length));
    const overLimit = `${padding.slice(0, MAX_INPUT_CHARS)} Budget is ₹50,000.`;
    const result = analyzeRequest(overLimit);

    assertProofLock(result);
    expect(result.originalText.length).toBeLessThanOrEqual(MAX_INPUT_CHARS);
    expect(result.items.find((i) => i.field === 'budget')?.status).toBe('missing');

    const suffix = ' Budget is ₹50,000.';
    const withinLimit = `${padding.slice(0, MAX_INPUT_CHARS - suffix.length)}${suffix}`;
    const withinResult = analyzeRequest(withinLimit);
    assertProofLock(withinResult);
    expect(withinResult.items.find((i) => i.field === 'budget')?.status).toBe('confirmed');
  });

  it('analyzes a 20,000-character input in under 100 ms', () => {
    const block =
      'Need a website with Home, About, Portfolio, and Contact pages. Include a contact form and payments. No login required. Budget is ₹30,000. Deadline 3 weeks. ';
    const input = block.repeat(Math.ceil(MAX_INPUT_CHARS / block.length)).slice(0, MAX_INPUT_CHARS);
    expect(input.length).toBe(MAX_INPUT_CHARS);

    const start = performance.now();
    const result = analyzeRequest(input);
    const elapsedMs = performance.now() - start;

    assertProofLock(result);
    expect(result.originalText.length).toBe(MAX_INPUT_CHARS);
    expect(elapsedMs).toBeLessThan(100);
  });
});
