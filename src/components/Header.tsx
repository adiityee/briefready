import type { RefObject } from 'react';
import { Lock, ShieldAlert, ShieldCheck, Trash2 } from 'lucide-react';

interface HeaderProps {
  sessionOnly: boolean;
  onToggleSessionOnly: () => void;
  onClearData: () => void;
  hasData: boolean;
  onOpenStressTest: () => void;
  stressTestButtonRef: RefObject<HTMLButtonElement | null>;
}

export function Header({
  sessionOnly,
  onToggleSessionOnly,
  onClearData,
  hasData,
  onOpenStressTest,
  stressTestButtonRef,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-[#E2E8F0] bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1E3A8A] text-white"
              aria-hidden="true"
            >
              <ShieldCheck className="h-4 w-4" />
            </span>
            <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">
              BriefReady
            </h1>
          </div>

          <span className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-[#F1F5F9] px-2 py-1 text-xs font-medium text-[#475569]">
            <Lock className="h-3.5 w-3.5 shrink-0 text-[#1E3A8A]" aria-hidden="true" />
            <span>Proof Lock · Local-First</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            ref={stressTestButtonRef}
            type="button"
            onClick={onOpenStressTest}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#1E3A8A]/25 bg-blue-50 px-3 text-xs font-medium text-[#1E3A8A] transition-colors duration-150 hover:border-[#1E3A8A]/45 hover:bg-blue-100 sm:min-h-[36px]"
          >
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Try to fool Proof Lock</span>
          </button>

          <button
            ref={stressTestButtonRef}
            type="button"
            onClick={onOpenStressTest}
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-medium text-[#1E3A8A] transition-colors hover:border-[#1E3A8A]/40 hover:bg-blue-100 sm:text-sm"
          >
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Try to fool Proof Lock</span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={sessionOnly}
            aria-label="Session only mode"
            onClick={onToggleSessionOnly}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-3 text-xs font-medium transition-colors duration-150 sm:min-h-[36px] ${
              sessionOnly
                ? 'border-[#1E3A8A] bg-blue-50 text-[#1E3A8A]'
                : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]'
            }`}
          >
            <span
              aria-hidden="true"
              className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-md transition-colors duration-150 ${
                sessionOnly ? 'bg-[#1E3A8A]' : 'bg-[#CBD5E1]'
              }`}
            >
              <span
                className={`inline-block h-3 w-3 rounded-md bg-white transition-transform duration-150 ${
                  sessionOnly ? 'translate-x-3.5' : 'translate-x-0.5'
                }`}
              />
            </span>
            <span>Session only</span>
          </button>

          <button
            type="button"
            onClick={onClearData}
            aria-label="Clear Data"
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-3 text-xs font-medium transition-colors duration-150 sm:min-h-[36px] ${
              hasData || sessionOnly
                ? 'border-[#991B1B]/25 bg-[#FEF2F2] text-[#991B1B] hover:border-[#991B1B]/40'
                : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F8FAFC]'
            }`}
          >
            <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Clear Data</span>
          </button>
        </div>
      </div>
    </header>
  );
}
