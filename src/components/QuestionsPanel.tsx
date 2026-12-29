import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  HelpCircle,
  MessageSquareText,
  RotateCcw,
} from 'lucide-react';
import { formatClientMessage } from '../data/questionTemplates';
import type { ItemStatus } from '../types/brief';
import type {
  EditableQuestion,
  QuestionCategory,
} from '../utils/briefHelpers';
import { copyTextToClipboard } from '../utils/clipboard';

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

const CATEGORY_BADGE_CLASS: Record<QuestionCategory, string> = {
  Scope: 'bg-blue-50 text-[#1E3A8A] border-blue-200',
  Content: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  Deadline: 'bg-amber-50 text-[#92400E] border-amber-200',
  'Definition of done': 'bg-slate-100 text-slate-800 border-slate-300',
  Style: 'bg-purple-50 text-purple-800 border-purple-200',
  Budget: 'bg-emerald-50 text-[#065F46] border-emerald-200',
};

interface QuestionsPanelProps {
  questions: EditableQuestion[];
  deliverable?: string;
  onToggleQuestion: (questionId: string) => void;
  onEditQuestion: (questionId: string, nextText: string) => void;
  onMoveQuestion: (questionId: string, direction: 'up' | 'down') => void;
  onResetQuestions: () => void;
  onNotify: (message: string, tone?: 'success' | 'info' | 'error') => void;
}

export function QuestionsPanel({
  questions,
  deliverable,
  onToggleQuestion,
  onEditQuestion,
  onMoveQuestion,
  onResetQuestions,
  onNotify,
}: QuestionsPanelProps) {
  const includedTexts = questions
    .filter((question) => question.included)
    .map((question) => question.text);

  const includedCount = includedTexts.filter(
    (text) => text.trim().length > 0,
  ).length;
  const messagePreview =
    includedCount > 0 ? formatClientMessage(includedTexts, deliverable) : '';

  const handleCopyMessage = async () => {
    if (!messagePreview) {
      return;
    }
    const ok = await copyTextToClipboard(messagePreview);
    if (ok) {
      onNotify('Copied to clipboard!', 'success');
    } else {
      onNotify('Could not copy automatically. Select the preview text to copy.', 'error');
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-5 p-4 sm:p-5">
      {/* Priority order legend + reset */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs leading-relaxed text-slate-600">
          Priority order:{' '}
          <strong className="font-semibold text-[#0F172A]">
            Scope → Content → Deadline → Definition of done → Style → Budget
          </strong>
        </p>

        <button
          type="button"
          onClick={onResetQuestions}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
        >
          <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Reset Questions</span>
        </button>
      </div>

      {/* Editable prioritized question list */}
      {questions.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-[#065F46]/25 bg-[#ECFDF5]/60 p-5 text-center">
          <CheckCircle2
            className="h-6 w-6 text-[#065F46]"
            aria-hidden="true"
          />
          <p className="text-sm font-semibold text-[#065F46]">
            No clarifying questions needed
          </p>
          <p className="text-xs text-slate-700">
            Every tracked scope item is currently confirmed. Click Reset Questions
            if you&apos;d like to restore the default list.
          </p>
        </div>
      ) : (
        <ol className="space-y-3" aria-label="Prioritized clarifying questions">
          {questions.map((question, index) => {
            const statusBadge = STATUS_BADGE_CONFIG[question.status];
            const StatusIcon = statusBadge.Icon;
            const checkboxId = `include-${question.id}`;
            const textareaId = `edit-${question.id}`;
            const isFirst = index === 0;
            const isLast = index === questions.length - 1;

            return (
              <li
                key={question.id}
                className={`rounded-lg border p-3 transition-colors ${
                  question.included
                    ? 'border-slate-200 bg-white shadow-sm'
                    : 'border-slate-200/80 bg-slate-50 opacity-80'
                }`}
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <label
                      htmlFor={checkboxId}
                      className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#0F172A]"
                    >
                      <input
                        id={checkboxId}
                        type="checkbox"
                        checked={question.included}
                        onChange={() => onToggleQuestion(question.id)}
                        className="h-4 w-4 shrink-0 rounded border-slate-300 accent-[#065F46]"
                      />
                      <span>#{index + 1}</span>
                    </label>

                    <span
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                        CATEGORY_BADGE_CLASS[question.category]
                      }`}
                    >
                      {question.category}
                    </span>

                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusBadge.badgeClass}`}
                    >
                      <StatusIcon
                        className="h-3 w-3 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{statusBadge.label}</span>
                    </span>
                  </div>

                  <div
                    className="flex items-center gap-1"
                    role="group"
                    aria-label={`Reorder question ${index + 1}`}
                  >
                    <button
                      type="button"
                      onClick={() => onMoveQuestion(question.id, 'up')}
                      disabled={isFirst}
                      aria-label={`Move question ${index + 1} (${question.category}) up`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronUp className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onMoveQuestion(question.id, 'down')}
                      disabled={isLast}
                      aria-label={`Move question ${index + 1} (${question.category}) down`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronDown className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <label htmlFor={textareaId} className="sr-only">
                  Edit question {index + 1} ({question.category})
                </label>
                <textarea
                  id={textareaId}
                  rows={2}
                  value={question.text}
                  onChange={(event) =>
                    onEditQuestion(question.id, event.target.value)
                  }
                  placeholder="Enter a polite clarifying question..."
                  className="w-full resize-y rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm leading-relaxed text-[#0F172A] placeholder:text-slate-400 hover:border-slate-400"
                />
              </li>
            );
          })}
        </ol>
      )}

      {/* Live copy-paste client message preview */}
      <section
        aria-labelledby="message-preview-heading"
        className="rounded-xl border border-[#065F46]/30 bg-[#ECFDF5]/40 p-3.5 sm:p-4"
      >
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessageSquareText
              className="h-4 w-4 shrink-0 text-[#065F46]"
              aria-hidden="true"
            />
            <h3
              id="message-preview-heading"
              className="text-sm font-semibold text-[#0F172A]"
            >
              Copy-Paste Client Message Preview
            </h3>
          </div>
          <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-[#065F46] ring-1 ring-[#065F46]/20">
            {includedCount}{' '}
            {includedCount === 1 ? 'question' : 'questions'} selected
          </span>
        </div>

        <div
          aria-live="polite"
          className="min-h-[110px] whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-white p-3.5 text-sm leading-relaxed text-[#0F172A]"
        >
          {messagePreview ? (
            messagePreview
          ) : (
            <span className="italic text-slate-500">
              Select at least one clarifying question above to generate a
              ready-to-send client message.
            </span>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-slate-600">
            Ready for WhatsApp, Slack, or email.
          </span>

          <button
            type="button"
            onClick={handleCopyMessage}
            disabled={!messagePreview}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#065F46] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#065F46]/90 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 disabled:shadow-none sm:w-auto"
          >
            <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Copy Client Questions</span>
          </button>
        </div>
      </section>
    </div>
  );
}
