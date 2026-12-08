import { useEffect, useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function InstallAppBanner() {
  const { canPromptNative, isInstalled, isIOS, promptInstall } =
    usePWAInstall();
  const [dismissed, setDismissed] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);

  useEffect(() => {
    if (!showGuideModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowGuideModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showGuideModal]);

  if (isInstalled || dismissed) return null;

  const handleInstallClick = async () => {
    if (canPromptNative) {
      const outcome = await promptInstall();
      if (outcome === 'accepted') {
        setDismissed(true);
        return;
      }
    }
    setShowGuideModal(true);
  };

  return (
    <>
      <div className="bg-light-secondary-container/45 border-b border-light-secondary/30">
        <div className="max-w-6xl mx-auto px-4 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Smartphone
              className="w-4 h-4 text-light-secondary shrink-0"
              aria-hidden="true"
            />
            <p className="text-[12px] font-medium text-light-on-surface truncate">
              Instala <strong>DocuExtract VE</strong> como app en tu teléfono
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleInstallClick}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-light-secondary text-light-on-secondary text-[12px] font-headline font-semibold hover:opacity-95 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Instalar App</span>
            </button>
            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label="Ocultar aviso de instalación"
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-light-on-surface-variant hover:bg-light-surface-container cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Cómo instalar DocuExtract VE en tu teléfono"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="w-full max-w-md bg-light-surface-container-lowest rounded-t-2xl sm:rounded-xl border border-light-outline-variant p-4 flex flex-col gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <header className="flex items-center justify-between gap-2 pb-2 border-b border-light-outline-variant">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-light-primary" />
                <h2 className="font-headline text-[16px] font-bold text-light-on-surface">
                  Instalar en tu Teléfono
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="Cerrar instrucciones"
                className="w-9 h-9 rounded-lg bg-light-surface-container-low border border-light-outline-variant flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </header>

            {isIOS ? (
              <ol className="text-[13px] text-light-on-surface space-y-2.5 leading-relaxed">
                <li>
                  1. Abre esta página en <strong>Safari</strong> y toca el botón{' '}
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-light-surface-container font-semibold">
                    <Share className="w-3.5 h-3.5" /> Compartir
                  </span>{' '}
                  en la barra inferior.
                </li>
                <li>
                  2. Desliza hacia abajo y toca{' '}
                  <strong>&ldquo;Agregar a pantalla de inicio&rdquo;</strong>.
                </li>
                <li>
                  3. Pulsa <strong>Agregar</strong> y tendrás el ícono de{' '}
                  <strong>DocuExtract VE</strong> en tu iPhone.
                </li>
              </ol>
            ) : (
              <div className="text-[13px] text-light-on-surface space-y-2.5 leading-relaxed">
                <p>
                  <strong>Android (Chrome / Edge):</strong> toca el menú{' '}
                  <strong>⋮</strong> arriba a la derecha y selecciona{' '}
                  <strong>&ldquo;Instalar aplicación&rdquo;</strong> o{' '}
                  <strong>&ldquo;Agregar a la pantalla principal&rdquo;</strong>.
                </p>
                <p>
                  <strong>iPhone (Safari):</strong> toca{' '}
                  <strong>Compartir</strong> y elige{' '}
                  <strong>&ldquo;Agregar a pantalla de inicio&rdquo;</strong>.
                </p>
                <p className="text-[12px] text-light-on-surface-variant">
                  Nota: para instalarla desde otro teléfono en la red, la app debe abrirse desde una URL con HTTPS (por ejemplo, desplegada en Vercel o GitHub Pages).
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full min-h-[44px] rounded-lg bg-light-primary text-light-on-primary font-headline text-[14px] font-semibold cursor-pointer"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
}
