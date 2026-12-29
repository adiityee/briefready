import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  FileEdit,
  HelpCircle,
  Info,
  ListChecks,
  MessageSquareText,
  ShieldCheck,
  X,
} from 'lucide-react';
import { EditableBriefPanel } from './components/EditableBriefPanel';
import { Header } from './components/Header';
import {
  OriginalRequestPanel,
  type HighlightRange,
} from './components/OriginalRequestPanel';
import { QuestionsPanel } from './components/QuestionsPanel';
import {
  ReviewCards,
  type TagOverrideUpdate,
} from './components/ReviewCards';
import { StressTestDrawer } from './components/StressTestDrawer';
import { QUESTION_PRIORITY } from './data/questionTemplates';
import { analyzeRequest } from './engine/analyzeRequest';
import type { ChecklistField, ReviewResult } from './types/brief';
import {
  BRIEF_FIELD_META,
  DELIVERABLES_CHECKLIST_FIELDS,
  buildDefaultQuestions,
  getFallbackQuestion,
  type EditableQuestion,
} from './utils/briefHelpers';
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

const EMPTY_STATE_BADGES = [
  {
    key: 'confirmed',
    label: 'Confirmed',
    badgeClass: 'border-[#065F46]/25 bg-[#ECFDF5] text-[#065F46]',
    Icon: CheckCircle2,
  },
  {
    key: 'unclear',
    label: 'Unclear',
    badgeClass: 'border-[#92400E]/25 bg-[#FFFBEB] text-[#92400E]',
    Icon: HelpCircle,
  },
  {
    key: 'missing',
    label: 'Missing',
    badgeClass: 'border-[#991B1B]/25 bg-[#FEF2F2] text-[#991B1B]',
    Icon: AlertCircle,
  },
] as const;

const TAB_ORDER: readonly ScopeTab[] = ['review', 'brief', 'questions'];

const TOAST_STYLE: Record<ToastTone, string> = {
  success: 'bg-[#065F46] text-white border-[#065F46]',
  info: 'bg-[#1E3A8A] text-white border-[#1E3A8A]',
  error: 'bg-[#991B1B] text-white border-[#991B1B]',
};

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
  const [focusTrigger, setFocusTrigger] = useState<number>(0);
  const [notice, setNotice] = useState<string>('');
  const [toast, setToast] = useState<ToastState | null>(null);
  const [isStressTestOpen, setIsStressTestOpen] = useState<boolean>(false);
  const stressTestButtonRef = useRef<HTMLButtonElement | null>(null);
  const tabRefs = useRef<Partial<Record<ScopeTab, HTMLButtonElement | null>>>(
    {},
  );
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

  const effectiveMode: 'input' | 'reviewed' =
    mode === 'reviewed' && reviewResult !== null ? 'reviewed' : 'input';

  const activeItem =
    reviewResult?.items.find((item) => item.id === activeItemId) ?? null;

  const highlightRange: HighlightRange | null =
    activeItem &&
    (activeItem.status === 'confirmed' || activeItem.status === 'unclear') &&
    activeItem.start !== null &&
    activeItem.end !== null &&
    activeItem.quote !== null &&
    reviewResult?.originalText.slice(activeItem.start, activeItem.end) ===
      activeItem.quote
      ? {
          start: activeItem.start,
          end: activeItem.end,
          status: activeItem.status,
          label: activeItem.label,
        }
      : null;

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
    setToast({ message, tone, id: toastCounterRef.current });
  };

  const handleRawTextChange = (nextValue: string) => {
    setRawText(nextValue);
    setItem(STORAGE_KEYS.DRAFT_TEXT, nextValue);
  };

  const handleLoadSample = (sampleText: string, sampleLabel?: string) => {
    setRawText(sampleText);
    setItem(STORAGE_KEYS.DRAFT_TEXT, sampleText);
    setNotice(
      sampleLabel
        ? `Loaded sample: ${sampleLabel}.`
        : 'Sample client message loaded.',
    );
  };

  const handleReview = () => {
    if (rawText.trim().length === 0) {
      return;
    }
    const result = analyzeRequest(rawText);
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
    const noticeParts = [
      `Review ready: ${result.items.length} scope items checked.`,
    ];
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
    setNotice(noticeParts.join(' '));
  };

  const handleEditRequest = () => {
    setMode('input');
    setActiveItemId(null);
    setNotice('Returned to edit mode.');
  };

  const handleSelectItem = (itemId: string) => {
    setActiveItemId(itemId);
    setFocusTrigger((prev) => prev + 1);
  };

  const handleUpdateItem = (itemId: string, update: TagOverrideUpdate) => {
    if (!reviewResult) {
      return;
    }
    const existingItem = reviewResult.items.find((item) => item.id === itemId);
    const updatedItemLabel = existingItem?.label ?? 'Item';

    const nextResult: ReviewResult = {
      ...reviewResult,
      items: reviewResult.items.map((item) =>
        item.id === itemId
          ? {
              ...item,
              status: update.status,
              value: update.value,
              userEdited: true,
            }
          : item,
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

    if (update.status === 'missing' && activeItemId === itemId) {
      setActiveItemId(null);
    }
    setNotice(`Updated ${updatedItemLabel} to ${update.status} (manual edit).`);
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
      setNotice(
        'Session only disabled. Drafts, edits, and checklist persist locally in this browser.',
      );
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
    setBriefEdits({});
    setChecklistState({});
    setQuestions([]);
    setActiveItemId(null);
    setActiveTab('review');
    setMode('input');
    setToast(null);
    setNotice('All local BriefReady data has been cleared.');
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
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[#1E3A8A] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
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
        className="mx-auto max-w-7xl px-3.5 py-5 sm:px-6 sm:py-6"
      >
        <div role="status" aria-live="polite" className="sr-only">
          {notice}
        </div>

        {notice && (
          <div className="mb-4 flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-medium text-[#1E3A8A] sm:text-sm">
            <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 break-words">{notice}</span>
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
            onClearHighlight={() => setActiveItemId(null)}
            focusTrigger={focusTrigger}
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
                  Placeholder preview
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
                    Paste a client message or choose a sample from the dropdown,
                    then click{' '}
                    <strong className="font-semibold text-[#0F172A]">
                      Review Request
                    </strong>{' '}
                    to inspect quote-verified items, edit the brief, and copy
                    clarifying questions.
                  </p>
                </div>
                <div className="mt-2 flex flex-wrap justify-center gap-2">
                  {EMPTY_STATE_BADGES.map(({ key, label, badgeClass, Icon }) => (
                    <span
                      key={key}
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium ${badgeClass}`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{label}</span>
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {/* Accessible tablist for Review Cards / Draft Brief / Client Questions */}
                <div
                  role="tablist"
                  aria-label="Scope Brief views"
                  className="grid grid-cols-3 border-b border-slate-200 bg-[#F8FAFC] px-2 pt-2 sm:px-3"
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
                    className={`flex min-w-0 items-center justify-center gap-1.5 rounded-t-lg border-x border-t px-2 py-2 text-xs font-semibold transition-colors sm:px-3 sm:text-sm ${
                      activeTab === 'review'
                        ? 'border-slate-200 bg-white text-[#1E3A8A] shadow-sm'
                        : 'border-transparent text-slate-600 hover:bg-slate-100 hover:text-[#0F172A]'
                    }`}
                  >
                    <ListChecks
                      className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4"
                      aria-hidden="true"
                    />
                    <span className="truncate sm:hidden">Review</span>
                    <span className="hidden truncate sm:inline">
                      Review Cards
                    </span>
                    <span className="hidden rounded-full bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700 sm:inline">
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
                    className={`flex min-w-0 items-center justify-center gap-1.5 rounded-t-lg border-x border-t px-2 py-2 text-xs font-semibold transition-colors sm:px-3 sm:text-sm ${
                      activeTab === 'brief'
                        ? 'border-slate-200 bg-white text-[#1E3A8A] shadow-sm'
                        : 'border-transparent text-slate-600 hover:bg-slate-100 hover:text-[#0F172A]'
                    }`}
                  >
                    <FileEdit
                      className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4"
                      aria-hidden="true"
                    />
                    <span className="truncate sm:hidden">Brief</span>
                    <span className="hidden truncate sm:inline">
                      Draft Brief
                    </span>
                    <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 sm:text-[11px]">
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
                    className={`flex min-w-0 items-center justify-center gap-1.5 rounded-t-lg border-x border-t px-2 py-2 text-xs font-semibold transition-colors sm:px-3 sm:text-sm ${
                      activeTab === 'questions'
                        ? 'border-slate-200 bg-white text-[#065F46] shadow-sm'
                        : 'border-transparent text-slate-600 hover:bg-slate-100 hover:text-[#0F172A]'
                    }`}
                  >
                    <MessageSquareText
                      className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4"
                      aria-hidden="true"
                    />
                    <span className="truncate sm:hidden">Questions</span>
                    <span className="hidden truncate sm:inline">
                      Client Questions
                    </span>
                    <span className="rounded-full bg-[#ECFDF5] px-1.5 py-0.5 text-[10px] font-semibold text-[#065F46] sm:text-[11px]">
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
                    onSelectItem={handleSelectItem}
                    onUpdateItem={handleUpdateItem}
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

      {/* Accessible toast notification for clipboard & reset feedback */}
      {toast && (
        <div
          role={toast.tone === 'error' ? 'alert' : 'status'}
          aria-live={toast.tone === 'error' ? 'assertive' : 'polite'}
          className="fixed bottom-4 left-4 right-4 z-50 flex justify-center sm:left-auto sm:right-6 sm:justify-end"
        >
          <div
            className={`toast-enter flex max-w-sm items-center gap-2.5 rounded-lg border px-4 py-2.5 text-sm font-medium shadow-lg ${TOAST_STYLE[toast.tone]}`}
          >
            {toast.tone === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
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
              className="ml-1 rounded p-0.5 text-white/90 hover:bg-white/20 hover:text-white focus-visible:outline-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
