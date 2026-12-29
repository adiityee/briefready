import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Mail,
  Pencil,
  PencilLine,
  Plus,
  Quote,
  ShieldAlert,
} from 'lucide-react';
import type { BriefItem, ItemStatus, ReviewResult } from '../types/brief';
import { DELIVERABLES_CHECKLIST_FIELDS } from '../utils/briefHelpers';
import { hasVerifiedQuote, isUnquotedManualEdit } from '../utils/override';

const STATUS_ORDER: readonly ItemStatus[] = ['confirmed', 'unclear', 'missing'];

const STATUS_CONFIG: Record<
  ItemStatus,
  {
    label: string;
    badgeClass: string;
    activeOptionClass: string;
    cardBorderClass: string;
    activeCardRingClass: string;
    barClass: string;
    Icon: typeof Check;
  }
> = {
  confirmed: {
    label: 'Confirmed',
    badgeClass: 'border-[#065F46]/25 bg-[#ECFDF5] text-[#065F46]',
    activeOptionClass:
      'border-[#065F46] bg-[#ECFDF5] text-[#065F46] ring-1 ring-[#065F46]',
    cardBorderClass: 'border-[#E2E8F0]',
    activeCardRingClass: 'border-[#065F46] ring-2 ring-[#065F46]',
    barClass: 'bg-[#065F46]',
    Icon: Check,
  },
  unclear: {
    label: 'Unclear',
    badgeClass: 'border-[#92400E]/25 bg-[#FFFBEB] text-[#92400E]',
    activeOptionClass:
      'border-[#92400E] bg-[#FFFBEB] text-[#92400E] ring-1 ring-[#92400E]',
    cardBorderClass: 'border-[#92400E]/30',
    activeCardRingClass: 'border-[#92400E] ring-2 ring-[#92400E]',
    barClass: 'bg-[#92400E]',
    Icon: HelpCircle,
  },
  missing: {
    label: 'Missing',
    badgeClass: 'border-[#991B1B]/25 bg-[#FEF2F2] text-[#991B1B]',
    activeOptionClass:
      'border-[#991B1B] bg-[#FEF2F2] text-[#991B1B] ring-1 ring-[#991B1B]',
    cardBorderClass: 'border-[#E2E8F0]',
    activeCardRingClass: 'border-[#991B1B] ring-2 ring-[#991B1B]',
    barClass: 'bg-[#991B1B]',
    Icon: AlertCircle,
  },
};

export interface TagOverrideUpdate {
  status: ItemStatus;
  value: string;
}

interface ReviewCardsProps {
  reviewResult: ReviewResult;
  activeItemId: string | null;
  onSelectItem: (itemId: string) => void;
  onUpdateItem: (itemId: string, update: TagOverrideUpdate) => void;
  cardFocusTrigger?: number;
}

function isMissingPlaceholderValue(value: string): boolean {
  return value === 'To be confirmed' || value === 'Not specified';
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function ReviewCards({
  reviewResult,
  activeItemId,
  onSelectItem,
  onUpdateItem,
  cardFocusTrigger = 0,
}: ReviewCardsProps) {
  const [showRejectedQuotes, setShowRejectedQuotes] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [draftStatus, setDraftStatus] = useState<ItemStatus>('missing');
  const [draftValue, setDraftValue] = useState('');
  const cardButtonRefs = useRef<Partial<Record<string, HTMLButtonElement | null>>>(
    {},
  );

  useEffect(() => {
    if (!activeItemId || cardFocusTrigger === 0) {
      return;
    }
    const target = cardButtonRefs.current[activeItemId];
    if (!target) {
      return;
    }
    if (typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'nearest',
      });
    }
    if (typeof target.focus === 'function') {
      target.focus({ preventScroll: true });
    }
  }, [activeItemId, cardFocusTrigger]);

  const sortedItems = [...reviewResult.items].sort(
    (a, b) => a.priority - b.priority,
  );

  const unclearItems = sortedItems.filter((item) => item.status === 'unclear');
  const confirmedItems = sortedItems.filter(
    (item) => item.status === 'confirmed',
  );
  const missingItems = sortedItems.filter((item) => item.status === 'missing');

  const checklistCounts = DELIVERABLES_CHECKLIST_FIELDS.reduce(
    (acc, field) => {
      const item = sortedItems.find((entry) => entry.field === field);
      const status: ItemStatus = item?.status ?? 'missing';
      acc[status] += 1;
      return acc;
    },
    { confirmed: 0, unclear: 0, missing: 0 },
  );
  const openChecklistCount = checklistCounts.unclear + checklistCounts.missing;
  const totalChecklistCount = DELIVERABLES_CHECKLIST_FIELDS.length;

  const counts = sortedItems.reduce(
    (acc, item) => {
      if (
        item.status === 'confirmed' &&
        isUnquotedManualEdit(item, reviewResult.originalText)
      ) {
        acc.yourEdit += 1;
      } else {
        acc[item.status] += 1;
      }
      return acc;
    },
    { confirmed: 0, unclear: 0, missing: 0, yourEdit: 0 },
  );

  const openEditor = (item: BriefItem) => {
    setEditingItemId(item.id);
    setDraftStatus(item.status);
    setDraftValue(
      item.status === 'missing' && isMissingPlaceholderValue(item.value)
        ? ''
        : item.value,
    );
  };

  const closeEditor = () => {
    setEditingItemId(null);
    setDraftValue('');
  };

  const handleSave = (event: React.FormEvent, item: BriefItem) => {
    event.preventDefault();
    const trimmed = draftValue.trim();
    const nextValue =
      trimmed.length > 0
        ? trimmed
        : draftStatus === 'missing'
          ? 'To be confirmed'
          : item.value;

    onUpdateItem(item.id, {
      status: draftStatus,
      value: nextValue,
    });
    closeEditor();
  };

  const handleEditorKeyDown = (event: React.KeyboardEvent<HTMLFormElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      closeEditor();
    }
  };

  const strippedCount = reviewResult.strippedHeaderCount ?? 0;
  const rejectedQuotes = reviewResult.rejectedQuotes ?? [];
  const rejectedCount = rejectedQuotes.length;

  const renderInlineEditor = (item: BriefItem) => {
    const inputId = `tag-value-${item.id}`;
    const statusGroupLabelId = `tag-status-label-${item.id}`;
    const verifiedQuote = hasVerifiedQuote(item, reviewResult.originalText);

    return (
      <form
        onSubmit={(event) => handleSave(event, item)}
        onKeyDown={handleEditorKeyDown}
        className="space-y-3 border-t border-[#E2E8F0] bg-[#F8FAFC] p-3"
        aria-label={`Edit tag for ${item.label}`}
      >
        <fieldset>
          <legend
            id={statusGroupLabelId}
            className="mb-2 text-xs font-semibold text-[#0F172A]"
          >
            Status
          </legend>
          <div className="flex flex-wrap gap-2">
            {STATUS_ORDER.map((statusOption) => {
              const optionConfig = STATUS_CONFIG[statusOption];
              const OptionIcon = optionConfig.Icon;
              const selected = draftStatus === statusOption;
              return (
                <label
                  key={statusOption}
                  className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1 rounded-md border px-2 text-xs font-medium transition-colors duration-150 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#1E3A8A] sm:min-h-[32px] ${
                    selected
                      ? optionConfig.activeOptionClass
                      : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F1F5F9]'
                  }`}
                >
                  <input
                    type="radio"
                    name={`status-${item.id}`}
                    value={statusOption}
                    checked={selected}
                    onChange={() => setDraftStatus(statusOption)}
                    className="sr-only"
                  />
                  <OptionIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{optionConfig.label}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div>
          <label
            htmlFor={inputId}
            className="mb-1 block text-xs font-semibold text-[#0F172A]"
          >
            Extracted value
          </label>
          <input
            id={inputId}
            type="text"
            value={draftValue}
            onChange={(event) => setDraftValue(event.target.value)}
            placeholder={
              draftStatus === 'missing'
                ? 'To be confirmed'
                : `Enter ${item.label.toLowerCase()} detail...`
            }
            className="min-h-[44px] w-full rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] placeholder:text-[#475569] transition-colors duration-150 hover:border-[#475569] sm:min-h-[36px]"
          />
        </div>

        {!verifiedQuote && draftStatus !== 'missing' && (
          <p className="text-xs text-[#475569]">
            Manual override — no verbatim quote attached. Marked as Your edit.
          </p>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={closeEditor}
            className="min-h-[44px] rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-medium text-[#0F172A] transition-colors duration-150 hover:bg-[#F1F5F9] sm:min-h-[32px]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={
              draftStatus !== 'missing' &&
              draftValue.trim().length === 0 &&
              isMissingPlaceholderValue(item.value)
            }
            className="min-h-[44px] rounded-lg bg-[#1E3A8A] px-3 text-xs font-semibold text-white transition-colors duration-150 hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:bg-[#E2E8F0] disabled:text-[#475569] sm:min-h-[32px]"
          >
            Save Tag
          </button>
        </div>
      </form>
    );
  };

  const renderDetailCard = (item: BriefItem) => {
    const config = STATUS_CONFIG[item.status];
    const Icon = config.Icon;
    const verifiedQuote = hasVerifiedQuote(item, reviewResult.originalText);
    const isUnquotedEdit = isUnquotedManualEdit(
      item,
      reviewResult.originalText,
    );
    const showYourEditInsteadOfBadge =
      isUnquotedEdit && item.status === 'confirmed';
    const isHighlightable =
      verifiedQuote &&
      (item.status === 'confirmed' || item.status === 'unclear');
    const isActive = activeItemId === item.id && isHighlightable;
    const isEditing = editingItemId === item.id;

    const cardBody = (
      <>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-[#0F172A]">
              {item.label}
            </span>
            {item.userEdited && !isUnquotedEdit && (
              <span className="rounded-md border border-[#1E3A8A]/25 bg-blue-50 px-2 py-0.5 text-xs font-medium text-[#1E3A8A]">
                Edited
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isUnquotedEdit && (
              <span className="inline-flex items-center gap-1 rounded-md border border-[#1E3A8A]/25 bg-blue-50 px-2 py-0.5 text-xs font-semibold text-[#1E3A8A]">
                <PencilLine className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Your edit</span>
              </span>
            )}
            {!showYourEditInsteadOfBadge && (
              <span
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold ${config.badgeClass}`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{config.label}</span>
              </span>
            )}
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
          <span className="font-medium text-[#0F172A]">{item.value}</span>
        </div>

        {verifiedQuote && (
          <div className="mt-2 flex items-start gap-2 rounded-lg border border-[#E2E8F0] bg-[#F1F5F9] px-3 py-2 text-xs text-[#0F172A]">
            <Quote
              className="mt-0.5 h-3 w-3 shrink-0 text-[#475569]"
              aria-hidden="true"
            />
            <span className="break-words">&ldquo;{item.quote}&rdquo;</span>
          </div>
        )}

        <p className="mt-2 text-xs leading-relaxed text-[#475569]">
          {item.reason}
        </p>
      </>
    );

    return (
      <li
        key={item.id}
        className={`overflow-hidden rounded-lg border bg-white transition-colors duration-150 ${
          isActive
            ? config.activeCardRingClass
            : showYourEditInsteadOfBadge
              ? 'border-[#1E3A8A]/30'
              : config.cardBorderClass
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-stretch">
          {isHighlightable ? (
            <button
              ref={(el) => {
                cardButtonRefs.current[item.id] = el;
              }}
              type="button"
              onClick={() => onSelectItem(item.id)}
              aria-pressed={isActive}
              aria-label={`${item.label} (${config.label}). Highlight quote "${item.quote}" in original request`}
              className="block min-w-0 flex-1 p-3 text-left transition-colors duration-150 hover:bg-[#F8FAFC]"
            >
              {cardBody}
            </button>
          ) : (
            <div className="min-w-0 flex-1 p-3">{cardBody}</div>
          )}

          {!isEditing && (
            <div className="flex shrink-0 items-center justify-end border-t border-[#E2E8F0] px-3 py-2 sm:items-start sm:border-l sm:border-t-0 sm:py-3">
              <button
                type="button"
                onClick={() => openEditor(item)}
                aria-label={`Edit tag for ${item.label}`}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2 text-xs font-medium text-[#0F172A] transition-colors duration-150 hover:bg-[#F1F5F9] sm:min-h-[32px]"
              >
                <Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Edit</span>
              </button>
            </div>
          )}
        </div>

        {isEditing && renderInlineEditor(item)}
      </li>
    );
  };

  const renderMissingRow = (item: BriefItem) => {
    const config = STATUS_CONFIG.missing;
    const Icon = config.Icon;
    const isEditing = editingItemId === item.id;

    return (
      <li
        key={item.id}
        className="overflow-hidden rounded-lg border border-[#E2E8F0] bg-white transition-colors duration-150"
      >
        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#991B1B]/25 bg-[#FEF2F2] px-2 py-0.5 text-xs font-semibold text-[#991B1B]">
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{config.label}</span>
            </span>
            <span className="truncate text-sm font-medium text-[#0F172A]">
              {item.label}
            </span>
          </div>

          {!isEditing && (
            <button
              type="button"
              onClick={() => openEditor(item)}
              aria-label={`Add detail for ${item.label}`}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-medium text-[#0F172A] transition-colors duration-150 hover:bg-[#F1F5F9] sm:min-h-[32px]"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Add</span>
            </button>
          )}
        </div>

        {isEditing && renderInlineEditor(item)}
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-4 p-5">
      {/* Readiness summary: open checklist count + 3-part horizontal bar */}
      <div
        className="flex flex-col gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3"
        aria-label="Scope review summary"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-sm font-semibold text-[#0F172A]">
            <span className="font-mono">{openChecklistCount}</span> of{' '}
            <span className="font-mono">{totalChecklistCount}</span> checklist
            items still open
          </p>
          <span className="font-mono text-xs text-[#475569]">
            {checklistCounts.confirmed} confirmed · {checklistCounts.unclear}{' '}
            unclear · {checklistCounts.missing} missing
          </span>
        </div>

        <div
          role="img"
          aria-label={`Checklist breakdown: ${checklistCounts.confirmed} confirmed, ${checklistCounts.unclear} unclear, ${checklistCounts.missing} missing out of ${totalChecklistCount} checklist items`}
          className="flex h-2 w-full overflow-hidden rounded-md bg-[#E2E8F0]"
        >
          {STATUS_ORDER.map((status) => {
            const count = checklistCounts[status];
            if (count === 0) {
              return null;
            }
            return (
              <span
                key={status}
                style={{ width: `${(count / totalChecklistCount) * 100}%` }}
                className={`${STATUS_CONFIG[status].barClass} transition-all duration-150`}
              />
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {STATUS_ORDER.map((status) => {
            const config = STATUS_CONFIG[status];
            const Icon = config.Icon;
            return (
              <span
                key={status}
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold ${config.badgeClass}`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {config.label}:{' '}
                  <span className="font-mono">{counts[status]}</span>
                </span>
              </span>
            );
          })}
          {counts.yourEdit > 0 && (
            <span className="inline-flex items-center gap-1 rounded-md border border-[#1E3A8A]/25 bg-blue-50 px-2 py-0.5 text-xs font-semibold text-[#1E3A8A]">
              <PencilLine className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                Your edit: <span className="font-mono">{counts.yourEdit}</span>
              </span>
            </span>
          )}
        </div>
      </div>

      {/* Stripped forwarded email headers notice */}
      {strippedCount > 0 && (
        <div
          role="note"
          className="flex items-start gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#475569]"
        >
          <Mail
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1E3A8A]"
            aria-hidden="true"
          />
          <span>
            Stripped <span className="font-mono">{strippedCount}</span>{' '}
            forwarded email header{' '}
            {strippedCount === 1 ? 'line' : 'lines'} before scanning
          </span>
        </div>
      )}

      {/* Proof Lock rejected quotes collapsible notice */}
      {rejectedCount > 0 && (
        <div className="rounded-lg border border-[#92400E]/25 bg-[#FFFBEB]">
          <button
            type="button"
            onClick={() => setShowRejectedQuotes((prev) => !prev)}
            aria-expanded={showRejectedQuotes}
            aria-controls="rejected-quotes-list"
            className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#92400E] transition-colors duration-150 hover:bg-[#FEF3C7] sm:min-h-[36px]"
          >
            <span className="inline-flex items-center gap-2">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                Proof Lock blocked{' '}
                <span className="font-mono">{rejectedCount}</span> unsupported{' '}
                {rejectedCount === 1 ? 'quote' : 'quotes'} → marked Missing
              </span>
            </span>
            {showRejectedQuotes ? (
              <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
          </button>
          {showRejectedQuotes && (
            <ul
              id="rejected-quotes-list"
              className="space-y-2 border-t border-[#92400E]/15 px-3 py-2 text-xs text-[#92400E]"
            >
              {rejectedQuotes.map((quote, index) => (
                <li
                  key={`${index}-${quote.slice(0, 16)}`}
                  className="break-words rounded-md bg-white px-2 py-1"
                >
                  &ldquo;{quote}&rdquo;
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Hierarchy: Unclear cards first, Confirmed cards next, Missing compact rows last */}
      {unclearItems.length > 0 && (
        <section aria-labelledby="unclear-group-heading" className="space-y-2">
          <h3
            id="unclear-group-heading"
            className="text-xs font-semibold uppercase tracking-wide text-[#92400E]"
          >
            Unclear ({unclearItems.length})
          </h3>
          <ul className="space-y-2">{unclearItems.map(renderDetailCard)}</ul>
        </section>
      )}

      {confirmedItems.length > 0 && (
        <section aria-labelledby="confirmed-group-heading" className="space-y-2">
          <h3
            id="confirmed-group-heading"
            className="text-xs font-semibold uppercase tracking-wide text-[#065F46]"
          >
            Confirmed ({confirmedItems.length})
          </h3>
          <ul className="space-y-2">{confirmedItems.map(renderDetailCard)}</ul>
        </section>
      )}

      {missingItems.length > 0 && (
        <section aria-labelledby="missing-group-heading" className="space-y-2">
          <h3
            id="missing-group-heading"
            className="text-xs font-semibold uppercase tracking-wide text-[#991B1B]"
          >
            Missing ({missingItems.length})
          </h3>
          <ul className="space-y-2">{missingItems.map(renderMissingRow)}</ul>
        </section>
      )}
    </div>
  );
}
