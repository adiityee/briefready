import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ClipboardList,
  FileEdit,
  Info,
  ListChecks,
  MessageSquareText,
  X,
} from 'lucide-react';
import { EditableBriefPanel } from './components/EditableBriefPanel';
import { Header } from './components/Header';
import { OriginalRequestPanel } from './components/OriginalRequestPanel';
import { PrintBriefView } from './components/PrintBriefView';
import { QuestionsPanel } from './components/QuestionsPanel';
import {
  ReviewCards,
  type TagOverrideUpdate,
} from './components/ReviewCards';
import { StressTestDrawer } from './components/StressTestDrawer';
import { QUESTION_PRIORITY } from './data/questionTemplates';
import { SAMPLE_REQUESTS } from './data/samples';
import { MAX_INPUT_CHARS, analyzeRequest } from './engine/analyzeRequest';
import type { ChecklistField, ReviewResult } from './types/brief';
import {
  BRIEF_FIELD_META,
  DELIVERABLES_CHECKLIST_FIELDS,
  buildDefaultQuestions,
  getFallbackQuestion,
  type EditableQuestion,
} from './utils/briefHelpers';
import { applyOverride } from './utils/override';
import {
  STORAGE_KEYS,
  clearAllData,
  getItem,
  isSessionOnly,
  setItem,
  setSessionOnly as persistSessionOnly,
} from './utils/storage';

type ScopeTab = 'review' | 'brief' | 'questions';
type ToastTone = 'success' | 'info' | 'error';

interface ToastState {
  message: string;
  tone: ToastTone;
  id: number;
}

const EMPTY_STATE_STEPS = [
  { step: '1', label: '1. Paste' },
  { step: '2', label: '2. Check the proof' },
  { step: '3', label: '3. Send questions' },
] as const;

const TAB_ORDER: readonly ScopeTab[] = ['review', 'brief', 'questions'];

const TOAST_STYLE: Record<ToastTone, string> = {
  success: 'bg-[#065F46] text-white border-[#065F46]',
  info: 'bg-[#1E3A8A] text-white border-[#1E3A8A]',
  error: 'bg-[#991B1B] text-white border-[#991B1B]',
};

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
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
      const candidate = parsed as Partial<ReviewResult>;
      return {
        ...(parsed as ReviewResult),
        strippedHeaderCount:
          typeof candidate.strippedHeaderCount === 'number'
            ? candidate.strippedHeaderCount
            : 0,
        rejectedQuotes: Array.isArray(candidate.rejectedQuotes)
          ? candidate.rejectedQuotes
          : [],
      };
    }
    return null;
  } catch {
    return null;
  }
}

function readStoredBriefEdits(): Partial<Record<ChecklistField, string>> {
  const raw = getItem(STORAGE_KEYS.BRIEF_EDITS);
  if (!raw) {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const cleaned: Partial<Record<ChecklistField, string>> = {};
      for (const [key, value] of Object.entries(parsed)) {
        if (key in BRIEF_FIELD_META && typeof value === 'string') {
          cleaned[key as ChecklistField] = value;
        }
      }
      return cleaned;
    }
    return {};
  } catch {
    return {};
  }
}

function readStoredChecklistState(): Partial<Record<ChecklistField, boolean>> {
  const raw = getItem(STORAGE_KEYS.CHECKLIST_STATE);
  if (!raw) {
    return {};
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const cleaned: Partial<Record<ChecklistField, boolean>> = {};
      for (const [key, value] of Object.entries(parsed)) {
        if (key in BRIEF_FIELD_META && typeof value === 'boolean') {
          cleaned[key as ChecklistField] = value;
        }
      }
      return cleaned;
    }
    return {};
  } catch {
    return {};
  }
}

function readStoredQuestions(
  reviewResult: ReviewResult | null,
): EditableQuestion[] {
  const raw = getItem(STORAGE_KEYS.QUESTIONS_STATE);
  if (raw) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const valid = parsed.filter(
          (entry): entry is EditableQuestion =>
            Boolean(entry) &&
            typeof entry === 'object' &&
            typeof entry.id === 'string' &&
            typeof entry.itemId === 'string' &&
            typeof entry.field === 'string' &&
            entry.field in BRIEF_FIELD_META &&
            typeof entry.category === 'string' &&
            (entry.status === 'confirmed' ||
              entry.status === 'unclear' ||
              entry.status === 'missing') &&
            typeof entry.text === 'string' &&
            typeof entry.included === 'boolean',
        );
        if (valid.length > 0 || reviewResult === null) {
          return valid;
        }
      }
    } catch {
      // Fall back to regenerating defaults
    }
  }
  return reviewResult ? buildDefaultQuestions(reviewResult) : [];
}

function getConfirmedDeliverable(
  reviewResult: ReviewResult | null,
  briefEdits: Partial<Record<ChecklistField, string>>,
): string | undefined {
  const edited = briefEdits.deliverable?.trim();
  if (
    edited &&
    edited.toLowerCase() !== 'to be confirmed' &&
    edited.toLowerCase() !== 'not specified'
  ) {
    return edited;
  }
  const deliverableItem = reviewResult?.items.find(
    (item) => item.field === 'deliverable' && item.status === 'confirmed',
  );
  if (deliverableItem?.value.trim()) {
    return deliverableItem.value.trim();
  }
  return undefined;
}

export default function App() {
  const [sessionOnly, setSessionOnly] = useState<boolean>(() => isSessionOnly());
  const [rawText, setRawText] = useState<string>(
    () => getItem(STORAGE_KEYS.DRAFT_TEXT) ?? '',
  );
  const [reviewResult, setReviewResult] = useState<ReviewResult | null>(() =>
    readStoredReview(),
  );
  const [briefEdits, setBriefEdits] = useState<
    Partial<Record<ChecklistField, string>>
  >(() => readStoredBriefEdits());
  const [checklistState, setChecklistState] = useState<
    Partial<Record<ChecklistField, boolean>>
  >(() => readStoredChecklistState());
  const [questions, setQuestions] = useState<EditableQuestion[]>(() =>
    readStoredQuestions(readStoredReview()),
  );
  const [mode, setMode] = useState<'input' | 'reviewed'>('reviewed');
  const [activeTab, setActiveTab] = useState<ScopeTab>('review');
  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const [markFocusTrigger, setMarkFocusTrigger] = useState<number>(0);
  const [cardFocusTrigger, setCardFocusTrigger] = useState<number>(0);
  const [notice, setNotice] = useState<string>('');
  const [toast, setToast] = useState<ToastState | null>(null);
  const [isStressTestOpen, setIsStressTestOpen] = useState<boolean>(false);
  const stressTestButtonRef = useRef<HTMLButtonElement | null>(null);
  const tabRefs = useRef<Partial<Record<ScopeTab, HTMLButtonElement | null>>>(
    {},
  );
  const resultHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const toastCounterRef = useRef(0);

  useEffect(() => {
    if (!toast) {
      return;
    }
    const timer = window.setTimeout(() => {
      setToast((current) => (current?.id === toast.id ? null : current));
    }, 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!activeItemId || isStressTestOpen) {
      return;
    }
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setActiveItemId(null);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [activeItemId, isStressTestOpen]);

  const effectiveMode: 'input' | 'reviewed' =
    mode === 'reviewed' && reviewResult !== null ? 'reviewed' : 'input';

  const checkedDeliverablesCount = reviewResult
    ? DELIVERABLES_CHECKLIST_FIELDS.reduce((count, field) => {
        const item = reviewResult.items.find((entry) => entry.field === field);
        const isChecked = checklistState[field] ?? item?.status === 'confirmed';
        return isChecked ? count + 1 : count;
      }, 0)
    : 0;

  const includedQuestionsCount = questions.filter(
    (question) => question.included && question.text.trim().length > 0,
  ).length;

  const showToast = (message: string, tone: ToastTone = 'success') => {
    toastCounterRef.current += 1;
    setNotice(message);
    setToast({ message, tone, id: toastCounterRef.current });
  };

  const announceAndToast = (message: string, tone: ToastTone = 'info') => {
    showToast(message, tone);
  };

  const scrollResultHeadingOnMobile = () => {
    if (typeof window === 'undefined' || window.innerWidth >= 1024) {
      return;
    }
    window.requestAnimationFrame(() => {
      if (
        resultHeadingRef.current &&
        typeof resultHeadingRef.current.scrollIntoView === 'function'
      ) {
        resultHeadingRef.current.scrollIntoView({
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
          block: 'start',
        });
      }
    });
  };

  const runReview = (inputText: string, prefixMessage?: string) => {
    if (inputText.trim().length === 0) {
      return;
    }
    const result = analyzeRequest(inputText);
    const defaultQuestions = buildDefaultQuestions(result);
    setReviewResult(result);
    setBriefEdits({});
    setChecklistState({});
    setQuestions(defaultQuestions);
    setActiveItemId(null);
    setActiveTab('review');
    setMode('reviewed');
    setItem(STORAGE_KEYS.LAST_REVIEW, JSON.stringify(result));
    setItem(STORAGE_KEYS.BRIEF_EDITS, JSON.stringify({}));
    setItem(STORAGE_KEYS.CHECKLIST_STATE, JSON.stringify({}));
    setItem(STORAGE_KEYS.QUESTIONS_STATE, JSON.stringify(defaultQuestions));

    const noticeParts = prefixMessage
      ? [prefixMessage]
      : [`Review ready: ${result.items.length} scope items checked.`];
    if (inputText.length > MAX_INPUT_CHARS) {
      noticeParts.push(
        `Only the first ${MAX_INPUT_CHARS.toLocaleString('en-US')} characters were reviewed.`,
      );
    }
    if (result.strippedHeaderCount > 0) {
      noticeParts.push(
        `${result.strippedHeaderCount} forwarded header ${result.strippedHeaderCount === 1 ? 'line' : 'lines'} stripped.`,
      );
    }
    if (result.rejectedQuotes.length > 0) {
      noticeParts.push(
        `Proof Lock blocked ${result.rejectedQuotes.length} unsupported ${result.rejectedQuotes.length === 1 ? 'quote' : 'quotes'}.`,
      );
    }
    announceAndToast(noticeParts.join(' '), 'success');
    scrollResultHeadingOnMobile();
  };

  const handleRawTextChange = (nextValue: string) => {
    setRawText(nextValue);
    setActiveItemId(null);
    setItem(STORAGE_KEYS.DRAFT_TEXT, nextValue);
  };

  const handleLoadSample = (sampleText: string, sampleLabel?: string) => {
    setRawText(sampleText);
    setActiveItemId(null);
    setItem(STORAGE_KEYS.DRAFT_TEXT, sampleText);
    announceAndToast(
      sampleLabel
        ? `Loaded sample: ${sampleLabel}.`
        : 'Sample client message loaded.',
      'info',
    );
  };

  const handleQuickSampleReview = (sampleText: string, sampleTitle: string) => {
    setRawText(sampleText);
    setItem(STORAGE_KEYS.DRAFT_TEXT, sampleText);
    runReview(sampleText, `Loaded and reviewed "${sampleTitle}".`);
  };

  const handleReview = () => {
    runReview(rawText);
  };

  const handleEditRequest = () => {
    setMode('input');
    setActiveItemId(null);
    announceAndToast('Returned to edit mode.', 'info');
  };

  const handleSelectFromCard = (itemId: string) => {
    setActiveItemId(itemId);
    setMarkFocusTrigger((prev) => prev + 1);
  };

  const handleSelectFromMark = (itemId: string) => {
    setActiveTab('review');
    setActiveItemId(itemId);
    setCardFocusTrigger((prev) => prev + 1);
  };

  const handleUpdateItem = (itemId: string, update: TagOverrideUpdate) => {
    if (!reviewResult) {
      return;
    }
    const existingItem = reviewResult.items.find((item) => item.id === itemId);
    const updatedItemLabel = existingItem?.label ?? 'Item';

    const updatedItem = existingItem
      ? applyOverride(existingItem, update.status, update.value)
      : null;

    const nextResult: ReviewResult = {
      ...reviewResult,
      items: reviewResult.items.map((item) =>
        item.id === itemId && updatedItem ? updatedItem : item,
      ),
    };

    setReviewResult(nextResult);
    setItem(STORAGE_KEYS.LAST_REVIEW, JSON.stringify(nextResult));

    if (existingItem) {
      let nextQuestions = questions;
      const matchingQuestion = questions.find(
        (question) => question.itemId === itemId,
      );

      if (update.status === 'confirmed') {
        nextQuestions = questions.filter(
          (question) => question.itemId !== itemId,
        );
      } else if (matchingQuestion) {
        nextQuestions = questions.map((question) =>
          question.itemId === itemId
            ? { ...question, status: update.status }
            : question,
        );
      } else {
        const meta = BRIEF_FIELD_META[existingItem.field];
        const newQuestion: EditableQuestion = {
          id: `q-${existingItem.id}`,
          itemId: existingItem.id,
          field: existingItem.field,
          category: meta.questionCategory,
          status: update.status,
          text:
            existingItem.question && existingItem.question.trim().length > 0
              ? existingItem.question.trim()
              : getFallbackQuestion(existingItem.field, update.status),
          included: true,
        };
        nextQuestions = [...questions, newQuestion].sort(
          (a, b) => QUESTION_PRIORITY[a.field] - QUESTION_PRIORITY[b.field],
        );
      }

      setQuestions(nextQuestions);
      setItem(STORAGE_KEYS.QUESTIONS_STATE, JSON.stringify(nextQuestions));
    }

    if (
      activeItemId === itemId &&
      (update.status === 'missing' || updatedItem?.quote === null)
    ) {
      setActiveItemId(null);
    }
    announceAndToast(
      `Updated ${updatedItemLabel} to ${update.status} (your edit).`,
      'success',
    );
  };

  const handleEditBriefField = (field: ChecklistField, value: string) => {
    const nextEdits: Partial<Record<ChecklistField, string>> = {
      ...briefEdits,
      [field]: value,
    };
    setBriefEdits(nextEdits);
    setItem(STORAGE_KEYS.BRIEF_EDITS, JSON.stringify(nextEdits));
  };

  const handleToggleChecklist = (field: ChecklistField) => {
    const item = reviewResult?.items.find((entry) => entry.field === field);
    const current = checklistState[field] ?? item?.status === 'confirmed';
    const nextState: Partial<Record<ChecklistField, boolean>> = {
      ...checklistState,
      [field]: !current,
    };
    setChecklistState(nextState);
    setItem(STORAGE_KEYS.CHECKLIST_STATE, JSON.stringify(nextState));
    setNotice(
      `${BRIEF_FIELD_META[field].label} marked ${!current ? 'complete' : 'incomplete'}.`,
    );
  };

  const handleResetBriefToDetected = () => {
    setBriefEdits({});
    setChecklistState({});
    setItem(STORAGE_KEYS.BRIEF_EDITS, JSON.stringify({}));
    setItem(STORAGE_KEYS.CHECKLIST_STATE, JSON.stringify({}));
    showToast('Draft brief reset to detected values.', 'info');
  };

  const handleToggleQuestion = (questionId: string) => {
    const nextQuestions = questions.map((question) =>
      question.id === questionId
        ? { ...question, included: !question.included }
        : question,
    );
    setQuestions(nextQuestions);
    setItem(STORAGE_KEYS.QUESTIONS_STATE, JSON.stringify(nextQuestions));
  };

  const handleEditQuestion = (questionId: string, nextText: string) => {
    const nextQuestions = questions.map((question) =>
      question.id === questionId ? { ...question, text: nextText } : question,
    );
    setQuestions(nextQuestions);
    setItem(STORAGE_KEYS.QUESTIONS_STATE, JSON.stringify(nextQuestions));
  };

  const handleMoveQuestion = (questionId: string, direction: 'up' | 'down') => {
    const index = questions.findIndex((question) => question.id === questionId);
    if (index === -1) {
      return;
    }
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= questions.length) {
      return;
    }
    const nextQuestions = [...questions];
    const [moved] = nextQuestions.splice(index, 1);
    nextQuestions.splice(targetIndex, 0, moved);
    setQuestions(nextQuestions);
    setItem(STORAGE_KEYS.QUESTIONS_STATE, JSON.stringify(nextQuestions));
    setNotice(
      `Moved ${moved.category} question to position ${targetIndex + 1}.`,
    );
  };

  const handleResetQuestions = () => {
    if (!reviewResult) {
      return;
    }
    const defaults = buildDefaultQuestions(reviewResult);
    setQuestions(defaults);
    setItem(STORAGE_KEYS.QUESTIONS_STATE, JSON.stringify(defaults));
    showToast('Clarifying questions reset to detected priorities.', 'info');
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
      setItem(STORAGE_KEYS.BRIEF_EDITS, JSON.stringify(briefEdits));
      setItem(STORAGE_KEYS.CHECKLIST_STATE, JSON.stringify(checklistState));
      setItem(STORAGE_KEYS.QUESTIONS_STATE, JSON.stringify(questions));
      announceAndToast(
        'Session only disabled. Data persists locally in this browser.',
        'info',
      );
    } else {
      announceAndToast(
        'Session only enabled. Persisted entries removed.',
        'info',
      );
    }
  };

  const handleClearData = () => {
    clearAllData();
    setSessionOnly(false);
    setRawText('');
    setReviewResult(null);
    setBriefEdits({});
    setChecklistState({});
    setQuestions([]);
    setActiveItemId(null);
    setActiveTab('review');
    setMode('input');
    announceAndToast('All local BriefReady data has been cleared.', 'info');
  };

  const handleTabKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    currentTab: ScopeTab,
  ) => {
    const currentIndex = TAB_ORDER.indexOf(currentTab);
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % TAB_ORDER.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = TAB_ORDER.length - 1;
    }
    if (nextIndex !== null) {
      event.preventDefault();
      const nextTab = TAB_ORDER[nextIndex];
      setActiveTab(nextTab);
      tabRefs.current[nextTab]?.focus();
    }
  };

  const hasData = rawText.length > 0 || reviewResult !== null;
  const confirmedDeliverable = getConfirmedDeliverable(
    reviewResult,
    briefEdits,
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <a
        href="#main-content"
        className="no-print sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[#1E3A8A] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Skip to main content
      </a>

      <Header
        sessionOnly={sessionOnly}
        onToggleSessionOnly={handleToggleSessionOnly}
        onClearData={handleClearData}
        hasData={hasData}
        onOpenStressTest={() => setIsStressTestOpen(true)}
        stressTestButtonRef={stressTestButtonRef}
      />

      <main
        id="main-content"
        className="no-print mx-auto max-w-7xl px-4 py-5 sm:px-6"
      >
        <div role="status" aria-live="polite" className="sr-only">
          {notice}
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[5fr_7fr] lg:items-start">
          <OriginalRequestPanel
            mode={effectiveMode}
            rawText={rawText}
            originalText={reviewResult?.originalText ?? rawText}
            items={reviewResult?.items ?? []}
            onRawTextChange={handleRawTextChange}
            onLoadSample={handleLoadSample}
            onReview={handleReview}
            onEditRequest={handleEditRequest}
            activeItemId={activeItemId}
            onSelectFromMark={handleSelectFromMark}
            onClearHighlight={() => setActiveItemId(null)}
            markFocusTrigger={markFocusTrigger}
          />

          <section
            aria-labelledby="scope-brief-heading"
            className="flex min-w-0 flex-col rounded-xl border border-[#E2E8F0] bg-white shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] px-5 py-3">
              <div className="flex items-center gap-2">
                <ClipboardList
                  className="h-4 w-4 shrink-0 text-[#1E3A8A]"
                  aria-hidden="true"
                />
                <h2
                  ref={resultHeadingRef}
                  id="scope-brief-heading"
                  className="scroll-mt-24 text-base font-semibold text-[#0F172A]"
                >
                  Scope Brief
                </h2>
              </div>
            </div>

            {!reviewResult ? (
              <div className="flex flex-col gap-6 p-5">
                <ol
                  aria-label="How BriefReady works"
                  className="grid grid-cols-1 gap-2 sm:grid-cols-3"
                >
                  {EMPTY_STATE_STEPS.map(({ step, label }) => (
                    <li
                      key={step}
                      className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm font-semibold text-[#0F172A]"
                    >
                      {label}
                    </li>
                  ))}
                </ol>

                <div className="space-y-3">
                  <p className="text-sm text-[#475569]">
                    Paste a client message on the left, or try a synthetic
                    sample right away:
                  </p>
                  <div className="no-print flex flex-wrap gap-2">
                    {SAMPLE_REQUESTS.map((sample) => (
                      <button
                        key={sample.id}
                        type="button"
                        onClick={() =>
                          handleQuickSampleReview(sample.text, sample.title)
                        }
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#0F172A] transition-colors duration-150 hover:border-[#1E3A8A] hover:bg-[#F1F5F9] sm:min-h-[36px]"
                      >
                        <span>{sample.title}</span>
                        <span className="rounded-md bg-[#F1F5F9] px-1.5 py-0.5 text-xs font-medium text-[#475569]">
                          {sample.channel}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <>
                {/* Accessible tablist for Review Cards / Draft Brief / Client Questions */}
                <div
                  role="tablist"
                  aria-label="Scope Brief views"
                  className="grid grid-cols-3 gap-1 border-b border-[#E2E8F0] bg-[#F8FAFC] px-3 pt-2"
                >
                  <button
                    ref={(el) => {
                      tabRefs.current.review = el;
                    }}
                    id="tab-review"
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'review'}
                    aria-controls="panel-review"
                    tabIndex={activeTab === 'review' ? 0 : -1}
                    onClick={() => setActiveTab('review')}
                    onKeyDown={(event) => handleTabKeyDown(event, 'review')}
                    className={`flex min-h-[44px] min-w-0 items-center justify-center gap-1 rounded-t-lg border-x border-t px-2 text-xs font-semibold transition-colors duration-150 sm:min-h-[40px] sm:gap-2 sm:px-3 sm:text-sm ${
                      activeTab === 'review'
                        ? 'border-[#E2E8F0] bg-white text-[#1E3A8A]'
                        : 'border-transparent text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
                    }`}
                  >
                    <ListChecks
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="truncate sm:hidden">Review</span>
                    <span className="hidden truncate sm:inline">
                      Review Cards
                    </span>
                    <span className="hidden rounded-md bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs font-semibold text-[#475569] sm:inline">
                      {reviewResult.items.length}
                    </span>
                  </button>

                  <button
                    ref={(el) => {
                      tabRefs.current.brief = el;
                    }}
                    id="tab-brief"
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'brief'}
                    aria-controls="panel-brief"
                    tabIndex={activeTab === 'brief' ? 0 : -1}
                    onClick={() => setActiveTab('brief')}
                    onKeyDown={(event) => handleTabKeyDown(event, 'brief')}
                    className={`flex min-h-[44px] min-w-0 items-center justify-center gap-1 rounded-t-lg border-x border-t px-2 text-xs font-semibold transition-colors duration-150 sm:min-h-[40px] sm:gap-2 sm:px-3 sm:text-sm ${
                      activeTab === 'brief'
                        ? 'border-[#E2E8F0] bg-white text-[#1E3A8A]'
                        : 'border-transparent text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
                    }`}
                  >
                    <FileEdit
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="truncate sm:hidden">Brief</span>
                    <span className="hidden truncate sm:inline">
                      Draft Brief
                    </span>
                    <span className="rounded-md bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-xs font-semibold text-[#475569]">
                      {checkedDeliverablesCount}/6
                    </span>
                  </button>

                  <button
                    ref={(el) => {
                      tabRefs.current.questions = el;
                    }}
                    id="tab-questions"
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'questions'}
                    aria-controls="panel-questions"
                    tabIndex={activeTab === 'questions' ? 0 : -1}
                    onClick={() => setActiveTab('questions')}
                    onKeyDown={(event) => handleTabKeyDown(event, 'questions')}
                    className={`flex min-h-[44px] min-w-0 items-center justify-center gap-1 rounded-t-lg border-x border-t px-2 text-xs font-semibold transition-colors duration-150 sm:min-h-[40px] sm:gap-2 sm:px-3 sm:text-sm ${
                      activeTab === 'questions'
                        ? 'border-[#E2E8F0] bg-white text-[#1E3A8A]'
                        : 'border-transparent text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
                    }`}
                  >
                    <MessageSquareText
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="truncate sm:hidden">Questions</span>
                    <span className="hidden truncate sm:inline">
                      Client Questions
                    </span>
                    <span className="rounded-md bg-[#ECFDF5] px-1.5 py-0.5 font-mono text-xs font-semibold text-[#065F46]">
                      {includedQuestionsCount}
                    </span>
                  </button>
                </div>

                <div
                  id="panel-review"
                  role="tabpanel"
                  aria-labelledby="tab-review"
                  hidden={activeTab !== 'review'}
                >
                  <ReviewCards
                    reviewResult={reviewResult}
                    activeItemId={activeItemId}
                    onSelectItem={handleSelectFromCard}
                    onUpdateItem={handleUpdateItem}
                    cardFocusTrigger={cardFocusTrigger}
                  />
                </div>

                <div
                  id="panel-brief"
                  role="tabpanel"
                  aria-labelledby="tab-brief"
                  hidden={activeTab !== 'brief'}
                >
                  <EditableBriefPanel
                    reviewResult={reviewResult}
                    briefEdits={briefEdits}
                    checklistState={checklistState}
                    questions={questions}
                    deliverable={confirmedDeliverable}
                    onEditField={handleEditBriefField}
                    onToggleChecklist={handleToggleChecklist}
                    onResetToDetected={handleResetBriefToDetected}
                    onNotify={showToast}
                  />
                </div>

                <div
                  id="panel-questions"
                  role="tabpanel"
                  aria-labelledby="tab-questions"
                  hidden={activeTab !== 'questions'}
                >
                  <QuestionsPanel
                    questions={questions}
                    deliverable={confirmedDeliverable}
                    onToggleQuestion={handleToggleQuestion}
                    onEditQuestion={handleEditQuestion}
                    onMoveQuestion={handleMoveQuestion}
                    onResetQuestions={handleResetQuestions}
                    onNotify={showToast}
                  />
                </div>
              </>
            )}
          </section>
        </div>
      </main>

      <StressTestDrawer
        isOpen={isStressTestOpen}
        onClose={() => setIsStressTestOpen(false)}
        returnFocusRef={stressTestButtonRef}
      />

      {reviewResult && (
        <PrintBriefView
          reviewResult={reviewResult}
          briefEdits={briefEdits}
          checklistState={checklistState}
          questions={questions}
          deliverable={confirmedDeliverable}
        />
      )}

      {/* Level-2 toast notification (zero layout jump) */}
      {toast && (
        <div
          role={toast.tone === 'error' ? 'alert' : 'status'}
          aria-live={toast.tone === 'error' ? 'assertive' : 'polite'}
          className="no-print pointer-events-none fixed bottom-4 left-4 right-4 z-50 flex justify-center sm:left-auto sm:right-6 sm:justify-end"
        >
          <div
            className={`toast-enter pointer-events-auto flex max-w-sm items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg ${TOAST_STYLE[toast.tone]}`}
          >
            {toast.tone === 'success' ? (
              <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : toast.tone === 'error' ? (
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
              className="ml-1 inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-md text-white transition-colors duration-150 hover:bg-white/20 focus-visible:outline-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
