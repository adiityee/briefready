import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Info,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { Header } from './components/Header';
import {
  OriginalRequestPanel,
  type HighlightRange,
} from './components/OriginalRequestPanel';
import type { BriefItem, ItemStatus, ReviewResult } from './types/brief';
import {
  STORAGE_KEYS,
  clearAllData,
  getItem,
  isSessionOnly,
  setItem,
  setSessionOnly as persistSessionOnly,
} from './utils/storage';

const STATUS_META: Record<
  ItemStatus,
  {
    label: string;
    badgeClass: string;
    cardBorderClass: string;
    Icon: typeof CheckCircle2;
  }
> = {
  confirmed: {
    label: 'Confirmed',
    badgeClass: 'bg-[#ECFDF5] text-[#065F46] border-[#065F46]/25',
    cardBorderClass: 'border-[#065F46]/25 hover:border-[#065F46]/50',
    Icon: CheckCircle2,
  },
  unclear: {
    label: 'Unclear',
    badgeClass: 'bg-[#FFFBEB] text-[#92400E] border-[#92400E]/25',
    cardBorderClass: 'border-[#92400E]/25 hover:border-[#92400E]/50',
    Icon: AlertTriangle,
  },
  missing: {
    label: 'Missing',
    badgeClass: 'bg-[#FEF2F2] text-[#991B1B] border-[#991B1B]/25',
    cardBorderClass: 'border-[#991B1B]/20',
    Icon: XCircle,
  },
};

function findVerifiedSpan(
  text: string,
  pattern: RegExp,
): { quote: string; start: number; end: number } | null {
  const match = pattern.exec(text);
  if (!match || typeof match.index !== 'number') {
    return null;
  }
  const start = match.index;
  const end = start + match[0].length;
  const quote = text.slice(start, end);
  if (quote.length === 0 || text.slice(start, end) !== quote) {
    return null;
  }
  return { quote, start, end };
}

// TODO: swap with src/engine/analyzeRequest once merged
function buildPlaceholderReview(originalText: string): ReviewResult {
  const items: BriefItem[] = [];

  const deliverableSpan = findVerifiedSpan(
    originalText,
    /\b(website|web app|landing page|portfolio|site)\b/i,
  );
  if (deliverableSpan) {
    items.push({
      id: 'placeholder-deliverable',
      field: 'deliverable',
      label: 'Deliverable',
      status: 'confirmed',
      value: deliverableSpan.quote,
      quote: deliverableSpan.quote,
      start: deliverableSpan.start,
      end: deliverableSpan.end,
      reason: 'Explicitly named in the client message.',
      ruleId: 'placeholder-deliverable',
      question: null,
      priority: 1,
    });
  }

  const styleSpan = findVerifiedSpan(
    originalText,
    /\b(modern|minimal|clean|sleek|professional)\b/i,
  );
  if (styleSpan) {
    items.push({
      id: 'placeholder-style',
      field: 'style',
      label: 'Visual Style',
      status: 'unclear',
      value: styleSpan.quote,
      quote: styleSpan.quote,
      start: styleSpan.start,
      end: styleSpan.end,
      reason: 'Subjective style adjective without references.',
      ruleId: 'placeholder-style',
      question: 'Could you share 2–3 reference sites matching the style you want?',
      priority: 2,
    });
  }

  const deadlineSpan = findVerifiedSpan(
    originalText,
    /\b(quickly|asap|soon|urgently|right away)\b/i,
  );

  items.push({
    id: 'placeholder-pages',
    field: 'pages',
    label: 'Pages',
    status: 'missing',
    value: 'Not specified',
    quote: null,
    start: null,
    end: null,
    reason: 'No page count or sitemap found in the message.',
    question: 'Which specific pages do you need included?',
    priority: 3,
  });

  items.push({
    id: 'placeholder-features',
    field: 'features',
    label: 'Features',
    status: 'missing',
    value: 'Not specified',
    quote: null,
    start: null,
    end: null,
    reason: 'No functional features or integrations listed.',
    question: 'What features are required (e.g., contact form, CMS, booking)?',
    priority: 4,
  });

  items.push({
    id: 'placeholder-content-owner',
    field: 'content_owner',
    label: 'Content Owner',
    status: 'missing',
    value: 'Not specified',
    quote: null,
    start: null,
    end: null,
    reason: 'Copy, images, and brand asset ownership is unspecified.',
    question: 'Who will provide the text copy, logo, and images?',
    priority: 5,
  });

  items.push(
    deadlineSpan
      ? {
          id: 'placeholder-deadline',
          field: 'deadline',
          label: 'Deadline',
          status: 'unclear',
          value: deadlineSpan.quote,
          quote: deadlineSpan.quote,
          start: deadlineSpan.start,
          end: deadlineSpan.end,
          reason: 'Timeline wording is vague with no target date.',
          ruleId: 'placeholder-deadline-vague',
          question: 'What exact launch date are you targeting?',
          priority: 6,
        }
      : {
          id: 'placeholder-deadline',
          field: 'deadline',
          label: 'Deadline',
          status: 'missing',
          value: 'Not specified',
          quote: null,
          start: null,
          end: null,
          reason: 'No target launch date or timeline mentioned.',
          question: 'What is your target launch date?',
          priority: 6,
        },
  );

  items.push({
    id: 'placeholder-budget',
    field: 'budget',
    label: 'Budget',
    status: 'missing',
    value: 'Not specified',
    quote: null,
    start: null,
    end: null,
    reason: 'No budget or investment range found.',
    question: 'Do you have a target budget range for this project?',
    priority: 7,
  });

  items.push({
    id: 'placeholder-definition-of-done',
    field: 'definition_of_done',
    label: 'Definition of Done',
    status: 'missing',
    value: 'Not specified',
    quote: null,
    start: null,
    end: null,
    reason: 'Acceptance criteria and launch sign-off steps are missing.',
    question: 'What needs to be true for you to consider the project complete?',
    priority: 8,
  });

  return {
    originalText,
    strippedHeaderCount: 0,
    items,
    rejectedQuotes: [],
    engineMode: 'rules-only',
    analyzedAt: new Date().toISOString(),
  };
}

function readStoredReview(): ReviewResult | null {
  const raw = getItem(STORAGE_KEYS.LAST_REVIEW);
  if (!raw) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === 'object' &&
      'originalText' in parsed &&
      'items' in parsed &&
      typeof parsed.originalText === 'string' &&
      Array.isArray(parsed.items)
    ) {
      return parsed as ReviewResult;
    }
    return null;
  } catch {
    return null;
  }
}

export default function App() {
  const [sessionOnly, setSessionOnly] = useState<boolean>(() => isSessionOnly());
  const [rawText, setRawText] = useState<string>(
    () => getItem(STORAGE_KEYS.DRAFT_TEXT) ?? '',
  );
  const [reviewResult, setReviewResult] = useState<ReviewResult | null>(() =>
    readStoredReview(),
  );
  const [mode, setMode] = useState<'input' | 'reviewed'>('reviewed');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string>('');

  const effectiveMode: 'input' | 'reviewed' =
    mode === 'reviewed' && reviewResult !== null ? 'reviewed' : 'input';

  const selectedItem =
    reviewResult?.items.find((item) => item.id === selectedItemId) ?? null;

  const highlightRange: HighlightRange | null =
    selectedItem &&
    selectedItem.start !== null &&
    selectedItem.end !== null &&
    selectedItem.quote !== null &&
    reviewResult?.originalText.slice(selectedItem.start, selectedItem.end) ===
      selectedItem.quote
      ? {
          start: selectedItem.start,
          end: selectedItem.end,
          status: selectedItem.status,
          label: selectedItem.label,
        }
      : null;

  const handleRawTextChange = (nextValue: string) => {
    setRawText(nextValue);
    setItem(STORAGE_KEYS.DRAFT_TEXT, nextValue);
  };

  const handleLoadSample = (sampleText: string) => {
    setRawText(sampleText);
    setItem(STORAGE_KEYS.DRAFT_TEXT, sampleText);
    setNotice('Sample client message loaded.');
  };

  const handleReview = () => {
    if (rawText.trim().length === 0) {
      return;
    }
    const result = buildPlaceholderReview(rawText);
    setReviewResult(result);
    setSelectedItemId(null);
    setMode('reviewed');
    setItem(STORAGE_KEYS.LAST_REVIEW, JSON.stringify(result));
    setNotice(
      `Review ready (Day 1 preview): ${result.items.length} scope items checked.`,
    );
  };

  const handleEditRequest = () => {
    setMode('input');
    setSelectedItemId(null);
    setNotice('Returned to edit mode.');
  };

  const handleToggleSessionOnly = () => {
    const next = !sessionOnly;
    setSessionOnly(next);
    persistSessionOnly(next);
    if (!next) {
      if (rawText.length > 0) {
        setItem(STORAGE_KEYS.DRAFT_TEXT, rawText);
      }
      if (reviewResult) {
        setItem(STORAGE_KEYS.LAST_REVIEW, JSON.stringify(reviewResult));
      }
      setNotice('Session only disabled. Drafts persist locally in this browser.');
    } else {
      setNotice(
        'Session only enabled. Data stays in memory and persisted entries were removed.',
      );
    }
  };

  const handleClearData = () => {
    clearAllData();
    setSessionOnly(false);
    setRawText('');
    setReviewResult(null);
    setSelectedItemId(null);
    setMode('input');
    setNotice('All local BriefReady data has been cleared.');
  };

  const counts = reviewResult
    ? reviewResult.items.reduce(
        (acc, item) => {
          acc[item.status] += 1;
          return acc;
        },
        { confirmed: 0, unclear: 0, missing: 0 },
      )
    : { confirmed: 0, unclear: 0, missing: 0 };

  const hasData = rawText.length > 0 || reviewResult !== null;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[#1E3A8A] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>

      <Header
        sessionOnly={sessionOnly}
        onToggleSessionOnly={handleToggleSessionOnly}
        onClearData={handleClearData}
        hasData={hasData}
      />

      <main
        id="main-content"
        className="mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-6"
      >
        <div
          role="status"
          aria-live="polite"
          className="sr-only"
        >
          {notice}
        </div>

        {notice && (
          <div className="mb-4 flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-medium text-[#1E3A8A] sm:text-sm">
            <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
          <OriginalRequestPanel
            mode={effectiveMode}
            rawText={rawText}
            originalText={reviewResult?.originalText ?? rawText}
            onRawTextChange={handleRawTextChange}
            onLoadSample={handleLoadSample}
            onReview={handleReview}
            onEditRequest={handleEditRequest}
            highlightRange={highlightRange}
            onClearHighlight={() => setSelectedItemId(null)}
          />

          <section
            aria-labelledby="scope-brief-heading"
            className="flex min-w-0 flex-col rounded-xl border border-slate-200 bg-white shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 sm:px-5">
              <div className="flex items-center gap-2">
                <ClipboardList
                  className="h-4 w-4 shrink-0 text-[#1E3A8A]"
                  aria-hidden="true"
                />
                <h2
                  id="scope-brief-heading"
                  className="text-sm font-semibold text-[#0F172A] sm:text-base"
                >
                  Scope Brief
                </h2>
              </div>

              {reviewResult && (
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                  Day 1 placeholder preview
                </span>
              )}
            </div>

            {!reviewResult ? (
              <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 p-6 text-center sm:min-h-[340px]">
                <span
                  className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-[#1E3A8A]"
                  aria-hidden="true"
                >
                  <ShieldCheck className="h-6 w-6" />
                </span>
                <div className="max-w-sm space-y-1">
                  <h3 className="text-sm font-semibold text-[#0F172A] sm:text-base">
                    Ready to verify scope
                  </h3>
                  <p className="text-sm text-slate-600">
                    Paste a client message or load the sample, then click{' '}
                    <strong className="font-semibold text-[#0F172A]">
                      Review Request
                    </strong>{' '}
                    to see quote-verified items and missing checklist gaps.
                  </p>
                </div>
                <div className="mt-2 flex flex-wrap justify-center gap-2">
                  {(['confirmed', 'unclear', 'missing'] as const).map(
                    (status) => {
                      const meta = STATUS_META[status];
                      const Icon = meta.Icon;
                      return (
                        <span
                          key={status}
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium ${meta.badgeClass}`}
                        >
                          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{meta.label}</span>
                        </span>
                      );
                    },
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-4 p-4 sm:p-5">
                <div className="flex flex-wrap gap-2">
                  {(['confirmed', 'unclear', 'missing'] as const).map(
                    (status) => {
                      const meta = STATUS_META[status];
                      const Icon = meta.Icon;
                      return (
                        <span
                          key={status}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${meta.badgeClass}`}
                        >
                          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {meta.label}: {counts[status]}
                          </span>
                        </span>
                      );
                    },
                  )}
                </div>

                <ul className="space-y-2.5" aria-label="Scope review items">
                  {reviewResult.items.map((item) => {
                    const meta = STATUS_META[item.status];
                    const Icon = meta.Icon;
                    const hasVerifiedQuote =
                      item.quote !== null &&
                      item.start !== null &&
                      item.end !== null &&
                      reviewResult.originalText.slice(item.start, item.end) ===
                        item.quote;
                    const isSelected = selectedItemId === item.id;

                    const content = (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[#0F172A]">
                            {item.label}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
                          >
                            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{meta.label}</span>
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-slate-700">
                          {item.reason}
                        </p>
                        {hasVerifiedQuote && (
                          <p className="mt-2 rounded bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-medium text-[#0F172A]">
                            Quote: &ldquo;{item.quote}&rdquo;
                          </p>
                        )}
                      </>
                    );

                    return (
                      <li key={item.id}>
                        {hasVerifiedQuote ? (
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedItemId(isSelected ? null : item.id)
                            }
                            aria-pressed={isSelected}
                            className={`w-full rounded-lg border bg-white p-3 text-left transition-colors ${
                              isSelected
                                ? 'border-[#1E3A8A] bg-blue-50/40 ring-1 ring-[#1E3A8A]'
                                : meta.cardBorderClass
                            }`}
                          >
                            {content}
                          </button>
                        ) : (
                          <div
                            className={`rounded-lg border bg-white p-3 ${meta.cardBorderClass}`}
                          >
                            {content}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
