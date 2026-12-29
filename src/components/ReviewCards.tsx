import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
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
import { hasVerifiedQuote, isUnquotedManualEdit } from '../utils/override';

const STATUS_ORDER: readonly ItemStatus[] = ['confirmed', 'unclear', 'missing'];

const STATUS_CONFIG: Record<
  ItemStatus,
  {
    label: string;
    badgeClass: string;
    activeOptionClass: string;
    cardBorderClass: string;
    Icon: typeof CheckCircle2;
  }
> = {
  confirmed: {
    label: 'Confirmed',
    badgeClass: 'border-[#065F46]/25 bg-[#ECFDF5] text-[#065F46]',
    activeOptionClass:
      'border-[#065F46] bg-[#ECFDF5] text-[#065F46] ring-1 ring-[#065F46]',
    cardBorderClass: 'border-[#065F46]/25',
    Icon: CheckCircle2,
  },
  unclear: {
    label: 'Unclear',
    badgeClass: 'border-[#92400E]/25 bg-[#FFFBEB] text-[#92400E]',
    activeOptionClass:
      'border-[#92400E] bg-[#FFFBEB] text-[#92400E] ring-1 ring-[#92400E]',
    cardBorderClass: 'border-[#92400E]/25',
    Icon: HelpCircle,
  },
  missing: {
    label: 'Missing',
    badgeClass: 'border-[#991B1B]/25 bg-[#FEF2F2] text-[#991B1B]',
    activeOptionClass:
      'border-[#991B1B] bg-[#FEF2F2] text-[#991B1B] ring-1 ring-[#991B1B]',
    cardBorderClass: 'border-[#991B1B]/20',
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
}

function isMissingPlaceholderValue(value: string): boolean {
  return value === 'To be confirmed' || value === 'Not specified';
}

export function ReviewCards({
  reviewResult,
  activeItemId,
  onSelectItem,
  onUpdateItem,
}: ReviewCardsProps) {
  const [showRejectedQuotes, setShowRejectedQuotes] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [draftStatus, setDraftStatus] = useState<ItemStatus>('missing');
  const [draftValue, setDraftValue] = useState('');

  const sortedItems = [...reviewResult.items].sort(
    (a, b) => a.priority - b.priority,
  );

  const counts = sortedItems.reduce(
    (acc, item) => {
      if (item.status === 'confirmed' && isUnquotedManualEdit(item, reviewResult.originalText)) {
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

  const strippedCount = reviewResult.strippedHeaderCount ?? 0;
  const rejectedQuotes = reviewResult.rejectedQuotes ?? [];
  const rejectedCount = rejectedQuotes.length;

  return (
    <div className="flex flex-col gap-4 p-4 sm:p-5">
      {/* Summary strip (WCAG 2.2 SC 1.4.1: icon + label + color) */}
      <div
        className="flex flex-wrap items-center gap-2"
        aria-label="Scope review summary"
      >
        {STATUS_ORDER.map((status) => {
          const config = STATUS_CONFIG[status];
          const Icon = config.Icon;
          return (
            <span
              key={status}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${config.badgeClass}`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {config.label}: {counts[status]}
              </span>
            </span>
          );
        })}
        {counts.yourEdit > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#1E3A8A]/25 bg-blue-50 px-3 py-1 text-xs font-semibold text-[#1E3A8A]">
            <PencilLine className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Your edit: {counts.yourEdit}</span>
          </span>
        )}
      </div>

      {/* Stripped forwarded email headers notice */}
      {strippedCount > 0 && (
        <div
          role="note"
          className="flex items-start gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-slate-700"
        >
          <Mail
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1E3A8A]"
            aria-hidden="true"
          />
          <span>
            Stripped {strippedCount} forwarded email header{' '}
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
            className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#92400E] hover:bg-amber-100/60"
          >
            <span className="inline-flex items-center gap-1.5">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                Proof Lock blocked {rejectedCount} unsupported{' '}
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
              className="space-y-1 border-t border-[#92400E]/15 px-3 py-2 text-xs text-[#92400E]"
            >
              {rejectedQuotes.map((quote, index) => (
                <li
                  key={`${index}-${quote.slice(0, 16)}`}
                  className="break-words rounded bg-white/70 px-2 py-1"
                >
                  &ldquo;{quote}&rdquo;
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Review cards list */}
      <ul className="space-y-3" aria-label="Scope review items">
        {sortedItems.map((item) => {
          const config = STATUS_CONFIG[item.status];
          const Icon = config.Icon;
          const verifiedQuote = hasVerifiedQuote(
            item,
            reviewResult.originalText,
          );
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
          const inputId = `tag-value-${item.id}`;
          const statusGroupLabelId = `tag-status-label-${item.id}`;

          const cardBody = (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-[#0F172A]">
                    {item.label}
                  </span>
                  {item.userEdited && !isUnquotedEdit && (
                    <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[11px] font-medium text-[#1E3A8A]">
                      Edited
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {isUnquotedEdit && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#1E3A8A]/25 bg-blue-50 px-2 py-0.5 text-xs font-semibold text-[#1E3A8A]">
                      <PencilLine className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Your edit</span>
                    </span>
                  )}
                  {!showYourEditInsteadOfBadge && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${config.badgeClass}`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{config.label}</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
                <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Value:
                </span>
                <span
                  className={
                    item.status === 'missing' &&
                    isMissingPlaceholderValue(item.value)
                      ? 'italic text-slate-500'
                      : 'font-medium text-[#0F172A]'
                  }
                >
                  {item.value}
                </span>
              </div>

              {verifiedQuote && (
                <div className="mt-2 flex items-start gap-1.5 rounded-md bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#0F172A]">
                  <Quote
                    className="mt-0.5 h-3 w-3 shrink-0 text-slate-500"
                    aria-hidden="true"
                  />
                  <span className="break-words font-medium">
                    &ldquo;{item.quote}&rdquo;
                  </span>
                </div>
              )}

              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                {item.reason}
              </p>

              {isHighlightable && (
                <p className="mt-1.5 text-[11px] font-medium text-[#1E3A8A]">
                  {isActive
                    ? 'Highlighted in Original Request'
                    : 'Click to highlight verbatim source'}
                </p>
              )}
            </>
          );

          return (
            <li
              key={item.id}
              className={`rounded-lg border bg-white transition-colors ${
                isActive
                  ? 'border-[#1E3A8A] bg-blue-50/30 ring-1 ring-[#1E3A8A]'
                  : showYourEditInsteadOfBadge
                    ? 'border-[#1E3A8A]/25'
                    : config.cardBorderClass
              }`}
            >
              {isHighlightable ? (
                <button
                  type="button"
                  onClick={() => onSelectItem(item.id)}
                  aria-pressed={isActive}
                  aria-label={`${item.label} (${config.label}). Highlight quote "${item.quote}" in original request`}
                  className="block w-full rounded-t-lg p-3.5 text-left transition-colors hover:bg-slate-50/80"
                >
                  {cardBody}
                </button>
              ) : (
                <div className="p-3.5">{cardBody}</div>
              )}

              <div className="border-t border-slate-100 px-3.5 py-2">
                {!isEditing ? (
                  <div className="flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => openEditor(item)}
                      aria-label={`${item.status === 'missing' ? 'Add' : 'Edit'} tag for ${item.label}`}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50"
                    >
                      {item.status === 'missing' ? (
                        <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      ) : (
                        <Pencil
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span>Add / Edit Tag</span>
                    </button>
                  </div>
                ) : (
                  <form
                    onSubmit={(event) => handleSave(event, item)}
                    className="space-y-3 py-1"
                    aria-label={`Edit tag for ${item.label}`}
                  >
                    <fieldset>
                      <legend
                        id={statusGroupLabelId}
                        className="mb-1.5 text-xs font-semibold text-[#0F172A]"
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
                              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#1E3A8A] ${
                                selected
                                  ? optionConfig.activeOptionClass
                                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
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
                              <OptionIcon
                                className="h-3.5 w-3.5 shrink-0"
                                aria-hidden="true"
                              />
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
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-[#0F172A] placeholder:text-slate-400 hover:border-slate-400"
                      />
                    </div>

                    {!verifiedQuote && draftStatus !== 'missing' && (
                      <p className="text-[11px] text-slate-500">
                        Manual override — no verbatim quote attached to this
                        item.
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={closeEditor}
                        className="rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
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
                        className="rounded-md bg-[#1E3A8A] px-3 py-1 text-xs font-semibold text-white hover:bg-[#1E3A8A]/90 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
                      >
                        Save Tag
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
