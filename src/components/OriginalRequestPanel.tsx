import { useEffect, useRef, useState } from 'react';
import {
  FileText,
  PencilLine,
  SearchCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { SAMPLE_REQUESTS } from '../data/samples';
import type { ItemStatus } from '../types/brief';

export interface HighlightRange {
  start: number;
  end: number;
  status?: ItemStatus;
  label?: string;
}

interface OriginalRequestPanelProps {
  mode: 'input' | 'reviewed';
  rawText: string;
  originalText: string;
  onRawTextChange: (value: string) => void;
  onLoadSample: (sampleText: string, sampleLabel?: string) => void;
  onReview: () => void;
  onEditRequest: () => void;
  highlightRange: HighlightRange | null;
  onClearHighlight: () => void;
  focusTrigger?: number;
}

const HIGHLIGHT_STYLES: Record<ItemStatus, string> = {
  confirmed:
    'bg-[#ECFDF5] text-[#065F46] ring-2 ring-[#065F46]/40',
  unclear:
    'bg-[#FFFBEB] text-[#92400E] ring-2 ring-[#92400E]/40',
  missing:
    'bg-[#FEF2F2] text-[#991B1B] ring-2 ring-[#991B1B]/40',
};

export function OriginalRequestPanel({
  mode,
  rawText,
  originalText,
  onRawTextChange,
  onLoadSample,
  onReview,
  onEditRequest,
  highlightRange,
  onClearHighlight,
  focusTrigger = 0,
}: OriginalRequestPanelProps) {
  const markRef = useRef<HTMLElement | null>(null);
  const verbatimContainerRef = useRef<HTMLDivElement | null>(null);
  const [selectedSampleId, setSelectedSampleId] = useState<string>(
    SAMPLE_REQUESTS[0]?.id ?? '',
  );
  const canReview = rawText.trim().length > 0;
  const selectedSample =
    SAMPLE_REQUESTS.find((sample) => sample.id === selectedSampleId) ??
    SAMPLE_REQUESTS[0];

  const handleLoadSelectedSample = () => {
    if (!selectedSample) {
      return;
    }
    onLoadSample(selectedSample.text, selectedSample.title);
  };

  const isValidHighlight =
    highlightRange !== null &&
    Number.isInteger(highlightRange.start) &&
    Number.isInteger(highlightRange.end) &&
    highlightRange.start >= 0 &&
    highlightRange.end > highlightRange.start &&
    highlightRange.end <= originalText.length;

  const activeRange = isValidHighlight ? highlightRange : null;

  useEffect(() => {
    if (mode !== 'reviewed' || !activeRange) {
      return;
    }
    if (
      markRef.current &&
      typeof markRef.current.scrollIntoView === 'function'
    ) {
      markRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    if (
      focusTrigger > 0 &&
      verbatimContainerRef.current &&
      typeof verbatimContainerRef.current.focus === 'function'
    ) {
      verbatimContainerRef.current.focus({ preventScroll: true });
    }
  }, [mode, activeRange, focusTrigger]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && canReview) {
      event.preventDefault();
      onReview();
    }
  };

  return (
    <section
      aria-labelledby="original-request-heading"
      className="flex min-w-0 flex-col rounded-xl border border-slate-200 bg-white shadow-sm lg:sticky lg:top-20"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2">
          <FileText
            className="h-4 w-4 shrink-0 text-[#1E3A8A]"
            aria-hidden="true"
          />
          <h2
            id="original-request-heading"
            className="text-sm font-semibold text-[#0F172A] sm:text-base"
          >
            Original Request
          </h2>
          {mode === 'reviewed' && (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
              Read-only verbatim
            </span>
          )}
        </div>

        {mode === 'reviewed' && (
          <button
            type="button"
            onClick={onEditRequest}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            <PencilLine className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Edit Request</span>
          </button>
        )}
      </div>

      {mode === 'input' ? (
        <div className="flex flex-1 flex-col gap-4 p-4 sm:p-5">
          <div className="flex flex-1 flex-col gap-2">
            <label
              htmlFor="client-request-input"
              className="text-sm font-medium text-[#0F172A]"
            >
              Paste the client&apos;s raw message
            </label>
            <p id="client-request-hint" className="text-xs text-slate-600">
              Processed locally in your browser. Every extracted quote is
              verified verbatim against this text.
            </p>
            <textarea
              id="client-request-input"
              value={rawText}
              onChange={(event) => onRawTextChange(event.target.value)}
              onKeyDown={handleKeyDown}
              aria-describedby="client-request-hint"
              placeholder="e.g., Build a modern website quickly with a contact form..."
              rows={9}
              className="min-h-[210px] w-full flex-1 resize-y rounded-lg border border-slate-300 bg-white px-3.5 py-3 text-sm leading-relaxed text-[#0F172A] placeholder:text-slate-400 hover:border-slate-400 sm:min-h-[280px]"
            />
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] p-2.5 sm:flex-row sm:items-center">
              <label
                htmlFor="sample-request-select"
                className="shrink-0 text-xs font-medium text-slate-700"
              >
                Sample:
              </label>
              <select
                id="sample-request-select"
                value={selectedSampleId}
                onChange={(event) => setSelectedSampleId(event.target.value)}
                aria-describedby="sample-request-hint"
                className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#0F172A] hover:border-slate-400 sm:text-sm"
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
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] transition-colors hover:bg-slate-50 sm:text-sm"
              >
                <Sparkles
                  className="h-4 w-4 shrink-0 text-[#1E3A8A]"
                  aria-hidden="true"
                />
                <span>Load Sample</span>
              </button>
            </div>
            {selectedSample && (
              <p id="sample-request-hint" className="text-[11px] text-slate-500">
                Synthetic {selectedSample.channel} demo: {selectedSample.note}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-slate-500">
                {rawText.length}{' '}
                {rawText.length === 1 ? 'character' : 'characters'}
              </span>

              <button
                type="button"
                onClick={onReview}
                disabled={!canReview}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#1E3A8A]/90 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 disabled:shadow-none"
              >
                <SearchCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Review Request</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
          {activeRange && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-slate-700">
              <span className="min-w-0 truncate">
                Highlighting{' '}
                <strong className="font-semibold text-[#0F172A]">
                  {activeRange.label ?? 'selected quote'}
                </strong>{' '}
                (chars {activeRange.start}–{activeRange.end})
              </span>
              <button
                type="button"
                onClick={onClearHighlight}
                className="inline-flex shrink-0 items-center gap-1 rounded px-2 py-0.5 font-medium text-slate-700 hover:bg-slate-200"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear</span>
              </button>
            </div>
          )}

          <div
            ref={verbatimContainerRef}
            tabIndex={0}
            aria-label="Verbatim client message"
            className="min-h-[210px] flex-1 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-[#F8FAFC] p-4 font-sans text-sm leading-relaxed text-[#0F172A] sm:min-h-[280px]"
          >
            {activeRange ? (
              <>
                {originalText.slice(0, activeRange.start)}
                <mark
                  ref={markRef}
                  className={`rounded px-1 py-0.5 font-medium ${
                    HIGHLIGHT_STYLES[activeRange.status ?? 'confirmed']
                  }`}
                >
                  {originalText.slice(activeRange.start, activeRange.end)}
                </mark>
                {originalText.slice(activeRange.end)}
              </>
            ) : (
              originalText
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              Select any quoted item in the Scope Brief to highlight its exact
              source span.
            </span>
            <span>{originalText.length} chars</span>
          </div>
        </div>
      )}
    </section>
  );
}
