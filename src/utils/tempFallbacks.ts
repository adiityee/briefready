// TODO: swap with src/data/samples.ts and src/data/questionTemplates.ts once merged
import type { BriefItem, ChecklistField, ItemStatus, ReviewResult } from '../types/brief';

export interface SampleRequest {
  id: string;
  label: string;
  description: string;
  text: string;
}

export type QuestionCategory =
  | 'Scope'
  | 'Content'
  | 'Deadline'
  | 'Definition of done'
  | 'Style'
  | 'Budget';

export interface EditableQuestion {
  id: string;
  itemId: string;
  field: ChecklistField;
  category: QuestionCategory;
  status: ItemStatus;
  text: string;
  included: boolean;
}

export const DELIVERABLES_CHECKLIST_FIELDS: readonly ChecklistField[] = [
  'pages',
  'features',
  'content_owner',
  'deadline',
  'budget',
  'definition_of_done',
];

export const BRIEF_FIELD_META: Record<
  ChecklistField,
  {
    label: string;
    shortLabel: string;
    multiline: boolean;
    placeholder: string;
    fallbackQuestion: string;
    questionCategory: QuestionCategory;
    categoryRank: number;
  }
> = {
  deliverable: {
    label: 'Deliverable',
    shortLabel: 'Deliverable',
    multiline: false,
    placeholder: 'e.g., 5-page marketing website',
    fallbackQuestion: 'What main deliverable do you need built (website, web app, landing page)?',
    questionCategory: 'Scope',
    categoryRank: 1,
  },
  pages: {
    label: 'Pages',
    shortLabel: 'Pages',
    multiline: true,
    placeholder: 'e.g., Home, About, Events, Contact',
    fallbackQuestion: 'Which specific pages or views should be included?',
    questionCategory: 'Scope',
    categoryRank: 1,
  },
  features: {
    label: 'Features',
    shortLabel: 'Features',
    multiline: true,
    placeholder: 'e.g., Contact form, ticket checkout, map filters',
    fallbackQuestion:
      'What specific features or integrations are required (e.g., forms, payments, CMS)?',
    questionCategory: 'Scope',
    categoryRank: 1,
  },
  content_owner: {
    label: 'Content owner',
    shortLabel: 'Content owner',
    multiline: false,
    placeholder: 'e.g., Client team provides copy and images',
    fallbackQuestion: 'Who will provide the text copy, logo, and images?',
    questionCategory: 'Content',
    categoryRank: 2,
  },
  deadline: {
    label: 'Deadline',
    shortLabel: 'Deadline',
    multiline: false,
    placeholder: 'e.g., Launch on 20 March 2027',
    fallbackQuestion: 'What is your exact target launch date?',
    questionCategory: 'Deadline',
    categoryRank: 3,
  },
  definition_of_done: {
    label: 'Definition of done',
    shortLabel: 'Definition of done',
    multiline: true,
    placeholder: 'e.g., Deployed on domain, mobile-tested, client sign-off',
    fallbackQuestion:
      'What needs to be complete for you to sign off and consider the project done?',
    questionCategory: 'Definition of done',
    categoryRank: 4,
  },
  style: {
    label: 'Visual style',
    shortLabel: 'Style',
    multiline: false,
    placeholder: 'e.g., Clean layout inspired by 2 reference links',
    fallbackQuestion: 'Could you share 2–3 reference sites matching the style you have in mind?',
    questionCategory: 'Style',
    categoryRank: 5,
  },
  budget: {
    label: 'Budget',
    shortLabel: 'Budget',
    multiline: false,
    placeholder: 'e.g., $2,500–$3,500 fixed scope',
    fallbackQuestion: 'Do you have a target budget range for this project?',
    questionCategory: 'Budget',
    categoryRank: 6,
  },
};

export const FALLBACK_SAMPLES: readonly SampleRequest[] = [
  {
    id: 'modern-website',
    label: 'Modern website (vague brief)',
    description: 'Synthetic 5-word request with vague style & timeline.',
    text: 'Build a modern website quickly',
  },
  {
    id: 'festival-payments',
    label: 'Festival site (payments, no login)',
    description: 'Synthetic college festival request with online payments and no accounts.',
    text: 'Hi! We need a website for our annual college cultural festival next month. Visitors should view the schedule, register for events, and buy passes with online payments (UPI and card). Please keep it simple — no login or user accounts needed. We will send the posters and text copy later.',
  },
  {
    id: 'airbnb-comparison',
    label: 'Airbnb comparison (etc., maybe blog)',
    description: 'Synthetic listing app request with open-ended scope & "maybe" extras.',
    text: 'We want to build a web app for Airbnb-style listing comparison with search filters, maps, reviews, etc. Maybe a blog too if we have time. Looking for a clean, minimal design and launch before Q3. Budget is flexible depending on what you suggest.',
  },
  {
    id: 'forwarded-email',
    label: 'Forwarded email thread',
    description: 'Synthetic forwarded email with headers to test header stripping.',
    text: [
      '---------- Forwarded message ---------',
      'From: Priya Nair <priya@example-org.test>',
      'Date: Mon, 14 Dec 2026 at 10:15 AM',
      'Subject: Fwd: Website redesign kickoff',
      'To: Studio Team <hello@example-studio.test>',
      '',
      'Hey, can you take a look at this request from the committee?',
      '',
      'We need a 4-page portfolio site (Home, Work, About, Contact) with a contact form. Our marketing lead will share final copy and photos by Friday. Please launch ASAP before our demo day.',
    ].join('\n'),
  },
];

interface VerifiedSpan {
  quote: string;
  start: number;
  end: number;
}

function findVerifiedSpan(
  originalText: string,
  pattern: RegExp,
  bodyOffset = 0,
): VerifiedSpan | null {
  const searchSpace = originalText.slice(bodyOffset);
  const match = pattern.exec(searchSpace);
  if (!match || typeof match.index !== 'number') {
    return null;
  }
  const start = bodyOffset + match.index;
  const end = start + match[0].length;
  const quote = originalText.slice(start, end);
  if (quote.length === 0 || originalText.slice(start, end) !== quote) {
    return null;
  }
  return { quote, start, end };
}

function detectForwardedHeaders(originalText: string): {
  bodyOffset: number;
  strippedHeaderCount: number;
} {
  const headerLinePattern =
    /^(?:[-]{2,}\s*Forwarded message\s*[-]{2,}|From:|Date:|Subject:|To:|Cc:|Sent:|Reply-To:)/i;
  const lines = originalText.split('\n');
  let offset = 0;
  let strippedHeaderCount = 0;
  let inHeaderBlock = false;
  let bodyOffset = 0;

  for (const line of lines) {
    const trimmed = line.trim();
    if (headerLinePattern.test(trimmed)) {
      inHeaderBlock = true;
      strippedHeaderCount += 1;
      offset += line.length + 1;
      bodyOffset = Math.min(offset, originalText.length);
      continue;
    }
    if (inHeaderBlock && trimmed === '') {
      offset += line.length + 1;
      bodyOffset = Math.min(offset, originalText.length);
      break;
    }
    if (!inHeaderBlock) {
      break;
    }
    offset += line.length + 1;
    bodyOffset = Math.min(offset, originalText.length);
  }

  return { bodyOffset, strippedHeaderCount };
}

// TODO: swap with src/engine/analyzeRequest once merged
export function buildFallbackReview(originalText: string): ReviewResult {
  const { bodyOffset, strippedHeaderCount } = detectForwardedHeaders(originalText);
  const items: BriefItem[] = [];

  const deliverableSpan = findVerifiedSpan(
    originalText,
    /\b(?:4-page portfolio site|portfolio site|website|web app|landing page|site)\b/i,
    bodyOffset,
  );
  items.push(
    deliverableSpan
      ? {
          id: 'placeholder-deliverable',
          field: 'deliverable',
          label: 'Deliverable',
          status: 'confirmed',
          value: deliverableSpan.quote,
          quote: deliverableSpan.quote,
          start: deliverableSpan.start,
          end: deliverableSpan.end,
          reason: 'Explicitly named in the client message.',
          ruleId: 'placeholder-deliverable',
          question: null,
          priority: 1,
        }
      : {
          id: 'placeholder-deliverable',
          field: 'deliverable',
          label: 'Deliverable',
          status: 'missing',
          value: 'Not specified',
          quote: null,
          start: null,
          end: null,
          reason: 'No specific deliverable (website, web app, etc.) identified.',
          question: BRIEF_FIELD_META.deliverable.fallbackQuestion,
          priority: 1,
        },
  );

  const pagesSpan = findVerifiedSpan(
    originalText,
    /\b\d+-page\b[^.\n]*\([^)]+\)|\b(?:Home,\s*Work,\s*About,\s*Contact)\b/i,
    bodyOffset,
  );
  const pagesUnclearSpan = !pagesSpan
    ? findVerifiedSpan(originalText, /\bmaybe a blog(?:\s+too)?\b/i, bodyOffset)
    : null;

  if (pagesSpan) {
    items.push({
      id: 'placeholder-pages',
      field: 'pages',
      label: 'Pages',
      status: 'confirmed',
      value: pagesSpan.quote,
      quote: pagesSpan.quote,
      start: pagesSpan.start,
      end: pagesSpan.end,
      reason: 'Specific page list was stated in the message.',
      ruleId: 'placeholder-pages-explicit',
      question: null,
      priority: 2,
    });
  } else if (pagesUnclearSpan) {
    items.push({
      id: 'placeholder-pages',
      field: 'pages',
      label: 'Pages',
      status: 'unclear',
      value: pagesUnclearSpan.quote,
      quote: pagesUnclearSpan.quote,
      start: pagesUnclearSpan.start,
      end: pagesUnclearSpan.end,
      reason: 'Tentative page mentioned without a confirmed sitemap.',
      ruleId: 'placeholder-pages-maybe',
      question: 'Should we include a blog in phase one, and what other pages do you need?',
      priority: 2,
    });
  } else {
    items.push({
      id: 'placeholder-pages',
      field: 'pages',
      label: 'Pages',
      status: 'missing',
      value: 'Not specified',
      quote: null,
      start: null,
      end: null,
      reason: 'No page count or sitemap found in the message.',
      question: 'Which specific pages do you need included?',
      priority: 2,
    });
  }

  const unclearFeatureSpan = findVerifiedSpan(
    originalText,
    /\b(?:search filters,\s*maps,\s*reviews,\s*etc\.?|filters,\s*maps,\s*reviews,\s*etc\.?)\b/i,
    bodyOffset,
  );
  const confirmedFeatureSpan = !unclearFeatureSpan
    ? findVerifiedSpan(
        originalText,
        /\b(?:view the schedule,\s*register for events,\s*and buy passes with online payments\s*\([^)]+\)|online payments\s*\([^)]+\)|contact form|no login or user accounts needed)\b/i,
        bodyOffset,
      )
    : null;

  if (unclearFeatureSpan) {
    items.push({
      id: 'placeholder-features',
      field: 'features',
      label: 'Features',
      status: 'unclear',
      value: unclearFeatureSpan.quote,
      quote: unclearFeatureSpan.quote,
      start: unclearFeatureSpan.start,
      end: unclearFeatureSpan.end,
      reason: 'Open-ended "etc." leaves the required feature list undefined.',
      ruleId: 'placeholder-features-open-ended',
      question: 'Could you list the exact features required (replacing "etc.") for launch?',
      priority: 3,
    });
  } else if (confirmedFeatureSpan) {
    const noLoginNote = findVerifiedSpan(
      originalText,
      /\bno login or user accounts needed\b/i,
      bodyOffset,
    );
    items.push({
      id: 'placeholder-features',
      field: 'features',
      label: 'Features',
      status: 'confirmed',
      value: noLoginNote
        ? `${confirmedFeatureSpan.quote}; ${noLoginNote.quote}`
        : confirmedFeatureSpan.quote,
      quote: confirmedFeatureSpan.quote,
      start: confirmedFeatureSpan.start,
      end: confirmedFeatureSpan.end,
      reason: noLoginNote
        ? 'Features and account constraint explicitly stated in the message.'
        : 'Feature explicitly stated in the client message.',
      ruleId: 'placeholder-features-explicit',
      question: null,
      priority: 3,
    });
  } else {
    items.push({
      id: 'placeholder-features',
      field: 'features',
      label: 'Features',
      status: 'missing',
      value: 'Not specified',
      quote: null,
      start: null,
      end: null,
      reason: 'No functional features or integrations listed.',
      question: 'What features are required (e.g., contact form, CMS, booking, payments)?',
      priority: 3,
    });
  }

  const confirmedContentOwnerSpan = findVerifiedSpan(
    originalText,
    /\b(?:our marketing lead will share final copy and photos by friday)\b/i,
    bodyOffset,
  );
  const unclearContentOwnerSpan = !confirmedContentOwnerSpan
    ? findVerifiedSpan(
        originalText,
        /\bwe will send the posters and text copy later\b/i,
        bodyOffset,
      )
    : null;

  if (confirmedContentOwnerSpan) {
    items.push({
      id: 'placeholder-content-owner',
      field: 'content_owner',
      label: 'Content Owner',
      status: 'confirmed',
      value: confirmedContentOwnerSpan.quote,
      quote: confirmedContentOwnerSpan.quote,
      start: confirmedContentOwnerSpan.start,
      end: confirmedContentOwnerSpan.end,
      reason: 'Explicit content owner and handoff timing named.',
      ruleId: 'placeholder-content-owner-explicit',
      question: null,
      priority: 4,
    });
  } else if (unclearContentOwnerSpan) {
    items.push({
      id: 'placeholder-content-owner',
      field: 'content_owner',
      label: 'Content Owner',
      status: 'unclear',
      value: unclearContentOwnerSpan.quote,
      quote: unclearContentOwnerSpan.quote,
      start: unclearContentOwnerSpan.start,
      end: unclearContentOwnerSpan.end,
      reason: 'Content handoff is promised "later" with no named owner or date.',
      ruleId: 'placeholder-content-owner-vague',
      question: 'Who is responsible for sending the posters and copy, and by what date?',
      priority: 4,
    });
  } else {
    items.push({
      id: 'placeholder-content-owner',
      field: 'content_owner',
      label: 'Content Owner',
      status: 'missing',
      value: 'Not specified',
      quote: null,
      start: null,
      end: null,
      reason: 'Copy, images, and brand asset ownership is unspecified.',
      question: 'Who will provide the text copy, logo, and images?',
      priority: 4,
    });
  }

  const deadlineUnclearSpan = findVerifiedSpan(
    originalText,
    /\b(?:next month|before Q\d|quickly|asap|soon|urgently|right away)\b/i,
    bodyOffset,
  );
  items.push(
    deadlineUnclearSpan
      ? {
          id: 'placeholder-deadline',
          field: 'deadline',
          label: 'Deadline',
          status: 'unclear',
          value: deadlineUnclearSpan.quote,
          quote: deadlineUnclearSpan.quote,
          start: deadlineUnclearSpan.start,
          end: deadlineUnclearSpan.end,
          reason: 'Timeline wording is vague with no exact target launch date.',
          ruleId: 'placeholder-deadline-vague',
          question: 'What exact launch date are you targeting?',
          priority: 5,
        }
      : {
          id: 'placeholder-deadline',
          field: 'deadline',
          label: 'Deadline',
          status: 'missing',
          value: 'Not specified',
          quote: null,
          start: null,
          end: null,
          reason: 'No target launch date or timeline mentioned.',
          question: 'What is your target launch date?',
          priority: 5,
        },
  );

  items.push({
    id: 'placeholder-definition-of-done',
    field: 'definition_of_done',
    label: 'Definition of Done',
    status: 'missing',
    value: 'Not specified',
    quote: null,
    start: null,
    end: null,
    reason: 'Acceptance criteria and launch sign-off steps are missing.',
    question: 'What needs to be true for you to consider the project complete and ready to launch?',
    priority: 6,
  });

  const styleSpan = findVerifiedSpan(
    originalText,
    /\b(?:clean,\s*minimal|modern|minimal|clean|sleek|professional)\b/i,
    bodyOffset,
  );
  if (styleSpan) {
    items.push({
      id: 'placeholder-style',
      field: 'style',
      label: 'Visual Style',
      status: 'unclear',
      value: styleSpan.quote,
      quote: styleSpan.quote,
      start: styleSpan.start,
      end: styleSpan.end,
      reason: 'Subjective style adjective without visual references.',
      ruleId: 'placeholder-style',
      question: 'Could you share 2–3 reference sites matching the style you want?',
      priority: 7,
    });
  }

  const budgetUnclearSpan = findVerifiedSpan(
    originalText,
    /\bbudget is flexible\b/i,
    bodyOffset,
  );
  items.push(
    budgetUnclearSpan
      ? {
          id: 'placeholder-budget',
          field: 'budget',
          label: 'Budget',
          status: 'unclear',
          value: budgetUnclearSpan.quote,
          quote: budgetUnclearSpan.quote,
          start: budgetUnclearSpan.start,
          end: budgetUnclearSpan.end,
          reason: 'Budget is described as flexible without a range or ceiling.',
          ruleId: 'placeholder-budget-flexible',
          question: 'What budget range or upper limit do you have in mind so we can size the scope?',
          priority: 8,
        }
      : {
          id: 'placeholder-budget',
          field: 'budget',
          label: 'Budget',
          status: 'missing',
          value: 'Not specified',
          quote: null,
          start: null,
          end: null,
          reason: 'No budget or investment range found.',
          question: 'Do you have a target budget range for this project?',
          priority: 8,
        },
  );

  return {
    originalText,
    strippedHeaderCount,
    items,
    rejectedQuotes: [],
    engineMode: 'rules-only',
    analyzedAt: new Date().toISOString(),
  };
}

export function buildDefaultQuestions(reviewResult: ReviewResult): EditableQuestion[] {
  const candidates = reviewResult.items.filter(
    (item) => item.status === 'unclear' || item.status === 'missing',
  );

  const sorted = [...candidates].sort((a, b) => {
    const rankDiff =
      BRIEF_FIELD_META[a.field].categoryRank -
      BRIEF_FIELD_META[b.field].categoryRank;
    if (rankDiff !== 0) {
      return rankDiff;
    }
    return a.priority - b.priority;
  });

  return sorted.map((item) => {
    const meta = BRIEF_FIELD_META[item.field];
    const text =
      item.question && item.question.trim().length > 0
        ? item.question.trim()
        : meta.fallbackQuestion;
    return {
      id: `q-${item.id}`,
      itemId: item.id,
      field: item.field,
      category: meta.questionCategory,
      status: item.status,
      text,
      included: true,
    };
  });
}

export function formatClientMessage(
  questions: string[],
  deliverable?: string,
): string {
  const cleanedQuestions = questions
    .map((question) => question.trim())
    .filter((question) => question.length > 0);

  if (cleanedQuestions.length === 0) {
    return '';
  }

  const trimmedDeliverable = deliverable?.trim();
  const hasValidDeliverable =
    Boolean(trimmedDeliverable) &&
    trimmedDeliverable?.toLowerCase() !== 'to be confirmed' &&
    trimmedDeliverable?.toLowerCase() !== 'not specified';

  const intro = hasValidDeliverable
    ? `Hi! Thanks for sharing the details for the ${trimmedDeliverable}. Before I lock the scope and share a quote, could you quickly clarify a few points?`
    : 'Hi! Thanks for sharing your project request. Before I lock the scope and share a quote, could you quickly clarify a few points?';

  const numberedList = cleanedQuestions
    .map((question, index) => `${index + 1}. ${question}`)
    .join('\n');

  return `${intro}\n\n${numberedList}\n\nOnce you reply, I'll share the confirmed brief and timeline. Thank you!`;
}
