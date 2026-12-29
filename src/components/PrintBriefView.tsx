import {
  AlertCircle,
  Check,
  CheckSquare,
  HelpCircle,
  PencilLine,
  Square,
} from 'lucide-react';
import { formatClientMessage } from '../data/questionTemplates';
import type { ChecklistField, ItemStatus, ReviewResult } from '../types/brief';
import {
  BRIEF_FIELD_META,
  DELIVERABLES_CHECKLIST_FIELDS,
  type EditableQuestion,
} from '../utils/briefHelpers';
import {
  BRIEF_FIELD_ORDER,
  STATUS_LABEL,
  getFieldProvenance,
  getItemForField,
  getSelectedQuestions,
} from '../utils/exportBrief';

const STATUS_STYLE: Record<
  ItemStatus,
  {
    badgeClass: string;
    Icon: typeof Check;
  }
> = {
  confirmed: {
    badgeClass: 'border-[#065F46]/30 bg-[#ECFDF5] text-[#065F46]',
    Icon: Check,
  },
  unclear: {
    badgeClass: 'border-[#92400E]/30 bg-[#FFFBEB] text-[#92400E]',
    Icon: HelpCircle,
  },
  missing: {
    badgeClass: 'border-[#991B1B]/30 bg-[#FEF2F2] text-[#991B1B]',
    Icon: AlertCircle,
  },
};

export interface PrintBriefViewProps {
  reviewResult: ReviewResult;
  briefEdits: Partial<Record<ChecklistField, string>>;
  checklistState: Partial<Record<ChecklistField, boolean>>;
  questions: readonly EditableQuestion[];
  deliverable?: string;
}

export function PrintBriefView({
  reviewResult,
  briefEdits,
  checklistState,
  questions,
  deliverable,
}: PrintBriefViewProps) {
  const selectedQuestions = getSelectedQuestions(questions);
  const confirmedCount = BRIEF_FIELD_ORDER.filter((field) => {
    const { status, isUserWritten } = getFieldProvenance(
      reviewResult,
      briefEdits,
      field,
    );
    return status === 'confirmed' && !isUserWritten;
  }).length;
  const userEditCount = BRIEF_FIELD_ORDER.filter(
    (field) =>
      getFieldProvenance(reviewResult, briefEdits, field).isUserWritten,
  ).length;
  const checkedCount = DELIVERABLES_CHECKLIST_FIELDS.reduce((count, field) => {
    const item = getItemForField(reviewResult.items, field);
    const isChecked = checklistState[field] ?? item?.status === 'confirmed';
    return isChecked ? count + 1 : count;
  }, 0);

  const clientMessage =
    selectedQuestions.length > 0
      ? formatClientMessage(
          selectedQuestions.map((question) => question.text),
          deliverable,
        )
      : '';

  return (
    <article className="print-only" aria-label="Printable Project Scope Brief">
      <header className="print-section border-b border-[#0F172A] pb-3">
        <h1 className="text-xl font-bold text-[#0F172A]">
          BriefReady &mdash; Project Scope Brief
        </h1>
        <p className="mt-1 text-xs text-[#475569]">
          Proof Lock &middot; Local-First &middot; {confirmedCount}{' '}
          quote-verified confirmed
          {userEditCount > 0 ? `, ${userEditCount} your edit` : ''},{' '}
          {checkedCount}/{DELIVERABLES_CHECKLIST_FIELDS.length} checklist items
          checked, {selectedQuestions.length} open{' '}
          {selectedQuestions.length === 1 ? 'question' : 'questions'}.
        </p>
        <p className="mt-1 text-xs text-[#475569]">
          Only quote-verified confirmed facts are pre-filled from the client
          message. User-written values are marked &ldquo;Your edit&rdquo;.
          Unclear or missing items remain &ldquo;To be confirmed&rdquo;.
        </p>
      </header>

      <section className="mt-5">
        <h2 className="print-heading mb-2 text-base font-bold text-[#0F172A]">
          Draft Brief
        </h2>
        <dl className="space-y-2">
          {BRIEF_FIELD_ORDER.map((field) => {
            const meta = BRIEF_FIELD_META[field];
            const { status, displayValue, isUserWritten, hideConfirmedBadge } =
              getFieldProvenance(reviewResult, briefEdits, field);
            const badge = STATUS_STYLE[status];
            const BadgeIcon = badge.Icon;
            const isTbc = displayValue.trim().toLowerCase() === 'to be confirmed';

            return (
              <div
                key={field}
                className="print-card rounded-lg border border-[#CBD5E1] bg-white px-3 py-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <dt className="text-xs font-bold text-[#0F172A]">
                    {meta.label}
                  </dt>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {isUserWritten && (
                      <span className="inline-flex items-center gap-1 rounded border border-[#1E3A8A]/30 bg-blue-50 px-1.5 py-0.5 text-[11px] font-semibold text-[#1E3A8A]">
                        <PencilLine
                          className="h-3 w-3 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Your edit</span>
                      </span>
                    )}
                    {!hideConfirmedBadge && (
                      <span
                        className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-semibold ${badge.badgeClass}`}
                      >
                        <BadgeIcon
                          className="h-3 w-3 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{STATUS_LABEL[status]}</span>
                      </span>
                    )}
                  </div>
                </div>
                <dd
                  className={`mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed ${
                    isTbc ? 'italic text-[#475569]' : 'text-[#0F172A]'
                  }`}
                >
                  {displayValue}
                </dd>
              </div>
            );
          })}
        </dl>
      </section>

      <section className="mt-6">
        <div className="print-heading mb-2 flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#0F172A]">
            Deliverables Checklist
          </h2>
          <span className="font-mono text-xs font-semibold text-[#475569]">
            {checkedCount} / {DELIVERABLES_CHECKLIST_FIELDS.length}
          </span>
        </div>
        <ul className="space-y-1.5">
          {DELIVERABLES_CHECKLIST_FIELDS.map((field) => {
            const meta = BRIEF_FIELD_META[field];
            const {
              item,
              status,
              displayValue,
              isUserWritten,
              hideConfirmedBadge,
            } = getFieldProvenance(reviewResult, briefEdits, field);
            const badge = STATUS_STYLE[status];
            const BadgeIcon = badge.Icon;
            const isChecked =
              checklistState[field] ?? item?.status === 'confirmed';

            return (
              <li
                key={field}
                className="print-card flex items-start justify-between gap-3 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2"
              >
                <div className="flex min-w-0 flex-1 items-start gap-2">
                  {isChecked ? (
                    <CheckSquare
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#065F46]"
                      aria-hidden="true"
                    />
                  ) : (
                    <Square
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#475569]"
                      aria-hidden="true"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0F172A]">
                      {meta.label}
                    </p>
                    <p className="whitespace-pre-wrap break-words text-xs text-[#475569]">
                      {displayValue}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  {isUserWritten && (
                    <span className="inline-flex items-center gap-1 rounded border border-[#1E3A8A]/30 bg-blue-50 px-1.5 py-0.5 text-[11px] font-semibold text-[#1E3A8A]">
                      <PencilLine
                        className="h-3 w-3 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Your edit</span>
                    </span>
                  )}
                  {!hideConfirmedBadge && (
                    <span
                      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-semibold ${badge.badgeClass}`}
                    >
                      <BadgeIcon
                        className="h-3 w-3 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{STATUS_LABEL[status]}</span>
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-6">
        <div className="print-heading mb-2 flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#0F172A]">
            Open Client Questions
          </h2>
          <span className="font-mono text-xs font-semibold text-[#475569]">
            {selectedQuestions.length} selected
          </span>
        </div>

        {selectedQuestions.length === 0 ? (
          <p className="print-card rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs italic text-[#475569]">
            No open client questions selected.
          </p>
        ) : (
          <div className="space-y-4">
            <ol className="space-y-2">
              {selectedQuestions.map((question, index) => {
                const badge = STATUS_STYLE[question.status];
                const BadgeIcon = badge.Icon;

                return (
                  <li
                    key={question.id}
                    className="print-card rounded-lg border border-[#CBD5E1] bg-white px-3 py-2"
                  >
                    <div className="mb-1 flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs font-bold text-[#0F172A]">
                        #{index + 1}
                      </span>
                      <span className="rounded border border-[#CBD5E1] bg-[#F1F5F9] px-1.5 py-0.5 text-[11px] font-semibold text-[#0F172A]">
                        {question.category}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-semibold ${badge.badgeClass}`}
                      >
                        <BadgeIcon
                          className="h-3 w-3 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{STATUS_LABEL[question.status]}</span>
                      </span>
                    </div>
                    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-[#0F172A]">
                      {question.text.trim()}
                    </p>
                  </li>
                );
              })}
            </ol>

            <div className="print-card rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] p-3">
              <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-[#475569]">
                Ready-to-Send Client Message
              </h3>
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-[#0F172A]">
                {clientMessage}
              </p>
            </div>
          </div>
        )}
      </section>
    </article>
  );
}
