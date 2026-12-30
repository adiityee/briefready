import type { BriefItem, ChecklistField } from '../types/brief';

export type FixedChecklistField = Exclude<ChecklistField, 'deliverable' | 'style'>;

export interface MissingChecklistSpec {
  id: string;
  field: FixedChecklistField;
  label: string;
  reason: string;
  question: string;
  priority: number;
}

export const FIELD_PRIORITIES: Readonly<Record<ChecklistField, number>> = {
  deliverable: 1,
  pages: 1,
  features: 1,
  content_owner: 2,
  deadline: 3,
  definition_of_done: 4,
  style: 5,
  budget: 6,
};

export const FIXED_CHECKLIST_FIELDS: readonly FixedChecklistField[] = [
  'pages',
  'features',
  'content_owner',
  'deadline',
  'budget',
  'definition_of_done',
];

export const FIXED_CHECKLIST_SPECS: readonly MissingChecklistSpec[] = [
  {
    id: 'missing-pages',
    field: 'pages',
    label: 'Pages',
    reason: 'No page count or sitemap found in the message.',
    question: 'Which specific pages do you need included?',
    priority: FIELD_PRIORITIES.pages,
  },
  {
    id: 'missing-features',
    field: 'features',
    label: 'Features',
    reason: 'No functional features or integrations listed.',
    question: 'What features are required (e.g., contact form, CMS, booking)?',
    priority: FIELD_PRIORITIES.features,
  },
  {
    id: 'missing-content-owner',
    field: 'content_owner',
    label: 'Content Owner',
    reason: 'Copy, images, and brand asset ownership is unspecified.',
    question: 'Who will provide the text copy, logo, and images?',
    priority: FIELD_PRIORITIES.content_owner,
  },
  {
    id: 'missing-deadline',
    field: 'deadline',
    label: 'Deadline',
    reason: 'No target launch date or timeline mentioned.',
    question: 'What is your target launch date?',
    priority: FIELD_PRIORITIES.deadline,
  },
  {
    id: 'missing-budget',
    field: 'budget',
    label: 'Budget',
    reason: 'No budget or investment range found.',
    question: 'Do you have a target budget range for this project?',
    priority: FIELD_PRIORITIES.budget,
  },
  {
    id: 'missing-definition-of-done',
    field: 'definition_of_done',
    label: 'Definition of Done',
    reason: 'Acceptance criteria and launch sign-off steps are missing.',
    question: 'What needs to be true for you to consider the project complete?',
    priority: FIELD_PRIORITIES.definition_of_done,
  },
];

export function createMissingItem(spec: MissingChecklistSpec): BriefItem {
  return {
    id: spec.id,
    field: spec.field,
    label: spec.label,
    status: 'missing',
    value: 'To be confirmed',
    quote: null,
    start: null,
    end: null,
    reason: spec.reason,
    question: spec.question,
    priority: spec.priority,
    source: 'rule',
  };
}

/**
 * Ensures the fixed 6-item checklist (`pages`, `features`, `content_owner`,
 * `deadline`, `budget`, `definition_of_done`) is always represented. Any
 * checklist field without a supporting confirmed or unclear item becomes
 * `status: 'missing'`, `quote: null`, `value: 'To be confirmed'`.
 */
export function applyFixedChecklist(existingItems: readonly BriefItem[]): BriefItem[] {
  const nonChecklistItems: BriefItem[] = [];
  const itemsByChecklistField = new Map<FixedChecklistField, BriefItem[]>();

  for (const item of existingItems) {
    if (item.field === 'deliverable' || item.field === 'style') {
      nonChecklistItems.push(item);
      continue;
    }

    const bucket = itemsByChecklistField.get(item.field);
    if (bucket) {
      bucket.push(item);
    } else {
      itemsByChecklistField.set(item.field, [item]);
    }
  }

  const checklistItems: BriefItem[] = [];
  for (const spec of FIXED_CHECKLIST_SPECS) {
    const matched = itemsByChecklistField.get(spec.field);
    if (matched && matched.length > 0) {
      checklistItems.push(...matched);
    } else {
      checklistItems.push(createMissingItem(spec));
    }
  }

  return [...nonChecklistItems, ...checklistItems];
}
