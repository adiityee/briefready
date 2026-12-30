import { describe, expect, it } from 'vitest';
import { analyzeRequest } from '../src/engine/analyzeRequest';
import { FIELD_PRIORITIES, FIXED_CHECKLIST_FIELDS } from '../src/engine/checklist';
import { extractFacts } from '../src/engine/extractors';
import { NEGATION_GUARD_QUESTION, detectEdgeCaseRules } from '../src/engine/rules';

function assertProofLock(originalText: string, result: ReturnType<typeof analyzeRequest>) {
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
      expect(originalText.slice(item.start!, item.end!)).toBe(item.quote);
    }
  }
}

describe('detectEdgeCaseRules — all 7 verified patterns', () => {
  it('1. merges multiple tentative_scope matches in the same clause into one clause quote', () => {
    const singleClause = 'maybe add a blog later';
    const singleClauseMatches = detectEdgeCaseRules(singleClause).filter(
      (m) => m.ruleId === 'tentative_scope',
    );
    expect(singleClauseMatches).toHaveLength(1);
    expect(singleClauseMatches[0].quote).toBe('maybe add a blog later');
    expect(
      singleClause.slice(singleClauseMatches[0].start, singleClauseMatches[0].end),
    ).toBe('maybe add a blog later');

    const multiClause =
      'Maybe add a gallery later, might add chat eventually, if possible in Phase 2.';
    const multiClauseMatches = detectEdgeCaseRules(multiClause).filter(
      (m) => m.ruleId === 'tentative_scope',
    );

    expect(multiClauseMatches.map((m) => m.quote)).toEqual([
      'Maybe add a gallery later',
      'might add chat eventually',
      'if possible in Phase 2',
    ]);
    for (const m of multiClauseMatches) {
      expect(multiClause.slice(m.start, m.end)).toBe(m.quote);
    }

    const soloMatchText = 'Maybe add a gallery.';
    const soloMatches = detectEdgeCaseRules(soloMatchText).filter(
      (m) => m.ruleId === 'tentative_scope',
    );
    expect(soloMatches.map((m) => m.quote)).toEqual(['Maybe']);
  });

  it('2. matches negated_style phrases', () => {
    const text = 'Keep it not too fancy, nothing complex, no flashy banners, not expensive.';
    const matches = detectEdgeCaseRules(text).filter((m) => m.ruleId === 'negated_style');

    expect(matches.map((m) => m.quote)).toEqual([
      'not too fancy',
      'nothing complex',
      'no flashy',
      'not expensive',
    ]);
    for (const m of matches) {
      expect(text.slice(m.start, m.end)).toBe(m.quote);
      expect(m.field).toBe('style');
    }
  });

  it('3. matches comparison_ref case-sensitively and excludes "would like" / "\'d like"', () => {
    const text = [
      'Like Apple in layout.',
      'Something similar to Linear.',
      'something like Airbnb',
      'I would like Notion',
      'I would like Stripe integration.',
      "We'd like Notion style.",
      'Make it like modern websites.',
      'like Figma',
    ].join('\n');

    const matches = detectEdgeCaseRules(text).filter((m) => m.ruleId === 'comparison_ref');

    expect(matches.map((m) => m.quote)).toEqual([
      'Like Apple',
      'similar to Linear',
      'like Airbnb',
      'like Figma',
    ]);
    for (const m of matches) {
      expect(text.slice(m.start, m.end)).toBe(m.quote);
      expect(m.field).toBe('style');
    }
  });

  it('4. matches open_ended_list phrases', () => {
    const text = 'Include hero, testimonials, etc. and so on, and more, the usual, all the basics.';
    const matches = detectEdgeCaseRules(text).filter((m) => m.ruleId === 'open_ended_list');

    expect(matches.map((m) => m.quote)).toEqual([
      'etc',
      'and so on',
      'and more',
      'the usual',
      'all the basics',
    ]);
    for (const m of matches) {
      expect(text.slice(m.start, m.end)).toBe(m.quote);
    }
  });

  it('5. matches relative_deadline phrases', () => {
    const text =
      'Launch by Diwali, before Christmas, before New Year, by next month, by month-end, before the event.';
    const matches = detectEdgeCaseRules(text).filter((m) => m.ruleId === 'relative_deadline');

    expect(matches.map((m) => m.quote)).toEqual([
      'by Diwali',
      'before Christmas',
      'before New Year',
      'by next month',
      'by month-end',
      'before the event',
    ]);
    for (const m of matches) {
      expect(text.slice(m.start, m.end)).toBe(m.quote);
      expect(m.field).toBe('deadline');
    }
  });

  it('6. matches minimized_complexity phrases', () => {
    const text =
      'Just add payments. Only a quick log-in. Need a simple booking form. Quick dashboard setup. Simple live chat.';
    const matches = detectEdgeCaseRules(text).filter(
      (m) => m.ruleId === 'minimized_complexity',
    );

    expect(matches.map((m) => m.quote)).toEqual([
      'Just add payments',
      'Only a quick log-in',
      'simple booking',
      'Quick dashboard',
      'Simple live chat',
    ]);
    for (const m of matches) {
      expect(text.slice(m.start, m.end)).toBe(m.quote);
      expect(m.field).toBe('features');
    }
  });

  it('7. matches negation_guard and returns exclusion confirmation prompt', () => {
    const text = "No login required. We don't need payments. Site without online booking, no blog, not using chat.";
    const matches = detectEdgeCaseRules(text).filter((m) => m.ruleId === 'negation_guard');

    expect(matches.map((m) => m.quote)).toEqual([
      'No login',
      "don't need payments",
      'without online booking',
      'no blog',
      'not using chat',
    ]);
    expect(matches.map((m) => m.feature)).toEqual([
      'login',
      'payments',
      'booking',
      'blog',
      'chat',
    ]);
    for (const m of matches) {
      expect(text.slice(m.start, m.end)).toBe(m.quote);
      expect(m.question).toBe(NEGATION_GUARD_QUESTION);
    }
  });

  it('is stateless across repeated calls (no sticky /g regex reuse)', () => {
    const text = 'By Diwali, like Apple, no login, etc.';
    const first = detectEdgeCaseRules(text);
    const second = detectEdgeCaseRules(text);

    expect(second).toEqual(first);
    expect(first.length).toBeGreaterThanOrEqual(4);
  });

  it('gives negation_guard precedence over overlapping minimized_complexity', () => {
    const text = 'Just a simple website without payments.';
    const matches = detectEdgeCaseRules(text);

    expect(matches.some((m) => m.ruleId === 'negation_guard')).toBe(true);
    expect(matches.some((m) => m.ruleId === 'minimized_complexity')).toBe(false);
  });
});

describe('negation_guard never confirms excluded features', () => {
  it('marks "no login required" and "We don\'t need payments" as unclear exclusions only', () => {
    const text = "Build a website with a contact form. No login required. We don't need payments.";
    const result = analyzeRequest(text);

    assertProofLock(text, result);

    const confirmedFeatures = result.items.filter(
      (i) => i.field === 'features' && i.status === 'confirmed',
    );
    expect(confirmedFeatures.map((i) => i.quote)).toEqual(['contact form']);

    const negatedItems = result.items.filter((i) => i.ruleId === 'negation_guard');
    expect(negatedItems).toHaveLength(2);
    for (const item of negatedItems) {
      expect(item.status).toBe('unclear');
      expect(item.question).toBe('Sounds excluded. Can you confirm we leave it out?');
    }
  });

  it('blocks confirming a feature anywhere in the message once negated', () => {
    const text = 'Add a web app with login and search. Actually no login required.';
    const result = analyzeRequest(text);

    assertProofLock(text, result);

    const confirmedFeatures = result.items
      .filter((i) => i.field === 'features' && i.status === 'confirmed')
      .map((i) => i.quote.toLowerCase());
    expect(confirmedFeatures).toContain('search');
    expect(confirmedFeatures).not.toContain('login');
  });
});

describe('extractFacts — all 8 deterministic extractors', () => {
  it('extracts deliverable, pages, features, content_owner, deadline, budget, definition_of_done, and style', () => {
    const text = [
      'Build a portfolio website with 5 pages (Home, About, Contact).',
      'Include a contact form and search.',
      'I will provide the copy, logo, and images.',
      'Deadline is 15 March or 2026-01-20 within 3 weeks.',
      'Budget: ₹25,000 (also comparing $500 and 20k INR).',
      'Definition of done: responsive on mobile and desktop, 2 rounds of revisions, handoff.',
      'Brand guidelines at https://example.com/brand with #1E3A8A.',
    ].join('\n');

    const facts = extractFacts(text);
    const byField = (field: string) => facts.filter((f) => f.field === field);

    expect(byField('deliverable').map((f) => f.quote)).toEqual(['portfolio', 'website']);
    expect(byField('pages').map((f) => f.quote)).toEqual(['5 pages', 'Home, About, Contact']);
    expect(byField('features').map((f) => f.quote)).toEqual(['contact form', 'search']);
    expect(byField('content_owner')).toHaveLength(1);
    expect(byField('deadline').map((f) => f.quote)).toEqual([
      '15 March',
      '2026-01-20',
      'within 3 weeks',
    ]);
    expect(byField('budget').map((f) => f.quote)).toEqual([
      '₹25,000',
      '$500',
      '20k INR',
    ]);
    expect(byField('definition_of_done').length).toBeGreaterThanOrEqual(3);
    expect(byField('style').map((f) => f.quote)).toEqual([
      'Brand guidelines',
      'https://example.com/brand',
      '#1E3A8A',
    ]);

    for (const fact of facts) {
      expect(text.slice(fact.start, fact.end)).toBe(fact.quote);
    }
  });

  it('rejects feature lists like "blog, contact form" as pages while detecting clear page lists', () => {
    const featureListText = "We don't want a blog, contact form or booking.";
    expect(
      extractFacts(featureListText).filter((f) => f.field === 'pages'),
    ).toEqual([]);

    expect(
      extractFacts('Need a blog, contact form, and booking.').filter(
        (f) => f.field === 'pages',
      ),
    ).toEqual([]);

    expect(
      extractFacts('Include blog, contact, and booking.').filter(
        (f) => f.field === 'pages',
      ),
    ).toEqual([]);

    const clearPages = extractFacts('Pages: Home, About, Contact.').filter(
      (f) => f.field === 'pages',
    );
    expect(clearPages.map((f) => f.quote)).toEqual(['Home, About, Contact']);

    const explicitContactPage = extractFacts(
      'Build Home, About, Services, Contact page.',
    ).filter((f) => f.field === 'pages');
    expect(explicitContactPage.map((f) => f.quote)).toEqual([
      'Home, About, Services, Contact page',
    ]);

    const blogWithContactPage = extractFacts('Include blog, contact page.').filter(
      (f) => f.field === 'pages',
    );
    expect(blogWithContactPage.map((f) => f.quote)).toEqual(['blog, contact page']);
  });
});

describe('analyzeRequest — integration and fixed 6-item checklist', () => {
  it('handles "Build a modern website quickly" with deliverable confirmed, style & deadline unclear, and 5 checklist items missing', () => {
    const text = 'Build a modern website quickly';
    const result = analyzeRequest(text);

    assertProofLock(text, result);

    const deliverable = result.items.filter((i) => i.field === 'deliverable');
    expect(deliverable).toHaveLength(1);
    expect(deliverable[0].status).toBe('confirmed');
    expect(deliverable[0].quote).toBe('website');

    const style = result.items.filter((i) => i.field === 'style');
    expect(style).toHaveLength(1);
    expect(style[0].status).toBe('unclear');
    expect(style[0].quote).toBe('modern');
    expect(style[0].priority).toBe(5);

    const deadline = result.items.filter((i) => i.field === 'deadline');
    expect(deadline).toHaveLength(1);
    expect(deadline[0].status).toBe('unclear');
    expect(deadline[0].quote).toBe('quickly');
    expect(deadline[0].priority).toBe(3);

    const missingItems = result.items.filter((i) => i.status === 'missing');
    expect(missingItems).toHaveLength(5);
    expect(missingItems.map((i) => i.field)).toEqual([
      'pages',
      'features',
      'content_owner',
      'budget',
      'definition_of_done',
    ]);

    for (const item of missingItems) {
      expect(item.value).toBe('To be confirmed');
      expect(item.quote).toBeNull();
      expect(item.priority).toBe(FIELD_PRIORITIES[item.field]);
    }
  });

  it('enforces exact priority ordering across all 6 fixed checklist fields plus style', () => {
    const result = analyzeRequest('');
    expect(result.items.map((i) => i.field)).toEqual([...FIXED_CHECKLIST_FIELDS]);

    const priorityByField = Object.fromEntries(
      result.items.map((i) => [i.field, i.priority]),
    );
    expect(priorityByField).toEqual({
      pages: 1,
      features: 1,
      content_owner: 2,
      deadline: 3,
      definition_of_done: 4,
      budget: 6,
    });
    expect(FIELD_PRIORITIES.style).toBe(5);
  });

  it('does not duplicate vague "simple" when covered by minimized_complexity', () => {
    const text = 'Build a web app with simple login.';
    const result = analyzeRequest(text);

    assertProofLock(text, result);

    expect(result.items.some((i) => i.ruleId === 'minimized_complexity')).toBe(true);
    expect(result.items.some((i) => i.ruleId === 'vague-simple')).toBe(false);
    expect(
      result.items.some((i) => i.field === 'features' && i.status === 'confirmed'),
    ).toBe(false);
  });

  it('ignores edge-case rules and facts inside stripped email headers and quoted lines', () => {
    const raw = [
      'Subject: Build a website by Diwali for ₹25,000',
      '',
      'Need a landing page.',
      '> We want something like Apple with a contact form.',
    ].join('\r\n');

    const result = analyzeRequest(raw);
    assertProofLock(result.originalText, result);

    expect(result.strippedHeaderCount).toBe(2);

    const confirmed = result.items.filter((i) => i.status === 'confirmed');
    expect(confirmed.map((i) => i.quote)).toEqual(['landing page']);

    expect(result.items.find((i) => i.field === 'deadline')?.status).toBe('missing');
    expect(result.items.find((i) => i.field === 'budget')?.status).toBe('missing');
    expect(result.items.find((i) => i.field === 'features')?.status).toBe('missing');
    expect(result.items.some((i) => i.ruleId === 'comparison_ref')).toBe(false);
  });

  it('merges "maybe add a blog later" into one unclear item and never confirms blog', () => {
    const text = 'Build a website, maybe add a blog later.';
    const result = analyzeRequest(text);

    assertProofLock(text, result);

    const tentativeItems = result.items.filter((i) => i.ruleId === 'tentative_scope');
    expect(tentativeItems).toHaveLength(1);
    expect(tentativeItems[0].status).toBe('unclear');
    expect(tentativeItems[0].quote).toBe('maybe add a blog later');

    expect(
      result.items.some((i) => i.field === 'features' && i.status === 'confirmed'),
    ).toBe(false);
  });

  it('handles empty string, emoji-only string, and <script>alert(1)</script> safely', () => {
    const emptyResult = analyzeRequest('');
    assertProofLock('', emptyResult);
    expect(emptyResult.items).toHaveLength(6);
    expect(emptyResult.items.every((i) => i.status === 'missing')).toBe(true);

    const emojiText = '🚀✨🎉🔥💯';
    const emojiResult = analyzeRequest(emojiText);
    assertProofLock(emojiText, emojiResult);
    expect(emojiResult.items).toHaveLength(6);
    expect(emojiResult.items.every((i) => i.status === 'missing')).toBe(true);

    const scriptText = '<script>alert(1)</script>';
    const scriptResult = analyzeRequest(scriptText);
    assertProofLock(scriptText, scriptResult);
    expect(scriptResult.originalText).toBe(scriptText);
    expect(scriptResult.items).toHaveLength(6);
    expect(scriptResult.items.every((i) => i.status === 'missing')).toBe(true);
  });
});

describe('Hinglish patterns', () => {
  it('detects jaldi as an unclear deadline without matching substrings', () => {
    const text = 'Website jaldi chahiye';
    const result = analyzeRequest(text);
    assertProofLock(text, result);

    const deadline = result.items.find((i) => i.field === 'deadline');
    expect(deadline?.status).toBe('unclear');
    expect(deadline?.ruleId).toBe('vague-jaldi');
    expect(deadline?.quote).toBe('jaldi');

    const nonMatch = analyzeRequest('Website jaldibazi mein mat banao');
    assertProofLock(nonMatch.originalText, nonMatch);
    expect(nonMatch.items.some((i) => i.ruleId === 'vague-jaldi')).toBe(false);
  });

  it('detects mahine ke end tak as an unclear relative deadline', () => {
    const text = 'Launch mahine ke end tak chahiye.';
    const result = analyzeRequest(text);
    assertProofLock(text, result);

    const deadline = result.items.find((i) => i.field === 'deadline');
    expect(deadline?.status).toBe('unclear');
    expect(deadline?.ruleId).toBe('relative_deadline');
    expect(deadline?.quote).toBe('mahine ke end tak');
  });

  it('detects baad mein as tentative scope and merges same-clause tentative features', () => {
    const standalone = 'Blog baad mein add karenge';
    const standaloneResult = analyzeRequest(standalone);
    assertProofLock(standalone, standaloneResult);
    expect(standaloneResult.items.filter((i) => i.status === 'confirmed')).toEqual([]);
    const standaloneFeatures = standaloneResult.items.filter((i) => i.field === 'features');
    expect(standaloneFeatures).toHaveLength(1);
    expect(standaloneFeatures[0]).toMatchObject({
      status: 'unclear',
      ruleId: 'tentative_scope',
      value: 'Blog',
      quote: 'Blog baad mein add karenge',
    });
    expect(
      standaloneFeatures[0].checks?.some(
        (c) => c.id === 'not_tentative' && !c.passed && Boolean(c.note),
      ),
    ).toBe(true);

    const maybeBlog = 'Maybe add a blog later';
    const maybeBlogResult = analyzeRequest(maybeBlog);
    assertProofLock(maybeBlog, maybeBlogResult);
    expect(maybeBlogResult.items.filter((i) => i.status === 'confirmed')).toEqual([]);
    const maybeFeatures = maybeBlogResult.items.filter((i) => i.field === 'features');
    expect(maybeFeatures).toHaveLength(1);
    expect(maybeFeatures[0]).toMatchObject({
      status: 'unclear',
      ruleId: 'tentative_scope',
      value: 'blog',
      quote: 'Maybe add a blog later',
    });
    expect(
      maybeFeatures[0].checks?.some(
        (c) => c.id === 'not_tentative' && !c.passed && Boolean(c.note),
      ),
    ).toBe(true);

    const separateClauses = 'Add booking. Maybe blog later.';
    const separateResult = analyzeRequest(separateClauses);
    assertProofLock(separateClauses, separateResult);
    const separateFeatures = separateResult.items.filter((i) => i.field === 'features');
    expect(separateFeatures).toHaveLength(2);
    expect(separateFeatures[0]).toMatchObject({
      status: 'confirmed',
      value: 'booking',
      quote: 'booking',
    });
    expect(separateFeatures[1]).toMatchObject({
      status: 'unclear',
      ruleId: 'tentative_scope',
      value: 'blog',
      quote: 'Maybe blog later',
    });
    expect(
      separateFeatures[1].checks?.some(
        (c) => c.id === 'not_tentative' && !c.passed && Boolean(c.note),
      ),
    ).toBe(true);

    const butSplit = 'Add booking but blog baad mein add karenge.';
    const butResult = analyzeRequest(butSplit);
    assertProofLock(butSplit, butResult);
    const butFeatures = butResult.items.filter((i) => i.field === 'features');
    expect(butFeatures).toHaveLength(2);
    expect(butFeatures[0]).toMatchObject({
      status: 'confirmed',
      value: 'booking',
      quote: 'booking',
    });
    expect(butFeatures[1]).toMatchObject({
      status: 'unclear',
      ruleId: 'tentative_scope',
      value: 'blog',
      quote: 'blog baad mein add karenge',
    });

    const merged = 'Maybe blog baad mein add karenge.';
    const mergedResult = analyzeRequest(merged);
    assertProofLock(merged, mergedResult);
    const mergedTentative = mergedResult.items.filter((i) => i.ruleId === 'tentative_scope');
    expect(mergedTentative).toHaveLength(1);
    expect(mergedTentative[0]).toMatchObject({
      status: 'unclear',
      value: 'blog',
      quote: 'Maybe blog baad mein add karenge',
    });
    expect(
      mergedTentative[0].checks?.some(
        (c) => c.id === 'not_tentative' && !c.passed && Boolean(c.note),
      ),
    ).toBe(true);
    expect(mergedResult.items.filter((i) => i.status === 'confirmed')).toEqual([]);
  });

  it('detects hum denge / hum de denge as content owner when paired with content assets, and guards negation', () => {
    const withDe = 'Content aur photos hum de denge.';
    const withDeResult = analyzeRequest(withDe);
    assertProofLock(withDe, withDeResult);
    const ownerDe = withDeResult.items.find((i) => i.field === 'content_owner');
    expect(ownerDe?.status).toBe('confirmed');
    expect(ownerDe?.quote).toBe('Content aur photos hum de denge');

    const direct = 'Logo aur text hum denge.';
    const directResult = analyzeRequest(direct);
    assertProofLock(direct, directResult);
    const ownerDirect = directResult.items.find((i) => i.field === 'content_owner');
    expect(ownerDirect?.status).toBe('confirmed');
    expect(ownerDirect?.quote).toBe('Logo aur text hum denge');

    const nonAsset = 'Payment hum denge.';
    const nonAssetResult = analyzeRequest(nonAsset);
    assertProofLock(nonAsset, nonAssetResult);
    expect(nonAssetResult.items.find((i) => i.field === 'content_owner')?.status).toBe('missing');

    const negated = 'Content hum nahi denge.';
    const negatedResult = analyzeRequest(negated);
    assertProofLock(negated, negatedResult);
    expect(negatedResult.items.find((i) => i.field === 'content_owner')?.status).toBe('missing');

    const negatedClause = 'Content hum denge nahi.';
    const negatedClauseResult = analyzeRequest(negatedClause);
    assertProofLock(negatedClause, negatedClauseResult);
    const ownerNeg = negatedClauseResult.items.find((i) => i.field === 'content_owner');
    expect(ownerNeg?.status).toBe('unclear');
    expect(ownerNeg?.checks?.some((c) => c.id === 'not_negated' && !c.passed)).toBe(true);
  });

  it('never confirms "nahi chahiye" clauses', () => {
    const text = 'Bakery ke liye simple page bana do with payments. Login nahi chahiye.';
    const result = analyzeRequest(text);
    assertProofLock(text, result);

    const loginItems = result.items.filter(
      (i) => i.quote !== null && i.quote.toLowerCase().includes('login'),
    );
    expect(loginItems.length).toBeGreaterThan(0);
    expect(loginItems.every((i) => i.status === 'unclear')).toBe(true);
  });
});
