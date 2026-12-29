import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  FileText,
  PencilLine,
  SearchCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { SAMPLE_REQUESTS } from '../data/samples';
import { MAX_INPUT_CHARS } from '../engine/analyzeRequest';
import type { BriefItem, ItemStatus } from '../types/brief';
import { segmentSpans } from '../utils/spans';

interface OriginalRequestPanelProps {
  mode: 'input' | 'reviewed';
  rawText: string;
  originalText: string;
  items: readonly BriefItem[];
  onRawTextChange: (value: string) => void;
  onLoadSample: (sampleText: string, sampleLabel?: string) => void;
  onReview: () => void;
  onEditRequest: () => void;
  activeItemId: string | null;
  onSelectFromMark: (itemId: string) => void;
  onClearHighlight: () => void;
  markFocusTrigger?: number;
}

const MARK_BASE_STYLES: Record<Exclude<ItemStatus, 'missing'>, string> = {
  confirmed:
    'bg-[#ECFDF5] text-[#065F46] underline decoration-[#065F46] decoration-solid decoration-2 underline-offset-2 hover:bg-[#D1FAE5]',
  unclear:
    'bg-[#FFFBEB] text-[#92400E] underline decoration-[#92400E] decoration-dashed decoration-2 underline-offset-2 hover:bg-[#FEF3C7]',
};

const MARK_ACTIVE_RING: Record<Exclude<ItemStatus, 'missing'>, string> = {
  confirmed: 'ring-2 ring-[#065F46] ring-offset-1',
  unclear: 'ring-2 ring-[#92400E] ring-offset-1',
};

const STATUS_LABEL: Record<ItemStatus, string> = {
  confirmed: 'Confirmed',
  unclear: 'Unclear',
  missing: 'Missing',
};

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function OriginalRequestPanel({
  mode,
  rawText,
  originalText,
  items,
  onRawTextChange,
  onLoadSample,
  onReview,
  onEditRequest,
  activeItemId,
  onSelectFromMark,
  onClearHighlight,
  markFocusTrigger = 0,
}: OriginalRequestPanelProps) {
  const activeMarkRef = useRef<HTMLButtonElement | null>(null);
  const [selectedSampleId, setSelectedSampleId] = useState<string>(
    SAMPLE_REQUESTS[0]?.id ?? '',
  );

  const canReview = rawText.trim().length > 0;
  const exceedsMaxChars = rawText.length > MAX_INPUT_CHARS;
  const maxCharsLabel = MAX_INPUT_CHARS.toLocaleString('en-US');
  const selectedSample =
    SAMPLE_REQUESTS.find((sample) => sample.id === selectedSampleId) ??
    SAMPLE_REQUESTS[0];

  const itemsById = useMemo(() => {
    const map = new Map<string, BriefItem>();
    for (const item of items) {
      map.set(item.id, item);
    }
    return map;
  }, [items]);

  const segments = useMemo(
    () => (mode === 'reviewed' ? segmentSpans(originalText, items) : []),
    [mode, originalText, items],
  );

  const activeItem = activeItemId ? itemsById.get(activeItemId) ?? null : null;
  const hasActiveRange =
    activeItem !== null &&
    (activeItem.status === 'confirmed' || activeItem.status === 'unclear') &&
    activeItem.start !== null &&
    activeItem.end !== null &&
    activeItem.quote !== null &&
    originalText.slice(activeItem.start, activeItem.end) === activeItem.quote;

  const highlightCount = useMemo(
    () => segments.filter((seg) => seg.status === 'confirmed' || seg.status === 'unclear').length,
    [segments],
  );

  useEffect(() => {
    if (mode !== 'reviewed' || !hasActiveRange || markFocusTrigger === 0) {
      return;
    }
    if (
      activeMarkRef.current &&
      typeof activeMarkRef.current.scrollIntoView === 'function'
    ) {
      activeMarkRef.current.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'center',
      });
    }
  }, [mode, hasActiveRange, activeItemId, markFocusTrigger]);

  const handleLoadSelectedSample = () => {
    if (!selectedSample) {
      return;
    }
    onLoadSample(selectedSample.text, selectedSample.title);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && canReview) {
      event.preventDefault();
      onReview();
    }
  };

  const handleMarkClick = (itemIds: readonly string[]) => {
    if (itemIds.length === 0) {
      return;
    }
    const currentIndex = activeItemId ? itemIds.indexOf(activeItemId) : -1;
    const nextItemId =
      currentIndex >= 0 && itemIds.length > 1
        ? itemIds[(currentIndex + 1) % itemIds.length]
        : itemIds[0];
    onSelectFromMark(nextItemId);
  };

  const firstActiveSegmentIndex = useMemo(
    () =>
      activeItemId === null
        ? -1
        : segments.findIndex(
            (seg) =>
              (seg.status === 'confirmed' || seg.status === 'unclear') &&
              seg.itemIds.includes(activeItemId),
          ),
    [segments, activeItemId],
  );

  return (
    <section
      aria-labelledby="original-request-heading"
      className="no-print flex min-w-0 flex-col rounded-xl border border-[#E2E8F0] bg-white shadow-sm lg:sticky lg:top-[76px]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] px-5 py-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <FileText
            className="h-4 w-4 shrink-0 text-[#1E3A8A]"
            aria-hidden="true"
          />
          <h2
            id="original-request-heading"
            className="text-base font-semibold text-[#0F172A]"
          >
            Original Request
          </h2>
          {mode === 'reviewed' && (
            <span className="rounded-md border border-[#E2E8F0] bg-[#F1F5F9] px-2 py-0.5 text-xs font-medium text-[#475569]">
              Read-only verbatim
            </span>
          )}
        </div>

        {mode === 'reviewed' && (
          <button
            type="button"
            onClick={onEditRequest}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-medium text-[#0F172A] transition-colors duration-150 hover:bg-[#F8FAFC] sm:min-h-[32px]"
          >
            <PencilLine className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Edit Request</span>
          </button>
        )}
      </div>

      {mode === 'input' ? (
        <div className="flex flex-1 flex-col gap-4 p-5">
          <div className="flex flex-1 flex-col gap-2">
            <label
              htmlFor="client-request-input"
              className="text-sm font-semibold text-[#0F172A]"
            >
              Paste the client&apos;s raw message
            </label>
            <p id="client-request-hint" className="text-xs text-[#475569]">
              Processed locally in your browser. Every extracted quote is
              verified verbatim against this text.
            </p>
            <textarea
              id="client-request-input"
              value={rawText}
              onChange={(event) => onRawTextChange(event.target.value)}
              onKeyDown={handleKeyDown}
              aria-describedby={
                exceedsMaxChars
                  ? 'client-request-hint input-char-limit-notice'
                  : 'client-request-hint'
              }
              placeholder="e.g., Build a modern website quickly with a contact form..."
              rows={8}
              className="min-h-[200px] w-full flex-1 resize-y rounded-lg border border-[#E2E8F0] bg-white px-3 py-3 text-sm leading-relaxed text-[#0F172A] placeholder:text-[#475569] transition-colors duration-150 hover:border-[#475569] sm:min-h-[240px]"
            />
            {exceedsMaxChars && (
              <div
                id="input-char-limit-notice"
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-[#92400E]/30 bg-[#FFFBEB] px-3 py-2 text-xs font-medium leading-relaxed text-[#92400E]"
              >
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span>
                  Input exceeds the {maxCharsLabel}-character limit (
                  {rawText.length.toLocaleString('en-US')} chars) — only the
                  first {maxCharsLabel} characters will be reviewed.
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 sm:flex-row sm:items-center">
              <label
                htmlFor="sample-request-select"
                className="shrink-0 text-xs font-semibold text-[#475569]"
              >
                Sample:
              </label>
              <select
                id="sample-request-select"
                value={selectedSampleId}
                onChange={(event) => setSelectedSampleId(event.target.value)}
                aria-describedby="sample-request-hint"
                className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A] transition-colors duration-150 hover:border-[#475569] sm:min-h-[36px]"
              >
                {SAMPLE_REQUESTS.map((sample) => (
                  <option key={sample.id} value={sample.id}>
                    {sample.title} ({sample.channel})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleLoadSelectedSample}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3 text-sm font-medium text-[#0F172A] transition-colors duration-150 hover:bg-[#F1F5F9] sm:min-h-[36px]"
              >
                <Sparkles
                  className="h-4 w-4 shrink-0 text-[#1E3A8A]"
                  aria-hidden="true"
                />
                <span>Load Sample</span>
              </button>
            </div>
            {selectedSample && (
              <p id="sample-request-hint" className="text-xs text-[#475569]">
                Synthetic {selectedSample.channel} demo: {selectedSample.note}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`font-mono text-xs ${
                  exceedsMaxChars
                    ? 'font-semibold text-[#92400E]'
                    : 'text-[#475569]'
                }`}
              >
                {exceedsMaxChars
                  ? `${rawText.length.toLocaleString('en-US')} / ${maxCharsLabel} chars`
                  : `${rawText.length} ${rawText.length === 1 ? 'char' : 'chars'}`}
              </span>

              <button
                type="button"
                onClick={onReview}
                disabled={!canReview}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#1E3A8A] px-4 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:bg-[#E2E8F0] disabled:text-[#475569] sm:min-h-[40px]"
              >
                <SearchCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Review Request</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col gap-3 p-5">
          {exceedsMaxChars && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-lg border border-[#92400E]/30 bg-[#FFFBEB] px-3 py-2 text-xs font-medium leading-relaxed text-[#92400E]"
            >
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>
                Input exceeded the {maxCharsLabel}-character limit (
                {rawText.length.toLocaleString('en-US')} chars) — only the first{' '}
                {maxCharsLabel} characters are shown and reviewed. Click Edit
                Request to shorten or split it.
              </span>
            </div>
          )}

          {hasActiveRange && activeItem ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#475569]">
              <span className="min-w-0 truncate">
                Selected{' '}
                <strong className="font-semibold text-[#0F172A]">
                  {activeItem.label}
                </strong>{' '}
                <span className="font-mono">
                  ({activeItem.start}–{activeItem.end})
                </span>
              </span>
              <button
                type="button"
                onClick={onClearHighlight}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2 text-xs font-medium text-[#0F172A] transition-colors duration-150 hover:bg-[#F1F5F9] sm:min-h-[28px]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear (Esc)</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#475569]">
              <span className="inline-flex items-center gap-1">
                <span
                  aria-hidden="true"
                  className="inline-block rounded-md bg-[#ECFDF5] px-1 font-medium text-[#065F46] underline decoration-[#065F46] decoration-solid decoration-2 underline-offset-2"
                >
                  Ab
                </span>
                <span>Confirmed</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <span
                  aria-hidden="true"
                  className="inline-block rounded-md bg-[#FFFBEB] px-1 font-medium text-[#92400E] underline decoration-[#92400E] decoration-dashed decoration-2 underline-offset-2"
                >
                  Ab
                </span>
                <span>Unclear</span>
              </span>
              <span className="font-mono text-xs text-[#475569]">
                {highlightCount} {highlightCount === 1 ? 'span' : 'spans'}
              </span>
            </div>
          )}

          <div
            aria-label="Verbatim client message"
            className="min-h-[180px] max-h-[55vh] flex-1 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-[#E2E8F0] bg-[#F1F5F9] p-4 text-sm leading-relaxed text-[#0F172A] lg:max-h-[calc(100vh-14rem)]"
          >
            {segments.map((segment, index) => {
              const sliceText = originalText.slice(segment.start, segment.end);
              if (segment.status === null || segment.status === 'missing') {
                return (
                  <span key={`${segment.start}-${segment.end}`}>
                    {sliceText}
                  </span>
                );
              }

              const isActive =
                activeItemId !== null && segment.itemIds.includes(activeItemId);
              const matchingLabels = segment.itemIds
                .map((id) => itemsById.get(id)?.label)
                .filter((label): label is string => Boolean(label));
              const ariaLabel = `${matchingLabels.join(', ')} (${STATUS_LABEL[segment.status]}): ${sliceText}. Select to focus review card.`;

              return (
                <button
                  key={`${segment.start}-${segment.end}`}
                  ref={index === firstActiveSegmentIndex ? activeMarkRef : undefined}
                  type="button"
                  onClick={() => handleMarkClick(segment.itemIds)}
                  aria-pressed={isActive}
                  aria-label={ariaLabel}
                  className={`inline cursor-pointer rounded-md p-0 text-left align-baseline font-sans text-inherit transition-colors duration-150 ${MARK_BASE_STYLES[segment.status]} ${
                    isActive ? MARK_ACTIVE_RING[segment.status] : ''
                  }`}
                >
                  {sliceText}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
            <span>
              Click any highlighted phrase or card to cross-link. Esc clears.
            </span>
            <span className="font-mono">{originalText.length} chars</span>
          </div>
        </div>
      )}
    </section>
  );
}
