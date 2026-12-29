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
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5 sm:gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#1E3A8A] text-white shadow-sm"
              aria-hidden="true"
            >
              <ShieldCheck className="h-5 w-5" />
            </span>
            <span className="text-lg font-bold tracking-tight text-[#0F172A]">
              BriefReady
            </span>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-[#1E3A8A]">
            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Proof Lock · Local-First</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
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
            className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
              sessionOnly
                ? 'border-[#1E3A8A] bg-blue-50 text-[#1E3A8A]'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <span
              aria-hidden="true"
              className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
                sessionOnly ? 'bg-[#1E3A8A]' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-3 w-3 rounded-full bg-white shadow transition-transform ${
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
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
              hasData || sessionOnly
                ? 'border-red-200 bg-[#FEF2F2] text-[#991B1B] hover:border-red-300 hover:bg-red-100'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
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
