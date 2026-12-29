import { describe, expect, it } from 'vitest';
import { analyzeRequest } from '../src/engine/analyzeRequest';
import { isValueSupportedByQuote, verifyWithProofLock } from '../src/engine/proofLock';
import { NEGATION_GUARD_QUESTION } from '../src/engine/rules';
import type { BriefItem, ReviewResult } from '../src/types/brief';

function makeCandidate(overrides: Partial<BriefItem> = {}): BriefItem {
  return {
    id: 'candidate-1',
    field: 'pages',
    label: 'Pages',
    status: 'confirmed',
    value: '5 pages',
    quote: '5 pages',
    start: 0,
    end: 7,
    reason: 'Explicit claim proposed.',
    question: null,
    priority: 1,
    ...overrides,
  };
}

describe('verifyWithProofLock — Step B exact quote & span verification', () => {
  it('accepts a valid confirmed item whose verbatim span and value match', () => {
    const text = 'Build a website with 5 pages by 15 March.';
    const start = text.indexOf('5 pages');
    const end = start + '5 pages'.length;

    const result = verifyWithProofLock(text, [
      makeCandidate({
        field: 'pages',
        label: 'Pages',
        status: 'confirmed',
        value: '5 pages',
        quote: '5 pages',
        start,
        end,
      }),
    ]);

    expect(result.rejectedQuotes).toEqual([]);
    expect(result.items).toHaveLength(1);
    expect(result.items[0].status).toBe('confirmed');
    expect(result.items[0].quote).toBe('5 pages');
    expect(text.slice(result.items[0].start!, result.items[0].end!)).toBe('5 pages');
  });

  it('rejects a fake/hallucinated quote, logs it in rejectedQuotes, and downgrades to missing', () => {
    const text = 'Build a modern website quickly.';
    const result = verifyWithProofLock(text, [
      makeCandidate({
        id: 'hallucinated-budget',
        field: 'budget',
        label: 'Budget',
        status: 'confirmed',
        value: '₹50,000',
        quote: '₹50,000',
        start: 0,
        end: 7,
      }),
    ]);

    expect(result.rejectedQuotes).toEqual(['₹50,000']);
    expect(result.items[0]).toMatchObject({
      status: 'missing',
      value: 'To be confirmed',
      quote: null,
      start: null,
      end: null,
    });
    expect(result.items[0].question).toBeTruthy();
  });

  it('rejects an unclear item whose quote is missing or out of bounds', () => {
    const text = 'Build a website.';
    const result = verifyWithProofLock(text, [
      makeCandidate({
        id: 'bad-unclear',
        field: 'deadline',
        label: 'Deadline',
        status: 'unclear',
        value: 'ASAP',
        quote: 'ASAP',
        start: 0,
        end: 4,
      }),
      makeCandidate({
        id: 'null-span',
        field: 'features',
        label: 'Features',
        status: 'confirmed',
        value: 'contact form',
        quote: 'contact form',
        start: null,
        end: null,
      }),
      makeCandidate({
        id: 'float-span',
        field: 'pages',
        label: 'Pages',
        status: 'confirmed',
        value: 'Build',
        quote: 'Build',
        start: 0.5,
        end: 5.5,
      }),
    ]);

    expect(result.rejectedQuotes).toEqual(['ASAP', 'contact form', 'Build']);
    for (const item of result.items) {
      expect(item.status).toBe('missing');
      expect(item.value).toBe('To be confirmed');
      expect(item.quote).toBeNull();
      expect(item.start).toBeNull();
      expect(item.end).toBeNull();
      expect(item.question).toBeTruthy();
    }
  });

  it('logs value in rejectedQuotes when quote is null on a confirmed claim', () => {
    const text = 'Build a website.';
    const result = verifyWithProofLock(text, [
      makeCandidate({
        field: 'budget',
        label: 'Budget',
        status: 'confirmed',
        value: '$2,000',
        quote: null,
        start: null,
        end: null,
      }),
    ]);

    expect(result.rejectedQuotes).toEqual(['$2,000']);
    expect(result.items[0].status).toBe('missing');
    expect(result.items[0].value).toBe('To be confirmed');
  });

  it('passes existing missing items through unchanged', () => {
    const missingItem = makeCandidate({
      id: 'missing-budget',
      field: 'budget',
      label: 'Budget',
      status: 'missing',
      value: 'To be confirmed',
      quote: null,
      start: null,
      end: null,
      question: 'Do you have a target budget range for this project?',
    });

    const result = verifyWithProofLock('Build a website.', [missingItem]);
    expect(result.rejectedQuotes).toEqual([]);
    expect(result.items[0]).toEqual(missingItem);
  });
});

describe('verifyWithProofLock — Step B supported-value check', () => {
  it('rejects "5 pages" citing quote "website" and downgrades to missing', () => {
    const text = 'Build a website.';
    const start = text.indexOf('website');
    const end = start + 'website'.length;

    const result = verifyWithProofLock(text, [
      makeCandidate({
        field: 'pages',
        label: 'Pages',
        status: 'confirmed',
        value: '5 pages',
        quote: 'website',
        start,
        end,
      }),
    ]);

    expect(result.rejectedQuotes).toEqual(['website']);
    expect(result.items[0]).toMatchObject({
      status: 'missing',
      value: 'To be confirmed',
      quote: null,
      start: null,
      end: null,
    });
    expect(result.items[0].question).toBe('Which specific pages do you need included?');
  });

  it('rejects "5-page website" citing quote "website"', () => {
    expect(isValueSupportedByQuote('5-page website', 'website')).toBe(false);
    expect(isValueSupportedByQuote('5-page website', 'a website with 5 pages')).toBe(true);
  });

  it('enforces exact key-number and currency-symbol matching', () => {
    expect(isValueSupportedByQuote('5 pages', '15 pages')).toBe(false);
    expect(isValueSupportedByQuote('5 pages', '50 pages')).toBe(false);
    expect(isValueSupportedByQuote('15 March', 'March')).toBe(false);
    expect(isValueSupportedByQuote('15 March', '5 March')).toBe(false);
    expect(isValueSupportedByQuote('$500', '500')).toBe(false);
    expect(isValueSupportedByQuote('₹25,000', '₹25000')).toBe(true);
    expect(isValueSupportedByQuote('contact form and booking', 'contact form')).toBe(false);
    expect(isValueSupportedByQuote('no login', 'login')).toBe(false);
  });
});

describe('verifyWithProofLock — Step C clarity & negation check', () => {
  it('downgrades confirmed item with a vague word in quote to unclear', () => {
    const text = 'Build a modern website.';
    const start = text.indexOf('modern website');
    const end = start + 'modern website'.length;

    const result = verifyWithProofLock(text, [
      makeCandidate({
        field: 'deliverable',
        label: 'Deliverable',
        status: 'confirmed',
        value: 'modern website',
        quote: 'modern website',
        start,
        end,
      }),
    ]);

    expect(result.rejectedQuotes).toEqual([]);
    expect(result.items[0].status).toBe('unclear');
    expect(result.items[0].ruleId).toBe('vague-modern');
    expect(result.items[0].quote).toBe('modern website');
    expect(result.items[0].question).toBeTruthy();
  });

  it('downgrades confirmed item with a tentative phrase in quote to unclear', () => {
    const text = 'Maybe add a blog later.';
    const start = 0;
    const end = 'Maybe add a blog later'.length;

    const result = verifyWithProofLock(text, [
      makeCandidate({
        field: 'features',
        label: 'Features',
        status: 'confirmed',
        value: 'Maybe add a blog later',
        quote: 'Maybe add a blog later',
        start,
        end,
      }),
    ]);

    expect(result.rejectedQuotes).toEqual([]);
    expect(result.items[0].status).toBe('unclear');
    expect(result.items[0].ruleId).toBe('tentative_scope');
    expect(result.items[0].question).toBeTruthy();
  });

  it('downgrades confirmed item with a negation trigger in quote to unclear', () => {
    const text = "We don't need payments. No login required.";

    const paymentsQuote = "We don't need payments";
    const loginQuote = 'No login required';

    const result = verifyWithProofLock(text, [
      makeCandidate({
        id: 'neg-payments',
        field: 'features',
        label: 'Features',
        status: 'confirmed',
        value: paymentsQuote,
        quote: paymentsQuote,
        start: text.indexOf(paymentsQuote),
        end: text.indexOf(paymentsQuote) + paymentsQuote.length,
      }),
      makeCandidate({
        id: 'neg-login',
        field: 'features',
        label: 'Features',
        status: 'confirmed',
        value: loginQuote,
        quote: loginQuote,
        start: text.indexOf(loginQuote),
        end: text.indexOf(loginQuote) + loginQuote.length,
      }),
    ]);

    expect(result.rejectedQuotes).toEqual([]);
    for (const item of result.items) {
      expect(item.status).toBe('unclear');
      expect(item.ruleId).toBe('negation_guard');
      expect(item.question).toBe(NEGATION_GUARD_QUESTION);
    }
  });

  it('does not downgrade a concrete style URL containing a vague word', () => {
    const text = 'Reference: https://clean-modern.example.com/home';
    const url = 'https://clean-modern.example.com/home';
    const start = text.indexOf(url);

    const result = verifyWithProofLock(text, [
      makeCandidate({
        field: 'style',
        label: 'Style & Tone',
        status: 'confirmed',
        value: url,
        quote: url,
        start,
        end: start + url.length,
      }),
    ]);

    expect(result.rejectedQuotes).toEqual([]);
    expect(result.items[0].status).toBe('confirmed');
    expect(result.items[0].quote).toBe(url);
  });
});

describe('verifyWithProofLock — Step C clause-level negation & tentative checks', () => {
  it('downgrades negated and tentative claims based on the enclosing clause while preserving quote, start, and end', () => {
    const cases: Array<{ text: string; quote: string; field: BriefItem['field'] }> = [
      { text: "We don't want a website", quote: 'website', field: 'deliverable' },
      { text: 'I don\u2019t want a website', quote: 'website', field: 'deliverable' },
      { text: 'I don\u2018t want a website', quote: 'website', field: 'deliverable' },
      { text: 'Budget is not ₹25,000', quote: '₹25,000', field: 'budget' },
      { text: "We can't launch on 15 March", quote: '15 March', field: 'deadline' },
      { text: 'We can\u2019t launch on 15 March', quote: '15 March', field: 'deadline' },
      { text: 'No contact form needed', quote: 'contact form', field: 'features' },
      { text: 'Maybe 5 pages', quote: '5 pages', field: 'pages' },
    ];

    for (const { text, quote, field } of cases) {
      const start = text.indexOf(quote);
      const end = start + quote.length;

      // Direct Step C check
      const direct = verifyWithProofLock(text, [
        makeCandidate({ field, status: 'confirmed', value: quote, quote, start, end }),
      ]);
      expect(direct.rejectedQuotes).toEqual([]);
      expect(direct.items[0].status).toBe('unclear');
      expect(direct.items[0].quote).toBe(quote);
      expect(direct.items[0].start).toBe(start);
      expect(direct.items[0].end).toBe(end);
      expect(direct.items[0].question).toBeTruthy();

      // End-to-end analyzeRequest check
      const result = analyzeRequest(text);
      expect(result.rejectedQuotes).toEqual([]);
      const confirmed = result.items.filter((i) => i.status === 'confirmed');
      expect(confirmed).toEqual([]);
      const downgraded = result.items.find((i) => i.field === field && i.quote === quote);
      expect(downgraded?.status).toBe('unclear');
      expect(downgraded?.start).toBe(start);
      expect(downgraded?.end).toBe(end);
      expect(downgraded?.question).toBeTruthy();
    }
  });

  it('carries negation across a comma-separated list and creates no false Pages item', () => {
    const text = "We don't want a blog, contact form or booking";
    const result = analyzeRequest(text);

    expect(result.rejectedQuotes).toEqual([]);
    const featureItems = result.items.filter((i) => i.field === 'features');
    expect(featureItems.map((i) => i.quote)).toEqual(['blog', 'contact form', 'booking']);

    for (const item of featureItems) {
      expect(item.status).toBe('unclear');
      expect(item.question).toBeTruthy();
      expect(text.slice(item.start!, item.end!)).toBe(item.quote);
    }

    const pagesItem = result.items.find((i) => i.field === 'pages');
    expect(pagesItem?.status).toBe('missing');
    expect(pagesItem?.quote).toBeNull();

    expect(result.items.filter((i) => i.status === 'confirmed')).toEqual([]);
  });

  it('preserves verbatim curly apostrophes in originalText, quote, start, and end', () => {
    const text = 'We don\u2019t need payments and we\u2018d like Notion style.';
    const result = analyzeRequest(text);

    expect(result.originalText).toBe(text);
    expect(result.rejectedQuotes).toEqual([]);

    const negItem = result.items.find((i) => i.ruleId === 'negation_guard');
    expect(negItem).toBeDefined();
    expect(negItem?.status).toBe('unclear');
    expect(negItem?.quote).toBe('don\u2019t need payments');
    expect(text.slice(negItem!.start!, negItem!.end!)).toBe('don\u2019t need payments');

    expect(result.items.some((i) => i.ruleId === 'comparison_ref')).toBe(false);
    expect(result.items.some((i) => i.status === 'confirmed')).toBe(false);
  });

  it('stops negation at sentence boundaries (., !, ?, ;, newline), "but", and comma+space after positive items', () => {
    const pagesText = 'We have no logo. Need 5 pages';
    const pagesResult = analyzeRequest(pagesText);
    const pagesItem = pagesResult.items.find((i) => i.field === 'pages');
    expect(pagesItem?.status).toBe('confirmed');
    expect(pagesItem?.quote).toBe('5 pages');
    expect(pagesText.slice(pagesItem!.start!, pagesItem!.end!)).toBe('5 pages');

    const websiteText = 'Build a website. No login required.';
    const websiteResult = analyzeRequest(websiteText);
    const websiteItem = websiteResult.items.find((i) => i.field === 'deliverable');
    expect(websiteItem?.status).toBe('confirmed');
    expect(websiteItem?.quote).toBe('website');
    expect(websiteText.slice(websiteItem!.start!, websiteItem!.end!)).toBe('website');

    const budgetText = 'Budget is ₹25,000, no blog';
    const budgetResult = analyzeRequest(budgetText);
    const budgetItem = budgetResult.items.find((i) => i.field === 'budget');
    expect(budgetItem?.status).toBe('confirmed');
    expect(budgetItem?.quote).toBe('₹25,000');
    expect(budgetText.slice(budgetItem!.start!, budgetItem!.end!)).toBe('₹25,000');

    const butText = "We don't want a blog, but we need a contact form";
    const butResult = analyzeRequest(butText);
    const blogItem = butResult.items.find((i) => i.quote === 'blog');
    const formItem = butResult.items.find((i) => i.quote === 'contact form');
    expect(blogItem?.status).toBe('unclear');
    expect(formItem?.status).toBe('confirmed');
  });

  it('never splits formatted numbers like ₹25,000 on internal commas', () => {
    const text = 'Budget is not ₹25,000';
    const start = text.indexOf('₹25,000');
    const direct = verifyWithProofLock(text, [
      makeCandidate({
        field: 'budget',
        label: 'Budget',
        status: 'confirmed',
        value: '₹25,000',
        quote: '₹25,000',
        start,
        end: start + '₹25,000'.length,
      }),
    ]);

    expect(direct.items[0].status).toBe('unclear');
    expect(direct.items[0].quote).toBe('₹25,000');
    expect(direct.items[0].start).toBe(start);
    expect(direct.items[0].end).toBe(start + '₹25,000'.length);
  });

  it('downgrades romanized Hinglish negation and tentative clauses while preserving quote, start, and end', () => {
    const cases: Array<{
      text: string;
      quote: string;
      field: BriefItem['field'];
      ruleId: 'negation_guard' | 'tentative_scope';
    }> = [
      {
        text: 'Website nahi chahiye',
        quote: 'Website',
        field: 'deliverable',
        ruleId: 'negation_guard',
      },
      {
        text: 'Website nahin chahiye',
        quote: 'Website',
        field: 'deliverable',
        ruleId: 'negation_guard',
      },
      {
        text: 'Website nhi chahiye',
        quote: 'Website',
        field: 'deliverable',
        ruleId: 'negation_guard',
      },
      {
        text: 'Login ki zarurat nahi hai',
        quote: 'Login',
        field: 'features',
        ruleId: 'negation_guard',
      },
      {
        text: 'Payment mat rakhna',
        quote: 'Payment',
        field: 'features',
        ruleId: 'negation_guard',
      },
      {
        text: 'Website bina login',
        quote: 'Website',
        field: 'deliverable',
        ruleId: 'negation_guard',
      },
      {
        text: 'Shayad 5 pages',
        quote: '5 pages',
        field: 'pages',
        ruleId: 'tentative_scope',
      },
      {
        text: 'Payment baad mein',
        quote: 'Payment',
        mergedQuote: 'Payment baad mein',
        field: 'features',
        ruleId: 'tentative_scope',
      },
    ];

    for (const { text, quote, mergedQuote, field, ruleId } of cases as Array<{
      text: string;
      quote: string;
      mergedQuote?: string;
      field: BriefItem['field'];
      ruleId: 'negation_guard' | 'tentative_scope';
    }>) {
      const start = text.indexOf(quote);
      const end = start + quote.length;

      const direct = verifyWithProofLock(text, [
        makeCandidate({ field, status: 'confirmed', value: quote, quote, start, end }),
      ]);
      expect(direct.rejectedQuotes).toEqual([]);
      expect(direct.items[0].status).toBe('unclear');
      expect(direct.items[0].ruleId).toBe(ruleId);
      expect(direct.items[0].quote).toBe(quote);
      expect(direct.items[0].start).toBe(start);
      expect(direct.items[0].end).toBe(end);
      expect(direct.items[0].question).toBeTruthy();

      const result = analyzeRequest(text);
      expect(result.rejectedQuotes).toEqual([]);
      expect(result.items.filter((i) => i.status === 'confirmed')).toEqual([]);
      const expectedQuote = mergedQuote ?? quote;
      const expectedStart = text.indexOf(expectedQuote);
      const expectedEnd = expectedStart + expectedQuote.length;
      const downgraded = result.items.find(
        (i) => i.field === field && i.quote === expectedQuote,
      );
      expect(downgraded?.status).toBe('unclear');
      expect(downgraded?.ruleId).toBe(ruleId);
      expect(downgraded?.start).toBe(expectedStart);
      expect(downgraded?.end).toBe(expectedEnd);
      expect(downgraded?.question).toBeTruthy();
      expect(text.slice(downgraded!.start!, downgraded!.end!)).toBe(expectedQuote);
      if (mergedQuote) {
        expect(downgraded?.value).toBe(quote);
        expect(
          downgraded?.checks?.some((c) => c.id === 'not_tentative' && !c.passed && Boolean(c.note)),
        ).toBe(true);
      }
    }
  });

  it('keeps positive Hinglish clauses and whole-word non-matches confirmed', () => {
    const positiveCases: Array<{ text: string; quote: string; field: BriefItem['field'] }> = [
      { text: 'Website chahiye', quote: 'Website', field: 'deliverable' },
      { text: 'Koi problem nahi, website chahiye', quote: 'website', field: 'deliverable' },
      { text: 'Material format website', quote: 'website', field: 'deliverable' },
      { text: 'Binary search', quote: 'search', field: 'features' },
      { text: 'Nahid website', quote: 'website', field: 'deliverable' },
      { text: 'Shayadji website', quote: 'website', field: 'deliverable' },
      { text: 'Baadmeina 5 pages', quote: '5 pages', field: 'pages' },
    ];

    for (const { text, quote, field } of positiveCases) {
      const start = text.indexOf(quote);
      const end = start + quote.length;

      const direct = verifyWithProofLock(text, [
        makeCandidate({ field, status: 'confirmed', value: quote, quote, start, end }),
      ]);
      expect(direct.rejectedQuotes).toEqual([]);
      expect(direct.items[0].status).toBe('confirmed');
      expect(direct.items[0].quote).toBe(quote);
      expect(direct.items[0].start).toBe(start);
      expect(direct.items[0].end).toBe(end);

      const result = analyzeRequest(text);
      expect(result.rejectedQuotes).toEqual([]);
      const confirmed = result.items.find((i) => i.field === field && i.quote === quote);
      expect(confirmed?.status).toBe('confirmed');
      expect(confirmed?.start).toBe(start);
      expect(confirmed?.end).toBe(end);
      expect(text.slice(confirmed!.start!, confirmed!.end!)).toBe(quote);
    }
  });
});

describe('analyzeRequest — mandatory Proof Lock end-to-end invariants', () => {
  it('ensures every non-missing item cites an exact verbatim span across edge inputs', () => {
    const inputs = [
      '',
      '🔥🚀🎨✨',
      'Build a modern website quickly',
      '<script>alert(1)</script>',
      [
        'From: client@example.com',
        'Subject: 5-page website',
        '',
        'Maybe add a blog later.',
        "We don't need payments.",
        'No login required.',
        '> Old quote with ₹99,999 budget.',
      ].join('\r\n'),
    ];

    for (const input of inputs) {
      const result = analyzeRequest(input);
      expect(result.rejectedQuotes).toEqual([]);

      for (const item of result.items) {
        if (item.status === 'missing') {
          expect(item.quote).toBeNull();
          expect(item.start).toBeNull();
          expect(item.end).toBeNull();
          expect(item.value).toBe('To be confirmed');
        } else {
          expect(item.quote).not.toBeNull();
          expect(item.start).not.toBeNull();
          expect(item.end).not.toBeNull();
          expect(result.originalText.slice(item.start!, item.end!)).toBe(item.quote);
        }
      }
    }
  });
});

describe('verifyWithProofLock — EvidenceCheck audit trail & compatibility', () => {
  it('records all 5 passing checks for a clean confirmed claim', () => {
    const text = 'Build a website with 5 pages by 15 March.';
    const start = text.indexOf('5 pages');
    const end = start + '5 pages'.length;

    const result = verifyWithProofLock(text, [
      makeCandidate({
        field: 'pages',
        label: 'Pages',
        status: 'confirmed',
        value: '5 pages',
        quote: '5 pages',
        start,
        end,
      }),
    ]);

    expect(result.items[0].status).toBe('confirmed');
    expect(result.items[0].checks).toEqual([
      { id: 'exact_quote', passed: true },
      { id: 'value_supported', passed: true },
      { id: 'not_negated', passed: true },
      { id: 'not_tentative', passed: true },
      { id: 'not_vague', passed: true },
    ]);
  });

  it('stops at exact_quote failure with a reason and does not record skipped checks', () => {
    const text = 'Build a website.';
    const result = verifyWithProofLock(text, [
      makeCandidate({
        field: 'budget',
        label: 'Budget',
        status: 'confirmed',
        value: '₹50,000',
        quote: '₹50,000',
        start: 0,
        end: 7,
      }),
    ]);

    expect(result.items[0].status).toBe('missing');
    expect(result.items[0].checks).toHaveLength(1);
    expect(result.items[0].checks?.[0].id).toBe('exact_quote');
    expect(result.items[0].checks?.[0].passed).toBe(false);
    expect(result.items[0].checks?.[0].note).toBeTruthy();
  });

  it('records exact_quote pass and value_supported failure with reason when value is unsupported', () => {
    const text = 'Build a website.';
    const start = text.indexOf('website');
    const result = verifyWithProofLock(text, [
      makeCandidate({
        field: 'pages',
        label: 'Pages',
        status: 'confirmed',
        value: '5 pages',
        quote: 'website',
        start,
        end: start + 'website'.length,
      }),
    ]);

    expect(result.items[0].status).toBe('missing');
    expect(result.items[0].checks?.map((c) => [c.id, c.passed])).toEqual([
      ['exact_quote', true],
      ['value_supported', false],
    ]);
    expect(result.items[0].checks?.[1].note).toBeTruthy();
  });

  it('records only exact_quote for a pre-existing unclear candidate', () => {
    const text = 'Need it jaldi.';
    const start = text.indexOf('jaldi');
    const result = verifyWithProofLock(text, [
      makeCandidate({
        field: 'deadline',
        label: 'Deadline',
        status: 'unclear',
        value: 'jaldi',
        quote: 'jaldi',
        start,
        end: start + 'jaldi'.length,
        source: 'llm',
      }),
    ]);

    expect(result.items[0].status).toBe('unclear');
    expect(result.items[0].source).toBe('llm');
    expect(result.items[0].checks).toEqual([{ id: 'exact_quote', passed: true }]);
  });

  it('records failed not_negated check with reason for "nahi chahiye" and never confirms it', () => {
    const text = 'Booking nahi chahiye';
    const result = analyzeRequest(text);

    expect(result.items.filter((i) => i.status === 'confirmed')).toEqual([]);
    const booking = result.items.find((i) => i.field === 'features' && i.quote === 'Booking');
    expect(booking?.status).toBe('unclear');
    expect(text.slice(booking!.start!, booking!.end!)).toBe('Booking');
    expect(booking?.checks?.map((c) => [c.id, c.passed])).toEqual([
      ['exact_quote', true],
      ['value_supported', true],
      ['not_negated', false],
    ]);
    expect(booking?.checks?.[2].note).toBeTruthy();
  });

  it('records failed not_tentative check for tentative and unsettled budget/deadline claims', () => {
    const tentativeText = 'Payment baad mein';
    const tentativeStart = tentativeText.indexOf('Payment');
    const tentative = verifyWithProofLock(tentativeText, [
      makeCandidate({
        field: 'features',
        label: 'Features',
        status: 'confirmed',
        value: 'Payment',
        quote: 'Payment',
        start: tentativeStart,
        end: tentativeStart + 'Payment'.length,
      }),
    ]);
    expect(tentative.items[0].status).toBe('unclear');
    expect(tentative.items[0].checks?.map((c) => [c.id, c.passed])).toEqual([
      ['exact_quote', true],
      ['value_supported', true],
      ['not_negated', true],
      ['not_tentative', false],
    ]);
    expect(tentative.items[0].checks?.[3].note).toBeTruthy();

    const uncertainText = 'Budget is ₹30,000? Not sure yet.';
    const uncertainStart = uncertainText.indexOf('₹30,000');
    const uncertain = verifyWithProofLock(uncertainText, [
      makeCandidate({
        field: 'budget',
        label: 'Budget',
        status: 'confirmed',
        value: '₹30,000',
        quote: '₹30,000',
        start: uncertainStart,
        end: uncertainStart + '₹30,000'.length,
      }),
    ]);
    expect(uncertain.items[0].status).toBe('unclear');
    expect(uncertain.items[0].ruleId).toBe('uncertainty_guard');
    expect(uncertain.items[0].checks?.map((c) => [c.id, c.passed])).toEqual([
      ['exact_quote', true],
      ['value_supported', true],
      ['not_negated', true],
      ['not_tentative', false],
    ]);
    expect(uncertain.items[0].checks?.[3].note).toBeTruthy();
  });

  it('records failed not_vague check with reason for vague claims and notes URL skip', () => {
    const vagueText = 'Build a modern website.';
    const vagueStart = vagueText.indexOf('modern website');
    const vague = verifyWithProofLock(vagueText, [
      makeCandidate({
        field: 'deliverable',
        label: 'Deliverable',
        status: 'confirmed',
        value: 'modern website',
        quote: 'modern website',
        start: vagueStart,
        end: vagueStart + 'modern website'.length,
      }),
    ]);
    expect(vague.items[0].status).toBe('unclear');
    expect(vague.items[0].checks?.map((c) => [c.id, c.passed])).toEqual([
      ['exact_quote', true],
      ['value_supported', true],
      ['not_negated', true],
      ['not_tentative', true],
      ['not_vague', false],
    ]);
    expect(vague.items[0].checks?.[4].note).toBeTruthy();

    const urlText = 'Reference: https://clean-modern.example.com';
    const url = 'https://clean-modern.example.com';
    const urlStart = urlText.indexOf(url);
    const urlResult = verifyWithProofLock(urlText, [
      makeCandidate({
        field: 'style',
        label: 'Style & Tone',
        status: 'confirmed',
        value: url,
        quote: url,
        start: urlStart,
        end: urlStart + url.length,
      }),
    ]);
    expect(urlResult.items[0].status).toBe('confirmed');
    expect(urlResult.items[0].checks?.find((c) => c.id === 'not_vague')).toEqual({
      id: 'not_vague',
      passed: true,
      note: 'Skipped vague-word check for concrete URL.',
    });
  });

  it('keeps old saved reviews without checks, source, or durationMs valid and sets them on new analyses', () => {
    const oldSavedReview: ReviewResult = {
      originalText: 'Build a website.',
      strippedHeaderCount: 0,
      items: [
        {
          id: 'old-missing',
          field: 'budget',
          label: 'Budget',
          status: 'missing',
          value: 'To be confirmed',
          quote: null,
          start: null,
          end: null,
          reason: 'No budget found.',
          question: 'Do you have a target budget range for this project?',
          priority: 6,
        },
      ],
      rejectedQuotes: [],
      engineMode: 'rules-only',
      analyzedAt: '2026-12-01T00:00:00.000Z',
    };

    const checkedOld = verifyWithProofLock(oldSavedReview.originalText, oldSavedReview.items);
    expect(checkedOld.items[0].checks).toBeUndefined();
    expect(checkedOld.items[0].source).toBeUndefined();
    expect(oldSavedReview.durationMs).toBeUndefined();

    const fresh = analyzeRequest('Need a website with 5 pages.');
    expect(typeof fresh.durationMs).toBe('number');
    expect(fresh.durationMs!).toBeGreaterThanOrEqual(0);
    for (const item of fresh.items) {
      expect(item.source).toBe('rule');
    }

    const empty = analyzeRequest('');
    expect(typeof empty.durationMs).toBe('number');
    expect(empty.durationMs!).toBeGreaterThanOrEqual(0);
  });
});
