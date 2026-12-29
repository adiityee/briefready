import { formatClientMessage } from '../data/questionTemplates';
import type {
  BriefItem,
  ChecklistField,
  ItemStatus,
  ReviewResult,
} from '../types/brief';
import {
  BRIEF_FIELD_META,
  DELIVERABLES_CHECKLIST_FIELDS,
  type EditableQuestion,
} from './briefHelpers';
import { isUnquotedManualEdit } from './override';

export const BRIEF_FIELD_ORDER: readonly ChecklistField[] = [
  'deliverable',
  'pages',
  'features',
  'content_owner',
  'deadline',
  'budget',
  'definition_of_done',
  'style',
];

export const STATUS_LABEL: Record<ItemStatus, string> = {
  confirmed: 'Confirmed',
  unclear: 'Unclear',
  missing: 'Missing',
};

export interface FieldProvenance {
  item: BriefItem | null;
  status: ItemStatus;
  detectedValue: string;
  rawOverride: string | undefined;
  hasBriefOverride: boolean;
  isUserWritten: boolean;
  hideConfirmedBadge: boolean;
  displayValue: string;
}

export function getItemForField(
  items: readonly BriefItem[],
  field: ChecklistField,
): BriefItem | null {
  return items.find((item) => item.field === field) ?? null;
}

export function getDetectedBriefValue(item: BriefItem | null): string {
  if (!item || item.status !== 'confirmed') {
    return 'To be confirmed';
  }
  const trimmed = item.value.trim();
  return trimmed.length > 0 ? trimmed : 'To be confirmed';
}

export function getEffectiveStatus(item: BriefItem | null): ItemStatus {
  return item?.status ?? 'missing';
}

export function getFieldProvenance(
  reviewResult: ReviewResult,
  briefEdits: Partial<Record<ChecklistField, string>>,
  field: ChecklistField,
): FieldProvenance {
  const item = getItemForField(reviewResult.items, field);
  const status = getEffectiveStatus(item);
  const detectedValue = getDetectedBriefValue(item);
  const rawOverride = briefEdits[field];
  const hasBriefOverride =
    rawOverride !== undefined &&
    rawOverride.trim() !== detectedValue &&
    !(detectedValue === 'To be confirmed' && rawOverride.trim() === '');
  const isUnquotedConfirmed =
    item !== null &&
    item.status === 'confirmed' &&
    isUnquotedManualEdit(item, reviewResult.originalText);
  const isUserWritten = hasBriefOverride || isUnquotedConfirmed;
  const hideConfirmedBadge = status === 'confirmed' && isUserWritten;
  const displayValue =
    rawOverride !== undefined
      ? rawOverride.trim().length > 0
        ? rawOverride.trim()
        : 'To be confirmed'
      : detectedValue;

  return {
    item,
    status,
    detectedValue,
    rawOverride,
    hasBriefOverride,
    isUserWritten,
    hideConfirmedBadge,
    displayValue,
  };
}

/**
 * Escapes angle brackets so user-entered text can never introduce raw HTML
 * into downloaded Markdown documents.
 */
export function escapeMarkdownHtml(value: string): string {
  return value.replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function formatInlineMarkdownValue(value: string): string {
  return escapeMarkdownHtml(value.replace(/\r?\n/g, ' '));
}

export function getSelectedQuestions(
  questions: readonly EditableQuestion[],
): EditableQuestion[] {
  return questions.filter(
    (question) => question.included && question.text.trim().length > 0,
  );
}

export function buildBriefMarkdown(
  reviewResult: ReviewResult,
  briefEdits: Partial<Record<ChecklistField, string>>,
  checklistState: Partial<Record<ChecklistField, boolean>>,
): string {
  const lines: string[] = [
    '# Project Scope Brief',
    '',
    'Only quote-verified confirmed facts are pre-filled from the client message. User-written values are marked "Your edit". Unclear or missing items remain "To be confirmed" until verified.',
    '',
    '## Scope Details',
  ];

  for (const field of BRIEF_FIELD_ORDER) {
    const { status, displayValue, isUserWritten, hideConfirmedBadge } =
      getFieldProvenance(reviewResult, briefEdits, field);
    const statusLabel = STATUS_LABEL[status];
    const tag = hideConfirmedBadge
      ? 'Your edit'
      : isUserWritten
        ? `${statusLabel} — Your edit`
        : statusLabel;
    lines.push(
      `- **${BRIEF_FIELD_META[field].label}:** ${formatInlineMarkdownValue(displayValue)} [${tag}]`,
    );
  }

  lines.push('', '## Deliverables Checklist');
  for (const field of DELIVERABLES_CHECKLIST_FIELDS) {
    const item = getItemForField(reviewResult.items, field);
    const isChecked = checklistState[field] ?? item?.status === 'confirmed';
    lines.push(
      `- [${isChecked ? 'x' : ' '}] ${BRIEF_FIELD_META[field].label}`,
    );
  }

  return lines.join('\n');
}

export function buildExportMarkdown(
  reviewResult: ReviewResult,
  briefEdits: Partial<Record<ChecklistField, string>>,
  checklistState: Partial<Record<ChecklistField, boolean>>,
  questions: readonly EditableQuestion[] = [],
  deliverable?: string,
): string {
  const base = buildBriefMarkdown(reviewResult, briefEdits, checklistState);
  const selected = getSelectedQuestions(questions);

  const lines: string[] = [base, '', '## Open Client Questions'];

  if (selected.length === 0) {
    lines.push('', '_No open client questions selected._');
  } else {
    lines.push('');
    selected.forEach((question, index) => {
      const statusLabel = STATUS_LABEL[question.status];
      const text = formatInlineMarkdownValue(question.text.trim());
      lines.push(
        `${index + 1}. **[${question.category} · ${statusLabel}]** ${text}`,
      );
    });

    const formattedMessage = formatClientMessage(
      selected.map((question) => question.text),
      deliverable,
    );
    lines.push(
      '',
      '### Ready-to-Send Client Message',
      '',
      escapeMarkdownHtml(formattedMessage),
    );
  }

  return `${lines.join('\n')}\n`;
}

export function downloadMarkdownFile(
  markdown: string,
  filename = 'briefready-draft.md',
): boolean {
  try {
    if (
      typeof document === 'undefined' ||
      !document.body ||
      typeof Blob === 'undefined' ||
      typeof URL === 'undefined' ||
      typeof URL.createObjectURL !== 'function'
    ) {
      return false;
    }

    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.rel = 'noopener';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);

    if (typeof URL.revokeObjectURL === 'function') {
      window.setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 1000);
    }
    return true;
  } catch {
    return false;
  }
}
