import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Crop,
  FilePlus2,
  FileText,
  Loader2,
  RotateCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  Video,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { MOCK_SAMPLES } from '../data/mockSamples';
import { CapturedDocItem, SampleDocument } from '../types';
import { ImageCropModal } from './ImageCropModal';
import { SpotlightCard } from './reactbits/SpotlightCard';
import { AnimatedContent } from './reactbits/AnimatedContent';

interface DocumentCapturePanelProps {
  documents: CapturedDocItem[];
  activeDocId: string | null;
  isExtracting: boolean;
  askAddAnotherDoc: boolean;
  onAddFile: (file: File) => void;
  onAddSample: (sample: SampleDocument) => void;
  onSelectDoc: (id: string) => void;
  onRemoveDoc: (id: string) => void;
  onUpdateDocImage: (id: string, croppedFile: File) => void;
  onTriggerAddAnother: () => void;
  onContinueToPhotos: () => void;
}

const ACCEPTED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
];

export function DocumentCapturePanel({
  documents,
  activeDocId,
  isExtracting,
  askAddAnotherDoc,
  onAddFile,
  onAddSample,
  onSelectDoc,
  onRemoveDoc,
  onUpdateDocImage,
  onTriggerAddAnother,
  onContinueToPhotos,
}: DocumentCapturePanelProps) {
  const mobileCameraRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [rotation, setRotation] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [isDragging, setIsDragging] = useState(false);
  const [isWebcamOpen, setIsWebcamOpen] = useState(false);
  const [webcamError, setWebcamError] = useState<string | null>(null);
  const [isCropModalOpen, setIsCropModalOpen] = useState(false);

  const activeDoc = documents.find((d) => d.id === activeDocId) || null;

  useEffect(() => {
    const file = activeDoc?.originalFile;
    if (!file || file.type === 'application/pdf') {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [activeDoc]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const handleFileChange = (file?: File) => {
    if (!file) return;
    if (
      !ACCEPTED_MIME_TYPES.includes(file.type) &&
      !/\.(jpe?g|png|webp|pdf)$/i.test(file.name)
    ) {
      alert('Formato no soportado. Usa .JPG, .PNG, .WEBP o .PDF.');
      return;
    }
    setRotation(0);
    setZoom(1);
    onAddFile(file);
  };

  const openWebcam = async () => {
    setWebcamError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setWebcamError('Tu navegador no soporta cámara en vivo.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setIsWebcamOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 50);
    } catch {
      setWebcamError(
        'No se pudo acceder a la cámara. Verifica los permisos del navegador.'
      );
    }
  };

  const closeWebcam = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setIsWebcamOpen(false);
  };

  const captureFromWebcam = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (blob) {
          const captured = new File([blob], `captura_${Date.now()}.jpg`, {
            type: 'image/jpeg',
          });
          handleFileChange(captured);
          closeWebcam();
        }
      },
      'image/jpeg',
      0.92
    );
  };

  const activeSample = activeDoc?.sampleId
    ? MOCK_SAMPLES.find((s) => s.id === activeDoc.sampleId)
    : null;

  return (
    <section
      aria-label="Captura de documentos"
      className="lg:col-span-5 flex flex-col gap-3"
    >
      <SpotlightCard className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-4">
        <header className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-[16px] font-semibold text-light-on-surface">
              Documentos {documents.length > 0 ? `(${documents.length})` : ''}
            </h2>
            <p className="text-[12px] text-light-on-surface-variant">
              RIF (foto → PDF), Cédula, Cuenta/Contacto o Constitutivo
            </p>
          </div>
        </header>

        {/* Inputs ocultos */}
        <input
          ref={mobileCameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            handleFileChange(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <input
          ref={fileInputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
          className="hidden"
          onChange={(e) => {
            handleFileChange(e.target.files?.[0]);
            e.target.value = '';
          }}
        />

        {/* Botones de Acción de Captura */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={isExtracting}
            onClick={() => mobileCameraRef.current?.click()}
            className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-3 rounded-lg bg-light-primary text-light-on-primary hover:bg-light-primary-container active:scale-[0.99] transition-all duration-100 cursor-pointer disabled:opacity-60"
          >
            <Camera className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span className="font-headline text-[14px] font-semibold">
              Tomar Foto
            </span>
          </button>

          <button
            type="button"
            disabled={isExtracting}
            onClick={openWebcam}
            className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-3 rounded-lg bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container active:scale-[0.99] transition-all duration-100 cursor-pointer disabled:opacity-60"
          >
            <Video
              className="w-5 h-5 text-light-secondary shrink-0"
              aria-hidden="true"
            />
            <span className="font-headline text-[14px] font-semibold">
              Cámara PC
            </span>
          </button>
        </div>

        {webcamError && (
          <p className="text-[12px] text-light-error bg-light-error-container/60 px-3 py-2 rounded-lg">
            {webcamError}
          </p>
        )}

        {isWebcamOpen && (
          <div className="rounded-xl border border-light-outline-variant bg-light-surface-container p-3 flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold text-light-on-surface">
                Cámara en vivo
              </span>
              <button
                type="button"
                onClick={closeWebcam}
                className="p-1.5 rounded-lg hover:bg-light-surface-container-high cursor-pointer"
                aria-label="Cerrar cámara"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              className="w-full max-h-[220px] rounded-lg bg-black object-cover"
            />
            <button
              type="button"
              onClick={captureFromWebcam}
              className="w-full min-h-[44px] rounded-lg bg-light-primary text-light-on-primary font-headline text-[14px] font-semibold cursor-pointer"
            >
              Capturar Imagen
            </button>
          </div>
        )}

        {/* Zona Drag & Drop */}
        <div
          role="button"
          tabIndex={0}
          aria-label="Subir archivo JPG, PNG, WEBP o PDF"
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            handleFileChange(e.dataTransfer.files?.[0]);
          }}
          className={`rounded-xl border-2 border-dashed p-3.5 text-center cursor-pointer transition-colors duration-100 flex flex-col items-center gap-1 ${
            isDragging
              ? 'border-light-primary bg-light-surface-variant/40'
              : 'border-light-outline-variant bg-light-surface-container-low hover:bg-light-surface-container'
          }`}
        >
          <UploadCloud
            className="w-5 h-5 text-light-primary"
            aria-hidden="true"
          />
          <p className="font-headline text-[13px] font-semibold text-light-on-surface">
            Subir o arrastrar archivo
          </p>
          <p className="text-[11px] text-light-on-surface-variant">
            JPG, PNG, WEBP o PDF
          </p>
        </div>

        {/* Ejemplos rápidos para Modo Simulación */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-semibold text-light-on-surface-variant">
            Agregar ejemplo rápido (Simulación VE):
          </span>
          <div className="flex flex-wrap gap-1.5">
            {MOCK_SAMPLES.map((sample) => (
              <button
                key={sample.id}
                type="button"
                disabled={isExtracting}
                onClick={() => {
                  setRotation(0);
                  setZoom(1);
                  onAddSample(sample);
                }}
                className="min-h-[38px] px-3 py-1.5 rounded-full border border-light-outline-variant bg-light-surface-container text-light-on-surface text-[12px] font-semibold hover:bg-light-surface-container-high transition-colors cursor-pointer disabled:opacity-60"
              >
                + {sample.label}
              </button>
            ))}
          </div>
        </div>

        {/* Estado de análisis */}
        {isExtracting && (
          <div className="rounded-xl bg-light-secondary-container/50 border border-light-secondary/40 p-3 flex items-center gap-2.5">
            <Loader2 className="w-5 h-5 animate-spin text-light-secondary shrink-0" />
            <span className="font-headline text-[13px] font-semibold text-light-on-secondary-container">
              Reconociendo tipo de documento y extrayendo datos...
            </span>
          </div>
        )}

        {/* Pregunta obligatoria tras agregar documento: ¿Agregar otro o Continuar? */}
        {askAddAnotherDoc && !isExtracting && documents.length > 0 && (
          <AnimatedContent distance={10} durationMs={220}>
            <div className="rounded-xl bg-light-secondary-container/40 border border-light-secondary/50 p-3 flex flex-col gap-2.5">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-light-secondary shrink-0" />
              <p className="font-headline text-[13px] font-bold text-light-on-surface">
                Documento agregado ({activeDoc?.detectedLabel}). ¿Deseas agregar otro documento o continuar?
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onTriggerAddAnother();
                  fileInputRef.current?.click();
                }}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant text-[13px] font-semibold text-light-on-surface hover:bg-light-surface-container cursor-pointer"
              >
                <FilePlus2 className="w-4 h-4 text-light-primary" />
                <span>Agregar otro</span>
              </button>
              <button
                type="button"
                onClick={onContinueToPhotos}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-lg bg-light-secondary text-light-on-secondary text-[13px] font-semibold hover:opacity-95 active:scale-[0.99] cursor-pointer"
              >
                <span>Continuar a Fotos</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
          </AnimatedContent>
        )}

        {/* Lista de documentos cargados */}
        {documents.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-semibold text-light-on-surface-variant">
              Documentos en este expediente:
            </span>
            <div className="flex flex-col gap-1.5 max-h-[160px] overflow-y-auto">
              {documents.map((doc) => {
                const selected = doc.id === activeDocId;
                return (
                  <div
                    key={doc.id}
                    className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg border transition-colors ${
                      selected
                        ? 'bg-light-primary/10 border-light-primary'
                        : 'bg-light-surface-container-low border-light-outline-variant hover:bg-light-surface-container'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectDoc(doc.id)}
                      className="flex-1 min-w-0 min-h-[44px] px-1.5 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-headline text-[12px] font-bold text-light-on-surface">
                          {doc.detectedLabel}
                        </span>
                        {doc.convertedToPdf && (
                          <span className="px-1.5 py-0.5 rounded bg-light-secondary-container text-light-on-secondary-container text-[10px] font-bold">
                            Foto → PDF
                          </span>
                        )}
                        {doc.skipExtraction && (
                          <span className="px-1.5 py-0.5 rounded bg-light-surface-container text-light-on-surface-variant text-[10px] font-semibold">
                            Sin extracción
                          </span>
                        )}
                      </div>
                      <p className="font-mono text-[11px] text-light-on-surface-variant truncate">
                        {doc.filename}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveDoc(doc.id)}
                      aria-label={`Eliminar ${doc.detectedLabel}`}
                      className="inline-flex items-center justify-center w-11 h-11 text-light-error hover:bg-light-error-container/50 rounded-lg cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Previsualización del Documento Activo */}
        {activeDoc && (
          <div className="rounded-xl border border-light-outline-variant bg-light-surface-container p-3 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] text-light-on-surface-variant truncate">
                {activeDoc.filename}
              </span>
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                {activeDoc.originalFile?.type.startsWith('image/') && (
                  <button
                    type="button"
                    onClick={() => setIsCropModalOpen(true)}
                    title="Recortar foto manualmente"
                    aria-label="Recortar foto"
                    className="inline-flex items-center gap-1.5 px-2.5 min-h-[44px] sm:min-h-[36px] rounded-lg bg-light-surface-container-lowest border border-light-outline-variant text-[12px] font-semibold text-light-primary hover:bg-light-surface-container-high cursor-pointer"
                  >
                    <Crop className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Recortar</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  aria-label="Rotar 90 grados"
                  className="inline-flex items-center justify-center w-11 h-11 sm:w-9 sm:h-9 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant cursor-pointer"
                >
                  <RotateCw className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)))
                  }
                  aria-label="Alejar zoom"
                  className="inline-flex items-center justify-center w-11 h-11 sm:w-9 sm:h-9 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant cursor-pointer"
                >
                  <ZoomOut className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setZoom((z) => Math.min(2.5, +(z + 0.25).toFixed(2)))
                  }
                  aria-label="Acercar zoom"
                  className="inline-flex items-center justify-center w-11 h-11 sm:w-9 sm:h-9 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant cursor-pointer"
                >
                  <ZoomIn className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="relative w-full min-h-[160px] max-h-[220px] overflow-auto rounded-lg bg-light-surface-container-lowest border border-light-outline-variant flex items-center justify-center p-2.5">
              <div
                className="transition-transform duration-100 origin-center flex items-center justify-center w-full"
                style={{ transform: `rotate(${rotation}deg) scale(${zoom})` }}
              >
                {activeDoc.originalFile && previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Vista previa"
                    className="max-w-full max-h-[190px] object-contain rounded"
                  />
                ) : activeDoc.originalFile?.type === 'application/pdf' ? (
                  <div className="flex flex-col items-center gap-1.5 py-4 text-center">
                    <FileText className="w-8 h-8 text-light-primary" />
                    <p className="font-mono text-[11px] text-light-on-surface">
                      {activeDoc.filename}
                    </p>
                  </div>
                ) : activeSample ? (
                  <div className="w-full max-w-xs rounded-lg border border-light-outline-variant bg-light-surface p-2.5 flex flex-col gap-1 text-left">
                    <div className="flex items-center justify-between border-b border-light-outline-variant pb-1">
                      <span className="font-headline text-[10px] font-semibold text-light-primary">
                        {activeSample.headerBadge}
                      </span>
                      <ShieldCheck className="w-3.5 h-3.5 text-light-secondary shrink-0" />
                    </div>
                    <p className="font-mono text-[13px] font-bold text-light-on-surface">
                      {activeSample.docId}
                    </p>
                    <p className="text-[11px] font-semibold text-light-on-surface">
                      {activeSample.docTitle}
                    </p>
                    <p className="text-[11px] text-light-on-surface-variant leading-snug">
                      {activeSample.docBody}
                    </p>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-[12px] text-light-on-surface-variant">
                    <Sparkles className="w-4 h-4" />
                    <span>Vista previa no disponible</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </SpotlightCard>

      <ImageCropModal
        isOpen={isCropModalOpen}
        file={activeDoc?.originalFile || null}
        docLabel={activeDoc?.detectedLabel || 'Documento'}
        onClose={() => setIsCropModalOpen(false)}
        onApplyCrop={(cropped) => {
          if (activeDoc) onUpdateDocImage(activeDoc.id, cropped);
        }}
      />
    </section>
  );
}
