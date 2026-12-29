export interface SampleRequest {
  id: string;
  title: string;
  channel: 'WhatsApp' | 'Email' | 'DM' | 'Brief Note';
  note: string;
  text: string;
  isSynthetic: true;
}

/**
 * Built-in synthetic sample requests for quick demos and judge testing.
 * Contains zero real client data, emails, phone numbers, or URLs.
 */
export const SAMPLE_REQUESTS: SampleRequest[] = [
  {
    id: 'vague-modern',
    title: 'Vague 5-word request',
    channel: 'WhatsApp',
    note: 'Flagship example: 1 Confirmed deliverable, 2 Unclear vague words, 5 Missing checklist items.',
    text: 'Build a modern website quickly',
    isSynthetic: true,
  },
  {
    id: 'minimized-festival',
    title: 'Festival rush + negated scope',
    channel: 'DM',
    note: 'Showcases minimized complexity, relative deadline, negated style, and negation guard ("no login required").',
    text: 'Need just a simple page with payments, live before Diwali. Nothing too fancy, no login required.',
    isSynthetic: true,
  },
  {
    id: 'comparison-open',
    title: 'Comparison ref + tentative scope',
    channel: 'Brief Note',
    note: 'Showcases brand comparison ("like Airbnb"), open-ended list ("etc."), and tentative Phase 2 scope ("maybe ... later").',
    text: 'We want something like Airbnb for local farm stays — home, listings, contact, etc. Maybe add a blog later.',
    isSynthetic: true,
  },
  {
    id: 'forwarded-thread',
    title: 'Forwarded email with clear facts',
    channel: 'Email',
    note: 'Showcases forwarded header stripping plus Confirmed pages, budget, and explicit launch date.',
    text: `From: sender@example.test
Sent: Mon, Dec 21, 2026 10:15 AM
To: team@example.test
Subject: Re: Website redesign scope

On Mon, Dec 21, 2026 at 09:40 AM, [Client] wrote:
> Can we discuss the old homepage draft next week?
> Earlier quote was just a rough estimate.

Hi, we need a 4-page website (Home, Services, Portfolio, Contact) with a contact form. Budget is ₹30,000 and we want to launch by 15 February 2027. We will provide all text and logo files.`,
    isSynthetic: true,
  },
];
