import { useEffect, useMemo, useRef, type RefObject } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  HelpCircle,
  Info,
  Quote,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { ItemStatus } from '../types/brief';
import { STRESS_TEXT, runStressTest } from '../utils/stressCases';

interface StressTestDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  returnFocusRef: RefObject<HTMLButtonElement | null>;
}

const VERDICT_CONFIG: Record<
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
    badgeClass: 'border-[#065F46]/25 bg-[#ECFDF5] text-[#065F46]',
    cardBorderClass: 'border-[#065F46]/25',
    Icon: CheckCircle2,
  },
  unclear: {
    label: 'Unclear',
    badgeClass: 'border-[#92400E]/25 bg-[#FFFBEB] text-[#92400E]',
    cardBorderClass: 'border-[#92400E]/25',
    Icon: HelpCircle,
  },
  missing: {
    label: 'Missing',
    badgeClass: 'border-[#991B1B]/25 bg-[#FEF2F2] text-[#991B1B]',
    cardBorderClass: 'border-[#991B1B]/20',
    Icon: AlertCircle,
  },
};

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
  ).filter((el) => {
    if (
      el.hasAttribute('disabled') ||
      el.getAttribute('aria-hidden') === 'true' ||
      el.hidden ||
      el.closest('[hidden]') !== null
    ) {
      return false;
    }
    const style = window.getComputedStyle(el);
    return style.display !== 'none' && style.visibility !== 'hidden';
  });
}

export function StressTestDrawer({
  isOpen,
  onClose,
  returnFocusRef,
}: StressTestDrawerProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);
  const wasOpenRef = useRef(false);
  const previousFocusedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const results = useMemo(() => (isOpen ? runStressTest() : []), [isOpen]);

  const counts = useMemo(
    () =>
      results.reduce(
        (acc, entry) => {
          acc[entry.verdict] += 1;
          return acc;
        },
        { confirmed: 0, unclear: 0, missing: 0 },
      ),
    [results],
  );

  useEffect(() => {
    if (isOpen) {
      if (!wasOpenRef.current) {
        previousFocusedRef.current =
          document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null;
      }
      wasOpenRef.current = true;

      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';

      const focusTarget = closeButtonRef.current ?? dialogRef.current;
      focusTarget?.focus();

      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          onCloseRef.current();
          return;
        }

        if (event.key !== 'Tab' || !dialogRef.current) {
          return;
        }

        const focusable = getFocusableElements(dialogRef.current);
        if (focusable.length === 0) {
          event.preventDefault();
          dialogRef.current.focus();
          return;
        }

        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement as HTMLElement | null;
        const isInside = active !== null && dialogRef.current.contains(active);

        if (event.shiftKey) {
          if (!isInside || active === first || active === dialogRef.current) {
            event.preventDefault();
            last.focus();
          }
        } else if (!isInside || active === last || active === dialogRef.current) {
          event.preventDefault();
          first.focus();
        }
      };

      document.addEventListener('keydown', handleKeyDown);
      return () => {
        document.body.style.overflow = previousOverflow;
        document.removeEventListener('keydown', handleKeyDown);
      };
    }

    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      const restoreTarget =
        returnFocusRef.current ?? previousFocusedRef.current;
      previousFocusedRef.current = null;
      restoreTarget?.focus();
    }
  }, [isOpen, returnFocusRef]);

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="presentation">
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="presentation"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-[#0F172A]/45 backdrop-blur-[1px]"
      />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="stress-test-title"
        aria-describedby="stress-test-note"
        tabIndex={-1}
        className="drawer-enter relative z-10 flex h-full w-full max-w-lg flex-col bg-white shadow-2xl focus:outline-none"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] px-4 py-3.5 sm:px-5">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-3.5 sm:px-5">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-blue-50 text-[#1E3A8A]"
                aria-hidden="true"
              >
                <ShieldAlert className="h-4 w-4" />
              </span>
              <h2
                id="stress-test-title"
                className="text-base font-bold text-[#0F172A]"
              >
                Try to fool Proof Lock
              </h2>
            </div>

            <span className="inline-flex items-center gap-1 rounded-md border border-[#1E3A8A]/20 bg-blue-50 px-2 py-0.5 text-xs font-medium text-[#1E3A8A]">
            <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-[#1E3A8A]">
              Simulated claims
            </span>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close stress test drawer"
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white text-[#475569] transition-colors duration-150 hover:bg-[#F8FAFC] hover:text-[#0F172A] sm:min-h-[36px] sm:min-w-[36px]"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 hover:text-[#0F172A]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
          <div
            id="stress-test-note"
            className="flex items-start gap-2.5 rounded-lg border border-[#1E3A8A]/20 bg-blue-50 p-3 text-xs leading-relaxed text-[#1E3A8A] sm:text-sm"
            className="flex items-start gap-2.5 rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs leading-relaxed text-[#1E3A8A] sm:text-sm"
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p className="min-w-0 break-words">
              Proof Lock checks that the words are really there. It cannot tell
              whether they mean what a field says, so you still review.
            </p>
          </div>

          <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-[#475569]">
          <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-600">
              Simulated client message
            </p>
            <p className="break-words text-sm font-medium text-[#0F172A]">
              {STRESS_TEXT}
            </p>
          </div>

          <div
            aria-label="Simulated verdict summary"
            className="flex flex-wrap gap-2"
          >
            <span className="inline-flex items-center gap-1 rounded-md border border-[#991B1B]/25 bg-[#FEF2F2] px-2.5 py-1 text-xs font-medium text-[#991B1B]">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{counts.missing} Missing</span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-[#92400E]/25 bg-[#FFFBEB] px-2.5 py-1 text-xs font-medium text-[#92400E]">
              <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{counts.unclear} Unclear</span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-[#065F46]/25 bg-[#ECFDF5] px-2.5 py-1 text-xs font-medium text-[#065F46]">
            <span className="inline-flex items-center gap-1 rounded-full border border-[#991B1B]/25 bg-[#FEF2F2] px-2.5 py-1 text-xs font-medium text-[#991B1B]">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{counts.missing} Missing</span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#92400E]/25 bg-[#FFFBEB] px-2.5 py-1 text-xs font-medium text-[#92400E]">
              <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{counts.unclear} Unclear</span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#065F46]/25 bg-[#ECFDF5] px-2.5 py-1 text-xs font-medium text-[#065F46]">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{counts.confirmed} Confirmed</span>
            </span>
          </div>

          <ul className="space-y-3" aria-label="Simulated claims">
            {results.map((entry) => {
              const config = VERDICT_CONFIG[entry.verdict];
              const VerdictIcon = config.Icon;
              const explanation =
                entry.why.trim().length > 0
                  ? entry.why
                  : 'Exact verbatim quote verified and value matches the quote.';

              return (
                <li
                  key={entry.label}
                  className={`rounded-xl border bg-white p-3.5 shadow-sm ${config.cardBorderClass}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="min-w-0 break-words text-sm font-semibold text-[#0F172A]">
                      {entry.label}
                    </h3>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold ${config.badgeClass}`}
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${config.badgeClass}`}
                    >
                      <VerdictIcon
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{config.label}</span>
                    </span>
                  </div>

                  <dl className="mt-2.5 space-y-1.5 text-xs sm:text-sm">
                    <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
                      <dt className="shrink-0 font-medium text-[#475569]">
                      <dt className="shrink-0 font-medium text-slate-600">
                        Claimed value:
                      </dt>
                      <dd className="min-w-0 break-words font-semibold text-[#0F172A]">
                        {entry.value}
                      </dd>
                    </div>
                    <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
                      <dt className="inline-flex shrink-0 items-center gap-1 font-medium text-[#475569]">
                        <Quote className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>Cited quote:</span>
                      </dt>
                      <dd className="min-w-0 break-words text-[#0F172A]">
                      <dt className="inline-flex shrink-0 items-center gap-1 font-medium text-slate-600">
                        <Quote className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>Cited quote:</span>
                      </dt>
                      <dd className="min-w-0 break-words text-slate-800">
                        &ldquo;{entry.quote}&rdquo;
                      </dd>
                    </div>
                  </dl>

                  <p className="mt-2.5 rounded-lg bg-[#F8FAFC] px-2.5 py-2 text-xs leading-relaxed text-[#475569]">
                  <p className="mt-2.5 rounded-lg bg-[#F8FAFC] px-2.5 py-2 text-xs leading-relaxed text-slate-700">
                    {explanation}
                  </p>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 sm:px-5">
          <p className="min-w-0 text-xs text-[#475569]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-[#F8FAFC] px-4 py-3 sm:px-5">
          <p className="min-w-0 text-xs text-slate-600">
            Simulated only &mdash; your brief and local storage stay unchanged.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white px-4 text-xs font-semibold text-[#0F172A] transition-colors duration-150 hover:bg-[#F1F5F9] sm:min-h-[36px] sm:text-sm"
            className="inline-flex shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-slate-50 sm:text-sm"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
