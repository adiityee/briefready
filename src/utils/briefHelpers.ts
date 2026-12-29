import {
  QUESTION_PRIORITY,
  QUESTION_TEMPLATES,
} from '../data/questionTemplates';
import type { ChecklistField, ItemStatus, ReviewResult } from '../types/brief';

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

export interface BriefFieldMeta {
  label: string;
  shortLabel: string;
  multiline: boolean;
  placeholder: string;
  questionCategory: QuestionCategory;
  categoryRank: number;
}

export const DELIVERABLES_CHECKLIST_FIELDS: readonly ChecklistField[] = [
  'pages',
  'features',
  'content_owner',
  'deadline',
  'budget',
  'definition_of_done',
];

export const BRIEF_FIELD_META: Record<ChecklistField, BriefFieldMeta> = {
  deliverable: {
    label: 'Deliverable',
    shortLabel: 'Deliverable',
    multiline: false,
    placeholder: 'e.g., 5-page marketing website',
    questionCategory: 'Scope',
    categoryRank: QUESTION_PRIORITY.deliverable,
  },
  pages: {
    label: 'Pages',
    shortLabel: 'Pages',
    multiline: true,
    placeholder: 'e.g., Home, About, Events, Contact',
    questionCategory: 'Scope',
    categoryRank: QUESTION_PRIORITY.pages,
  },
  features: {
    label: 'Features',
    shortLabel: 'Features',
    multiline: true,
    placeholder: 'e.g., Contact form, ticket checkout, map filters',
    questionCategory: 'Scope',
    categoryRank: QUESTION_PRIORITY.features,
  },
  content_owner: {
    label: 'Content owner',
    shortLabel: 'Content owner',
    multiline: false,
    placeholder: 'e.g., Client team provides copy and images',
    questionCategory: 'Content',
    categoryRank: QUESTION_PRIORITY.content_owner,
  },
  deadline: {
    label: 'Deadline',
    shortLabel: 'Deadline',
    multiline: false,
    placeholder: 'e.g., Launch on 20 March 2027',
    questionCategory: 'Deadline',
    categoryRank: QUESTION_PRIORITY.deadline,
  },
  definition_of_done: {
    label: 'Definition of done',
    shortLabel: 'Definition of done',
    multiline: true,
    placeholder: 'e.g., Deployed on domain, mobile-tested, client sign-off',
    questionCategory: 'Definition of done',
    categoryRank: QUESTION_PRIORITY.definition_of_done,
  },
  style: {
    label: 'Visual style',
    shortLabel: 'Style',
    multiline: false,
    placeholder: 'e.g., Clean layout inspired by 2 reference links',
    questionCategory: 'Style',
    categoryRank: QUESTION_PRIORITY.style,
  },
  budget: {
    label: 'Budget',
    shortLabel: 'Budget',
    multiline: false,
    placeholder: 'e.g., ₹30,000 fixed scope',
    questionCategory: 'Budget',
    categoryRank: QUESTION_PRIORITY.budget,
  },
};

export function getFallbackQuestion(
  field: ChecklistField,
  status: ItemStatus,
): string {
  const template = QUESTION_TEMPLATES[field];
  return status === 'unclear' ? template.unclear : template.missing;
}

export function buildDefaultQuestions(
  reviewResult: ReviewResult,
): EditableQuestion[] {
  const candidates = reviewResult.items.filter(
    (item) => item.status === 'unclear' || item.status === 'missing',
  );

  const sorted = [...candidates].sort((a, b) => {
    const rankDiff = QUESTION_PRIORITY[a.field] - QUESTION_PRIORITY[b.field];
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
        : getFallbackQuestion(item.field, item.status);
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
