import { useEffect, useState } from 'react';
import { Check, Crop, RotateCcw, X } from 'lucide-react';
import {
  CropInsetsPercent,
  cropImageByPercent,
} from '../utils/imageCropUtils';

interface ImageCropModalProps {
  isOpen: boolean;
  file: File | null;
  docLabel: string;
  onClose: () => void;
  onApplyCrop: (croppedFile: File) => void;
}

const DEFAULT_INSETS: CropInsetsPercent = {
  top: 5,
  right: 5,
  bottom: 5,
  left: 5,
};

export function ImageCropModal({
  isOpen,
  file,
  docLabel,
  onClose,
  onApplyCrop,
}: ImageCropModalProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [insets, setInsets] = useState<CropInsetsPercent>(DEFAULT_INSETS);
  const [isApplying, setIsApplying] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !file || !file.type.startsWith('image/')) {
      setPreviewUrl(null);
      return;
    }
    setInsets(DEFAULT_INSETS);
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [isOpen, file]);

  if (!isOpen || !file || !previewUrl) return null;

  const handleApply = async () => {
    setIsApplying(true);
    try {
      const cropped = await cropImageByPercent(file, insets);
      onApplyCrop(cropped);
      onClose();
    } finally {
      setIsApplying(false);
    }
  };

  const updateEdge = (edge: keyof CropInsetsPercent, value: number) => {
    setInsets((prev) => ({
      ...prev,
      [edge]: Math.max(0, Math.min(45, value)),
    }));
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Recortar foto del documento"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[92vh] bg-light-surface-container-lowest rounded-t-2xl sm:rounded-xl border border-light-outline-variant flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="px-4 py-3 border-b border-light-outline-variant flex items-center justify-between gap-2 bg-light-surface">
          <div className="flex items-center gap-2">
            <Crop className="w-4 h-4 text-light-primary" />
            <div>
              <h2 className="font-headline text-[16px] font-bold text-light-on-surface">
                Recortar {docLabel}
              </h2>
              <p className="text-[11px] text-light-on-surface-variant">
                Ajusta los márgenes para encuadrar solo el documento
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar recorte"
            className="w-9 h-9 rounded-lg bg-light-surface-container-low border border-light-outline-variant flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
          {/* Vista previa con marco de recorte */}
          <div className="relative mx-auto max-w-full max-h-[280px] rounded-lg overflow-hidden border border-light-outline-variant bg-black/80 flex items-center justify-center">
            <img
              src={previewUrl}
              alt="Vista previa para recorte"
              className="max-h-[280px] w-auto object-contain select-none"
            />
            {/* Área recortada resaltada */}
            <div
              className="absolute border-2 border-light-secondary bg-transparent pointer-events-none"
              style={{
                top: `${insets.top}%`,
                right: `${insets.right}%`,
                bottom: `${insets.bottom}%`,
                left: `${insets.left}%`,
                boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.45)',
              }}
            />
          </div>

          {/* Controles táctiles de márgenes */}
          <div className="grid grid-cols-2 gap-3">
            {(
              [
                { key: 'top', label: 'Arriba' },
                { key: 'bottom', label: 'Abajo' },
                { key: 'left', label: 'Izquierda' },
                { key: 'right', label: 'Derecha' },
              ] as const
            ).map((item) => (
              <label key={item.key} className="flex flex-col gap-1">
                <span className="text-[12px] font-semibold text-light-on-surface-variant flex justify-between">
                  <span>{item.label}</span>
                  <span className="font-mono">{Math.round(insets[item.key])}%</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={45}
                  value={insets[item.key]}
                  onChange={(e) => updateEdge(item.key, Number(e.target.value))}
                  className="accent-light-primary cursor-pointer"
                />
              </label>
            ))}
          </div>
        </div>

        <footer className="px-4 py-3 border-t border-light-outline-variant bg-light-surface flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setInsets({ top: 0, right: 0, bottom: 0, left: 0 })}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-lg border border-light-outline-variant text-[12px] font-semibold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Sin margen</span>
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-lg border border-light-outline-variant text-[13px] font-semibold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={isApplying}
              onClick={handleApply}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-lg bg-light-primary text-light-on-primary shadow-[inset_0_-2px_0_rgba(0,0,0,0.2)] font-headline text-[13px] font-semibold cursor-pointer disabled:opacity-60"
            >
              <Check className="w-4 h-4" />
              <span>{isApplying ? 'Recortando...' : 'Aplicar Recorte'}</span>
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
