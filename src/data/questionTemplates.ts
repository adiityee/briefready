import type { ChecklistField } from '../types/brief';

export interface QuestionTemplate {
  field: ChecklistField;
  label: string;
  priority: number;
  missing: string;
  unclear: string;
}

/**
 * Impact-ordered question templates for clarifying client scope.
 * Priority order:
 * 1: Scope (deliverable / pages / features)
 * 2: Content owner
 * 3: Deadline
 * 4: Definition of done
 * 5: Style
 * 6: Budget
 */
export const QUESTION_PRIORITY: Record<ChecklistField, number> = {
  deliverable: 1,
  pages: 1,
  features: 1,
  content_owner: 2,
  deadline: 3,
  definition_of_done: 4,
  style: 5,
  budget: 6,
};

export const QUESTION_TEMPLATES: Record<ChecklistField, QuestionTemplate> = {
  deliverable: {
    field: 'deliverable',
    label: 'Deliverable',
    priority: 1,
    missing: 'What exact deliverable do you need for this project (for example, a marketing website, landing page, or web app)?',
    unclear: 'Could you confirm the main deliverable we should focus on for this first release?',
  },
  pages: {
    field: 'pages',
    label: 'Pages / Sections',
    priority: 1,
    missing: 'Which exact pages or sections should be included at launch (for example, Home, About, Services, Contact)?',
    unclear: 'Could you share the complete list of pages or sections needed for launch so nothing is left open-ended?',
  },
  features: {
    field: 'features',
    label: 'Features',
    priority: 1,
    missing: 'Which core features are required for launch (for example, contact form, booking, payments, login, or blog)?',
    unclear: 'Could you confirm exactly which features are in scope for launch—and confirm anything we should leave out or move to Phase 2?',
  },
  content_owner: {
    field: 'content_owner',
    label: 'Content Owner',
    priority: 2,
    missing: 'Who will provide the text, images, logo, domain, and hosting, and when can those be shared?',
    unclear: 'Could you confirm who owns the final text, images, and brand assets, and when they will be ready?',
  },
  deadline: {
    field: 'deadline',
    label: 'Deadline',
    priority: 3,
    missing: 'What exact target launch date are you aiming for, and is there any fixed event or hard deadline behind it?',
    unclear: 'Could you confirm the exact launch date you have in mind, assuming content arrives on time?',
  },
  definition_of_done: {
    field: 'definition_of_done',
    label: 'Definition of Done',
    priority: 4,
    missing: 'How will we agree the project is complete at launch (for example, mobile support, browser checks, revision rounds, and handoff)?',
    unclear: 'Could you confirm the launch checklist and number of revision rounds you expect before sign-off?',
  },
  style: {
    field: 'style',
    label: 'Style & References',
    priority: 5,
    missing: 'Do you have 1–2 reference sites or brand guidelines that capture the look and feel you want?',
    unclear: 'When you describe the style, could you share 1 example you like and 1 thing you want to avoid?',
  },
  budget: {
    field: 'budget',
    label: 'Budget',
    priority: 6,
    missing: 'What budget range have you set aside for this project so we can propose a realistic scope?',
    unclear: 'Could you confirm your target budget range (or cap) for this first version?',
  },
};

/**
 * Formats selected clarifying questions into a polite, plain-text message
 * ready to paste into WhatsApp or email (no HTML or JSON artifacts).
 */
export function formatClientMessage(questions: string[], deliverable?: string): string {
  const cleaned = questions.map((q) => q.trim()).filter((q) => q.length > 0);
  const subject = deliverable && deliverable.trim().length > 0 && deliverable.trim().toLowerCase() !== 'to be confirmed'
    ? `your ${deliverable.trim()}`
    : 'your project';

  if (cleaned.length === 0) {
    return `Hi! Thanks for sharing the details for ${subject}. Everything looks clear so far—I will follow up with the agreed summary and next steps shortly.`;
  }

  const lines = cleaned.map((q, index) => `${index + 1}. ${q}`);
  return [
    `Hi! Thanks for sharing the details for ${subject}. To make sure we scope this accurately with no surprises, could you help confirm these quick points?`,
    '',
    ...lines,
    '',
    'Once you reply, I will send back a clear summary before we kick off. Thank you!',
  ].join('\n');
}
