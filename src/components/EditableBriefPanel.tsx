import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  HelpCircle,
  PencilLine,
  RotateCcw,
} from 'lucide-react';
import type { BriefItem, ChecklistField, ItemStatus, ReviewResult } from '../types/brief';
import { copyTextToClipboard } from '../utils/clipboard';
import {
  BRIEF_FIELD_META,
  DELIVERABLES_CHECKLIST_FIELDS,
} from '../utils/briefHelpers';
import { isUnquotedManualEdit } from '../utils/override';

const BRIEF_FIELD_ORDER: readonly ChecklistField[] = [
  'deliverable',
  'pages',
  'features',
  'content_owner',
  'deadline',
  'budget',
  'definition_of_done',
  'style',
];

const STATUS_BADGE_CONFIG: Record<
  ItemStatus,
  {
    label: string;
    badgeClass: string;
    Icon: typeof CheckCircle2;
  }
> = {
  confirmed: {
    label: 'Confirmed',
    badgeClass: 'border-[#065F46]/25 bg-[#ECFDF5] text-[#065F46]',
    Icon: CheckCircle2,
  },
  unclear: {
    label: 'Unclear',
    badgeClass: 'border-[#92400E]/25 bg-[#FFFBEB] text-[#92400E]',
    Icon: HelpCircle,
  },
  missing: {
    label: 'Missing',
    badgeClass: 'border-[#991B1B]/25 bg-[#FEF2F2] text-[#991B1B]',
    Icon: AlertCircle,
  },
};

export interface EditableBriefPanelProps {
  reviewResult: ReviewResult;
  briefEdits: Partial<Record<ChecklistField, string>>;
  checklistState: Partial<Record<ChecklistField, boolean>>;
  onEditField: (field: ChecklistField, value: string) => void;
  onToggleChecklist: (field: ChecklistField) => void;
  onResetToDetected: () => void;
  onNotify: (message: string, tone?: 'success' | 'info' | 'error') => void;
}

function getItemForField(
  items: BriefItem[],
  field: ChecklistField,
): BriefItem | null {
  return items.find((item) => item.field === field) ?? null;
}

function getDetectedBriefValue(item: BriefItem | null): string {
  if (!item || item.status !== 'confirmed') {
    return 'To be confirmed';
  }
  const trimmed = item.value.trim();
  return trimmed.length > 0 ? trimmed : 'To be confirmed';
}

function getEffectiveStatus(item: BriefItem | null): ItemStatus {
  return item?.status ?? 'missing';
}

export function EditableBriefPanel({
  reviewResult,
  briefEdits,
  checklistState,
  onEditField,
  onToggleChecklist,
  onResetToDetected,
  onNotify,
}: EditableBriefPanelProps) {
  const checkedCount = DELIVERABLES_CHECKLIST_FIELDS.reduce((count, field) => {
    const item = getItemForField(reviewResult.items, field);
    const isChecked = checklistState[field] ?? item?.status === 'confirmed';
    return isChecked ? count + 1 : count;
  }, 0);

  const hasBriefEdits = Object.values(briefEdits).some(
    (value) => value !== undefined,
  );
  const hasChecklistDiff = DELIVERABLES_CHECKLIST_FIELDS.some((field) => {
    const stored = checklistState[field];
    if (stored === undefined) {
      return false;
    }
    const item = getItemForField(reviewResult.items, field);
    return stored !== (item?.status === 'confirmed');
  });
  const canReset = hasBriefEdits || hasChecklistDiff;

  const getFieldProvenance = (field: ChecklistField) => {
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
    return {
      item,
      status,
      detectedValue,
      rawOverride,
      hasBriefOverride,
      isUserWritten,
      hideConfirmedBadge,
    };
  };

  const confirmedFieldCount = BRIEF_FIELD_ORDER.filter((field) => {
    const { status, isUserWritten } = getFieldProvenance(field);
    return status === 'confirmed' && !isUserWritten;
  }).length;

  const userWrittenCount = BRIEF_FIELD_ORDER.filter(
    (field) => getFieldProvenance(field).isUserWritten,
  ).length;

  const buildBriefMarkdown = (): string => {
    const lines: string[] = [
      '# Project Scope Brief',
      '',
      'Only quote-verified confirmed facts are pre-filled from the client message. User-written values are marked "Your edit". Unclear or missing items remain "To be confirmed" until verified.',
      '',
      '## Scope Details',
    ];

    for (const field of BRIEF_FIELD_ORDER) {
      const { status, detectedValue, rawOverride, isUserWritten, hideConfirmedBadge } =
        getFieldProvenance(field);
      const statusLabel = STATUS_BADGE_CONFIG[status].label;
      const value =
        rawOverride !== undefined
          ? rawOverride.trim().length > 0
            ? rawOverride.trim()
            : 'To be confirmed'
          : detectedValue;
      const tag = hideConfirmedBadge
        ? 'Your edit'
        : isUserWritten
          ? `${statusLabel} — Your edit`
          : statusLabel;
      lines.push(
        `- **${BRIEF_FIELD_META[field].label}:** ${value} [${tag}]`,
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
  };

  const handleCopyBrief = async () => {
    const ok = await copyTextToClipboard(buildBriefMarkdown());
    if (ok) {
      onNotify('Copied to clipboard!', 'success');
    } else {
      onNotify('Could not copy automatically. Please copy manually.', 'error');
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-5 p-4 sm:p-5">
      {/* Header summary & actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs leading-relaxed text-slate-600">
            Uses <strong className="font-semibold text-[#0F172A]">only confirmed facts</strong>{' '}
            ({confirmedFieldCount} quote-verified
            {userWrittenCount > 0 ? `, ${userWrittenCount} your edit` : ''}). Unclear or missing
            items explicitly stay{' '}
            <strong className="font-semibold text-[#0F172A]">&ldquo;To be confirmed&rdquo;</strong>{' '}
            until you edit them.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onResetToDetected}
            disabled={!canReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Reset to Detected</span>
          </button>

          <button
            type="button"
            onClick={handleCopyBrief}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#1E3A8A]/90"
          >
            <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Copy Brief</span>
          </button>
        </div>
      </div>

      {/* Inline editable brief fields */}
      <div className="space-y-3" aria-label="Draft brief fields">
        {BRIEF_FIELD_ORDER.map((field) => {
          const meta = BRIEF_FIELD_META[field];
          const {
            status,
            detectedValue,
            rawOverride,
            isUserWritten,
            hideConfirmedBadge,
          } = getFieldProvenance(field);
          const badge = STATUS_BADGE_CONFIG[status];
          const BadgeIcon = badge.Icon;
          const displayValue =
            rawOverride !== undefined ? rawOverride : detectedValue;
          const isTbc =
            displayValue.trim().toLowerCase() === 'to be confirmed';
          const inputId = `brief-field-${field}`;
          const hintId = `brief-hint-${field}`;
          const showHint = isUserWritten || status !== 'confirmed';

          return (
            <div
              key={field}
              className="rounded-lg border border-slate-200 bg-[#F8FAFC]/60 p-3"
            >
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor={inputId}
                  className="text-xs font-semibold text-[#0F172A] sm:text-sm"
                >
                  {meta.label}
                </label>

                <div className="flex flex-wrap items-center gap-1.5">
                  {isUserWritten && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#1E3A8A]/25 bg-blue-50 px-2 py-0.5 text-xs font-semibold text-[#1E3A8A]">
                      <PencilLine className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Your edit</span>
                    </span>
                  )}
                  {!hideConfirmedBadge && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${badge.badgeClass}`}
                    >
                      <BadgeIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{badge.label}</span>
                    </span>
                  )}
                </div>
              </div>

              {meta.multiline ? (
                <textarea
                  id={inputId}
                  rows={2}
                  value={displayValue}
                  onChange={(event) => onEditField(field, event.target.value)}
                  placeholder={meta.placeholder}
                  aria-describedby={showHint ? hintId : undefined}
                  className={`w-full resize-y rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm leading-relaxed hover:border-slate-400 ${
                    isTbc ? 'italic text-slate-600' : 'text-[#0F172A]'
                  }`}
                />
              ) : (
                <input
                  id={inputId}
                  type="text"
                  value={displayValue}
                  onChange={(event) => onEditField(field, event.target.value)}
                  placeholder={meta.placeholder}
                  aria-describedby={showHint ? hintId : undefined}
                  className={`w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm hover:border-slate-400 ${
                    isTbc ? 'italic text-slate-600' : 'text-[#0F172A]'
                  }`}
                />
              )}

              {showHint && (
                <p id={hintId} className="mt-1 text-[11px] text-slate-500">
                  {isUserWritten
                    ? 'Your edit — not taken from the client message.'
                    : status === 'unclear'
                      ? 'Detected wording was vague — confirm with client before locking scope.'
                      : 'Not mentioned in original request — marked "To be confirmed".'}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* Fixed 6-item Deliverables Checklist */}
      <section
        aria-labelledby="deliverables-checklist-heading"
        className="rounded-xl border border-slate-200 bg-white p-3.5 sm:p-4"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ClipboardCheck
              className="h-4 w-4 shrink-0 text-[#1E3A8A]"
              aria-hidden="true"
            />
            <h3
              id="deliverables-checklist-heading"
              className="text-sm font-semibold text-[#0F172A]"
            >
              Deliverables Checklist
            </h3>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
            {checkedCount} / {DELIVERABLES_CHECKLIST_FIELDS.length} checked
          </span>
        </div>

        <ul className="space-y-2">
          {DELIVERABLES_CHECKLIST_FIELDS.map((field) => {
            const meta = BRIEF_FIELD_META[field];
            const { item, status, detectedValue, rawOverride, isUserWritten, hideConfirmedBadge } =
              getFieldProvenance(field);
            const badge = STATUS_BADGE_CONFIG[status];
            const BadgeIcon = badge.Icon;
            const isChecked =
              checklistState[field] ?? item?.status === 'confirmed';
            const checkboxId = `checklist-${field}`;
            const currentValue =
              rawOverride !== undefined
                ? rawOverride.trim() || 'To be confirmed'
                : detectedValue;

            return (
              <li
                key={field}
                className={`flex flex-wrap items-start justify-between gap-2 rounded-lg border px-3 py-2.5 transition-colors ${
                  isChecked
                    ? 'border-[#065F46]/25 bg-[#ECFDF5]/40'
                    : 'border-slate-200 bg-[#F8FAFC]/60'
                }`}
              >
                <label
                  htmlFor={checkboxId}
                  className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5"
                >
                  <input
                    id={checkboxId}
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => onToggleChecklist(field)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-[#065F46]"
                  />
                  <span className="min-w-0">
                    <span
                      className={`block text-sm font-medium ${
                        isChecked ? 'text-[#065F46]' : 'text-[#0F172A]'
                      }`}
                    >
                      {meta.label}
                    </span>
                    <span className="block break-words text-xs text-slate-600">
                      {currentValue}
                    </span>
                  </span>
                </label>

                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  {isUserWritten && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#1E3A8A]/25 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-[#1E3A8A]">
                      <PencilLine className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>Your edit</span>
                    </span>
                  )}
                  {!hideConfirmedBadge && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badge.badgeClass}`}
                    >
                      <BadgeIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>{badge.label}</span>
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
