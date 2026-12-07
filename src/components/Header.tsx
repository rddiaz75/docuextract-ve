import { Cpu, Eraser, Moon, ScanText, SlidersHorizontal, Sun } from 'lucide-react';
import { AIProvider } from '../types';

interface HeaderProps {
  provider: AIProvider;
  canClear: boolean;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenAISettings: () => void;
  onOpenTemplates: () => void;
  onClearAll: () => void;
}

const PROVIDER_LABELS: Record<AIProvider, string> = {
  mock: 'Simulación',
  gemini: 'Gemini 3.5',
  openai: 'OpenAI Vision',
};

export function Header({
  provider,
  canClear,
  theme,
  onToggleTheme,
  onOpenAISettings,
  onOpenTemplates,
  onClearAll,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant">
      <div className="max-w-6xl mx-auto px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
            <ScanText className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="font-headline text-[15px] sm:text-[16px] font-semibold leading-tight text-light-on-surface whitespace-nowrap truncate">
              DocuExtract VE
            </h1>
            <p className="hidden sm:block text-[12px] leading-[16px] text-light-on-surface-variant truncate">
              Escáner IA · Venezuela
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            title={theme === 'dark' ? 'Cambiar a tema día' : 'Cambiar a tema noche'}
            aria-label={
              theme === 'dark' ? 'Cambiar a tema día' : 'Cambiar a tema noche'
            }
            className="inline-flex items-center justify-center w-11 h-11 sm:w-10 sm:h-10 rounded-lg bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors duration-100 cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-warning" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4 text-light-on-surface-variant" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            disabled={!canClear}
            onClick={onClearAll}
            title={
              canClear
                ? 'Limpiar expediente actual'
                : 'No hay datos para limpiar'
            }
            aria-label="Limpiar expediente"
            className="inline-flex items-center justify-center gap-1.5 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-[40px] px-2.5 sm:px-3 py-2 rounded-lg bg-light-surface-container-low text-light-error border border-light-outline-variant hover:bg-light-error-container/40 disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-100 cursor-pointer"
          >
            <Eraser className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline text-[12px] font-semibold">
              Limpiar
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenAISettings}
            title={`Motor IA: ${PROVIDER_LABELS[provider]}`}
            aria-label={`Motor IA: ${PROVIDER_LABELS[provider]}`}
            className="inline-flex items-center justify-center gap-1.5 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-full bg-light-secondary-container text-light-on-secondary-container text-[12px] font-semibold hover:opacity-90 transition-opacity duration-100 cursor-pointer"
          >
            <Cpu className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">{PROVIDER_LABELS[provider]}</span>
          </button>

          <button
            type="button"
            onClick={onOpenTemplates}
            aria-label="Gestionar plantillas y campos"
            className="inline-flex items-center justify-center gap-1.5 min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-[40px] px-2.5 sm:px-3 py-2 rounded-lg bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container transition-colors duration-100 cursor-pointer"
          >
            <SlidersHorizontal
              className="w-4 h-4 text-light-primary shrink-0"
              aria-hidden="true"
            />
            <span className="hidden sm:inline text-[12px] font-semibold">
              Plantillas
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
