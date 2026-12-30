import { describe, expect, it } from 'vitest';
import {
  EMAIL_MASK_TOKEN,
  PHONE_MASK_TOKEN,
  containsMaskToken,
  maskPii,
} from '../src/engine/piiMasker';

describe('maskPii', () => {
  it('masks email addresses while preserving surrounding punctuation', () => {
    const input = 'Send mockups to priya.sharma+web@agency.co.in, or cc ops@example.com.';
    const result = maskPii(input);

    expect(result.maskedText).toBe(
      `Send mockups to ${EMAIL_MASK_TOKEN}, or cc ${EMAIL_MASK_TOKEN}.`,
    );
    expect(result.emailCount).toBe(2);
    expect(result.phoneCount).toBe(0);
    expect(result.replacements).toHaveLength(2);
    expect(containsMaskToken(result.maskedText)).toBe(true);
  });

  it('masks Indian, US, and international phone number formats', () => {
    const input = [
      'Call +91 98765 43210 or 9876543210.',
      'Backup: (+91) 98765-43210 and 022-26543210.',
      'US office: (415) 555-2671 or +1 (415) 555-2671.',
      'Short intl: +1 555-1234.',
    ].join('\n');

    const result = maskPii(input);

    expect(result.phoneCount).toBe(7);
    expect(result.emailCount).toBe(0);
    expect(result.maskedText).not.toContain('98765');
    expect(result.maskedText).not.toContain('26543210');
    expect(result.maskedText).not.toContain('555-2671');
    expect(result.maskedText).not.toContain('555-1234');
    expect(result.maskedText).toContain(PHONE_MASK_TOKEN);
  });

  it('does not mask dates or monetary amounts such as 15 March or ₹25,000', () => {
    const input = [
      'Launch target is 15 March 2027 (hard cut-off 2027-03-15, alt 15/03/2027 or 15.03.2027).',
      'Budget is ₹25,000 to ₹50,000 (last time Rs. 1,50,000, US quote $5,000, €2,500, £1,200).',
      'Rough range: budget is 25000-35000.',
    ].join('\n');

    const result = maskPii(input);

    expect(result.maskedText).toBe(input);
    expect(result.emailCount).toBe(0);
    expect(result.phoneCount).toBe(0);
    expect(result.replacements).toEqual([]);
    expect(containsMaskToken(result.maskedText)).toBe(false);
  });

  it('masks PII while keeping dates and amounts in the same message intact', () => {
    const input =
      'Need a 5-page site by 15 March for ₹25,000. Contact me at rahul@clinic.in or +91-98765-43210.';
    const result = maskPii(input);

    expect(result.maskedText).toBe(
      `Need a 5-page site by 15 March for ₹25,000. Contact me at ${EMAIL_MASK_TOKEN} or ${PHONE_MASK_TOKEN}.`,
    );
    expect(result.emailCount).toBe(1);
    expect(result.phoneCount).toBe(1);
  });

  it('does not combine numbers across newlines into a phone number', () => {
    const input = 'Phase 1: 50000\n60000 Phase 2';
    const result = maskPii(input);

    expect(result.maskedText).toBe(input);
    expect(result.phoneCount).toBe(0);
  });

  it('masks phones immediately preceded by label punctuation like Ph. or WhatsApp,', () => {
    const input =
      'Reach us at Ph.9876543210 or WhatsApp,9876543210. Intl: Ph.+91 98765 43210 and WhatsApp,+91-98765-43210.';
    const result = maskPii(input);

    expect(result.maskedText).toBe(
      `Reach us at Ph.${PHONE_MASK_TOKEN} or WhatsApp,${PHONE_MASK_TOKEN}. Intl: Ph.${PHONE_MASK_TOKEN} and WhatsApp,${PHONE_MASK_TOKEN}.`,
    );
    expect(result.phoneCount).toBe(4);
  });

  it('still leaves ₹25,000, 1,50,000, 15.03.2027, Budget 25000 - 35000, and numeric separators unmasked', () => {
    const input = [
      'Quote: ₹25,000 (alt 1,50,000).',
      'Date: 15.03.2027.',
      'Budget 25000 - 35000.',
      'Decimal/grouped: 3.1415926535 and 1,2345678901.',
    ].join('\n');

    const result = maskPii(input);

    expect(result.maskedText).toBe(input);
    expect(result.phoneCount).toBe(0);
    expect(result.emailCount).toBe(0);
  });
});

describe('containsMaskToken', () => {
  it('detects both email and phone mask tokens case-insensitively', () => {
    expect(containsMaskToken('Reach me at [REDACTED_EMAIL]')).toBe(true);
    expect(containsMaskToken('Dial [redacted_phone]')).toBe(true);
    expect(containsMaskToken('No tokens here')).toBe(false);
    expect(containsMaskToken('')).toBe(false);
  });
});
