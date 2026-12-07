import { useEffect, useState } from 'react';
import { Check, Copy, Eye, EyeOff, Save, X } from 'lucide-react';
import { AIConfig, AIProvider, DocumentTemplate } from '../types';
import { buildSystemPrompt } from '../services/systemPrompt';
import { copyTextToClipboard } from '../utils/exportHelpers';

interface AISettingsModalProps {
  isOpen: boolean;
  config: AIConfig;
  activeTemplate: DocumentTemplate;
  onClose: () => void;
  onSaveConfig: (next: AIConfig) => void;
}

export function AISettingsModal({
  isOpen,
  config,
  activeTemplate,
  onClose,
  onSaveConfig,
}: AISettingsModalProps) {
  const [provider, setProvider] = useState<AIProvider>(config.provider);
  const [apiKey, setApiKey] = useState(config.apiKey);
  const [googleMapsApiKey, setGoogleMapsApiKey] = useState(
    config.googleMapsApiKey || ''
  );
  const [showKey, setShowKey] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setProvider(config.provider);
    setApiKey(config.apiKey);
    setGoogleMapsApiKey(config.googleMapsApiKey || '');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, config, onClose]);

  if (!isOpen) return null;

  const systemPrompt = buildSystemPrompt(activeTemplate);

  const handleSave = () => {
    onSaveConfig({
      ...config,
      provider,
      apiKey,
      googleMapsApiKey,
    });
    onClose();
  };

  const handleCopyPrompt = async () => {
    const ok = await copyTextToClipboard(systemPrompt);
    if (ok) {
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 1500);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Configuración de IA y System Prompt"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[92vh] bg-light-surface-container-lowest rounded-t-2xl sm:rounded-xl border border-light-outline-variant flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="px-4 py-3 border-b border-light-outline-variant flex items-center justify-between gap-2 bg-light-surface">
          <div>
            <h2 className="font-headline text-[18px] font-bold text-light-on-surface">
              Motor de IA y System Prompt
            </h2>
            <p className="text-[12px] text-light-on-surface-variant">
              Google Gemini 3.5 Flash-Lite, OpenAI Vision o Modo Simulación VE
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar configuración"
            className="w-10 h-10 rounded-lg bg-light-surface-container-low border border-light-outline-variant flex items-center justify-center hover:bg-light-surface-container cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
          {/* Selección de Proveedor */}
          <div className="flex flex-col gap-2" role="radiogroup" aria-label="Proveedor de IA">
            {(
              [
                {
                  id: 'mock',
                  title: 'Modo Simulación (Mock Data VE)',
                  desc: 'Sin API Key. Ideal para probar RIF, Cédula y Facturas venezolanas.',
                },
                {
                  id: 'gemini',
                  title: 'Google Gemini (gemini-3.5-flash-lite)',
                  desc: 'Soporte nativo para imágenes y PDFs con JSON estricto.',
                },
                {
                  id: 'openai',
                  title: 'OpenAI Vision (gpt-4o)',
                  desc: 'Extracción multimodal de alta precisión para imágenes.',
                },
              ] as const
            ).map((opt) => (
              <label
                key={opt.id}
                className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                  provider === opt.id
                    ? 'bg-light-secondary-container/40 border-light-secondary'
                    : 'bg-light-surface-container-low border-light-outline-variant hover:bg-light-surface-container'
                }`}
              >
                <input
                  type="radio"
                  name="ai-provider"
                  value={opt.id}
                  checked={provider === opt.id}
                  onChange={() => setProvider(opt.id)}
                  className="mt-1 accent-light-primary"
                />
                <div className="flex flex-col gap-0.5">
                  <span className="font-headline text-[14px] font-semibold text-light-on-surface">
                    {opt.title}
                  </span>
                  <span className="text-[12px] text-light-on-surface-variant">
                    {opt.desc}
                  </span>
                </div>
              </label>
            ))}
          </div>

          {/* API Key */}
          {provider !== 'mock' && (
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="config-api-key"
                className="text-[12px] font-semibold text-light-on-surface-variant"
              >
                API Key (Guardada localmente en tu navegador)
              </label>
              <div className="flex items-stretch gap-2">
                <input
                  id="config-api-key"
                  type={showKey ? 'text' : 'password'}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={
                    provider === 'gemini' ? 'AIzaSy...' : 'sk-proj-...'
                  }
                  className="flex-1 min-w-0 min-h-[44px] px-3 rounded-lg bg-light-surface-container-low border border-light-outline-variant font-mono text-[13px]"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((s) => !s)}
                  aria-label="Mostrar u ocultar API Key"
                  className="w-11 min-h-[44px] rounded-lg bg-light-surface-container-low border border-light-outline-variant flex items-center justify-center cursor-pointer"
                >
                  {showKey ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Google Maps API Key (opcional) */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="config-gmaps-key"
              className="text-[12px] font-semibold text-light-on-surface-variant"
            >
              Google Maps API Key (Opcional — para completar direcciones y puntos de referencia)
            </label>
            <input
              id="config-gmaps-key"
              type="password"
              value={googleMapsApiKey}
              onChange={(e) => setGoogleMapsApiKey(e.target.value)}
              placeholder="AIzaSy... (si se deja vacío, usa OpenStreetMap + IPOSTEL)"
              className="min-h-[44px] px-3 rounded-lg bg-light-surface-container-low border border-light-outline-variant font-mono text-[13px]"
            />
          </div>

          {/* System Prompt Exacto */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-headline text-[14px] font-semibold text-light-on-surface">
                System Prompt Activo ({activeTemplate.name})
              </span>
              <button
                type="button"
                onClick={handleCopyPrompt}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold cursor-pointer ${
                  copiedPrompt
                    ? 'bg-success text-on-success'
                    : 'bg-light-surface-container text-light-on-surface border border-light-outline-variant'
                }`}
              >
                {copiedPrompt ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>¡Copiado!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copiar Prompt</span>
                  </>
                )}
              </button>
            </div>
            <pre className="max-h-[220px] overflow-auto p-3 rounded-xl bg-light-surface-container-low border border-light-outline-variant font-mono text-[11px] leading-relaxed text-light-on-surface whitespace-pre-wrap">
              {systemPrompt}
            </pre>
          </div>
        </div>

        <footer className="px-4 py-3 border-t border-light-outline-variant bg-light-surface flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-lg border border-light-outline-variant text-[13px] font-semibold cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-lg bg-light-primary text-light-on-primary shadow-[inset_0_-2px_0_rgba(0,0,0,0.2)] font-headline text-[14px] font-semibold cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Guardar Configuración</span>
          </button>
        </footer>
      </div>
    </div>
  );
}
