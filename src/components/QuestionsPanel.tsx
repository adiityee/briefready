import {
  AlertCircle,
  Check,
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
    Icon: typeof Check;
  }
> = {
  confirmed: {
    label: 'Confirmed',
    badgeClass: 'border-[#065F46]/25 bg-[#ECFDF5] text-[#065F46]',
    Icon: Check,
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
  Scope: 'bg-[#F1F5F9] text-[#1E3A8A] border-[#E2E8F0]',
  Content: 'bg-[#F1F5F9] text-[#0F172A] border-[#E2E8F0]',
  Deadline: 'bg-[#FFFBEB] text-[#92400E] border-[#92400E]/25',
  'Definition of done': 'bg-[#F1F5F9] text-[#0F172A] border-[#E2E8F0]',
  Style: 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]',
  Budget: 'bg-[#ECFDF5] text-[#065F46] border-[#065F46]/25',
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
      onNotify(
        'Could not copy automatically. Select the preview text to copy.',
        'error',
      );
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-4 p-5">
      {/* Priority order legend + reset */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs leading-relaxed text-[#475569]">
          Priority:{' '}
          <strong className="font-semibold text-[#0F172A]">
            Scope → Content → Deadline → Definition of done → Style → Budget
          </strong>
        </p>

        <button
          type="button"
          onClick={onResetQuestions}
          className="no-print inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-medium text-[#0F172A] transition-colors duration-150 hover:bg-[#F8FAFC] sm:min-h-[32px]"
        >
          <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Reset Questions</span>
        </button>
      </div>

      {/* Editable prioritized question list */}
      {questions.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-[#065F46]/25 bg-[#ECFDF5] p-5 text-center">
          <Check className="h-6 w-6 text-[#065F46]" aria-hidden="true" />
          <p className="text-sm font-semibold text-[#065F46]">
            No clarifying questions needed
          </p>
          <p className="text-xs text-[#475569]">
            Every tracked scope item is currently confirmed. Click Reset
            Questions if you&apos;d like to restore the default list.
          </p>
        </div>
      ) : (
        <ol className="space-y-2" aria-label="Prioritized clarifying questions">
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
                className={`rounded-lg border p-3 transition-colors duration-150 ${
                  question.included
                    ? 'border-[#E2E8F0] bg-white'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] opacity-75'
                }`}
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <label
                      htmlFor={checkboxId}
                      className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-semibold text-[#0F172A] sm:min-h-0"
                    >
                      <input
                        id={checkboxId}
                        type="checkbox"
                        checked={question.included}
                        onChange={() => onToggleQuestion(question.id)}
                        className="h-4 w-4 shrink-0 rounded-md border-[#E2E8F0] accent-[#1E3A8A]"
                      />
                      <span className="font-mono">#{index + 1}</span>
                    </label>

                    <span
                      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${
                        CATEGORY_BADGE_CLASS[question.category]
                      }`}
                    >
                      {question.category}
                    </span>

                    <span
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold ${statusBadge.badgeClass}`}
                    >
                      <StatusIcon
                        className="h-3.5 w-3.5 shrink-0"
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
                      className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#0F172A] transition-colors duration-150 hover:bg-[#F1F5F9] disabled:cursor-not-allowed disabled:opacity-40 sm:h-8 sm:w-8"
                    >
                      <ChevronUp className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onMoveQuestion(question.id, 'down')}
                      disabled={isLast}
                      aria-label={`Move question ${index + 1} (${question.category}) down`}
                      className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#0F172A] transition-colors duration-150 hover:bg-[#F1F5F9] disabled:cursor-not-allowed disabled:opacity-40 sm:h-8 sm:w-8"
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
                  className="w-full resize-y rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm leading-relaxed text-[#0F172A] placeholder:text-[#475569] transition-colors duration-150 hover:border-[#475569]"
                />
              </li>
            );
          })}
        </ol>
      )}

      {/* Live copy-paste client message preview */}
      <section
        aria-labelledby="message-preview-heading"
        className="rounded-xl border border-[#E2E8F0] bg-[#F1F5F9] p-4"
      >
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessageSquareText
              className="h-4 w-4 shrink-0 text-[#1E3A8A]"
              aria-hidden="true"
            />
            <h3
              id="message-preview-heading"
              className="text-base font-semibold text-[#0F172A]"
            >
              Client Message Preview
            </h3>
          </div>
          <span className="rounded-md border border-[#E2E8F0] bg-white px-2 py-0.5 font-mono text-xs font-semibold text-[#475569]">
            {includedCount} selected
          </span>
        </div>

        <div
          aria-live="polite"
          className="min-h-[100px] whitespace-pre-wrap break-words rounded-lg border border-[#E2E8F0] bg-white p-3 text-sm leading-relaxed text-[#0F172A]"
        >
          {messagePreview ? (
            messagePreview
          ) : (
            <span className="italic text-[#475569]">
              Select at least one clarifying question above to generate a
              ready-to-send client message.
            </span>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-[#475569]">
            Ready for WhatsApp, Slack, or email.
          </span>

          <button
            type="button"
            onClick={handleCopyMessage}
            disabled={!messagePreview}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#1E3A8A] px-4 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#1E40AF] disabled:cursor-not-allowed disabled:bg-[#E2E8F0] disabled:text-[#475569] sm:min-h-[40px] sm:w-auto"
          >
            <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Copy Client Questions</span>
          </button>
        </div>
      </section>
    </div>
  );
}
