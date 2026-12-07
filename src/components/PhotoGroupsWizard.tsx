import { useRef, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Camera,
  CheckCircle2,
  Download,
  FileCheck2,
  FolderOpen,
  ImagePlus,
  Loader2,
  Package,
  Store,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { PhotoGroupKey, PhotoGroupState } from '../types';
import { downloadFile } from '../utils/pdfUtils';
import {
  DirectoryHandleLike,
  ExportResult,
  supportsDirectoryPicker,
} from '../utils/expedienteExporter';
import { SpotlightCard } from './reactbits/SpotlightCard';
import { AnimatedContent } from './reactbits/AnimatedContent';

interface PhotoGroupsWizardProps {
  groups: PhotoGroupState[];
  activeGroupKey: PhotoGroupKey;
  isMerging: boolean;
  isCompleted: boolean;
  suggestedFolderName: string;
  generatedPassword: string;
  selectedDir: DirectoryHandleLike | null;
  isExporting: boolean;
  exportResult: ExportResult | null;
  onAddPhotos: (groupKey: PhotoGroupKey, files: File[]) => void;
  onRemovePhoto: (groupKey: PhotoGroupKey, index: number) => void;
  onContinueGroup: () => void;
  onSelectGroup: (groupKey: PhotoGroupKey) => void;
  onBackToDocuments: () => void;
  onPickDirectory: () => void;
  onFinishAndDownload: () => void;
}

const GROUP_ICONS: Record<PhotoGroupKey, typeof Store> = {
  fachada: Store,
  parte_interna: Building2,
  inventario: Package,
};

export function PhotoGroupsWizard({
  groups,
  activeGroupKey,
  isMerging,
  isCompleted,
  suggestedFolderName,
  generatedPassword,
  selectedDir,
  isExporting,
  exportResult,
  onAddPhotos,
  onRemovePhoto,
  onContinueGroup,
  onSelectGroup,
  onBackToDocuments,
  onPickDirectory,
  onFinishAndDownload,
}: PhotoGroupsWizardProps) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [askAddMore, setAskAddMore] = useState(false);

  const activeGroup =
    groups.find((g) => g.key === activeGroupKey) || groups[0];
  const activeIndex = groups.findIndex((g) => g.key === activeGroupKey);
  const Icon = GROUP_ICONS[activeGroup.key];

  const handleFilesSelected = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const validImages = Array.from(fileList).filter((f) =>
      f.type.startsWith('image/')
    );
    if (validImages.length === 0) {
      alert('Selecciona archivos de imagen (.jpg, .png, .webp).');
      return;
    }
    onAddPhotos(activeGroup.key, validImages);
    setAskAddMore(true);
  };

  return (
    <section
      aria-label="Subida de fotos por grupos"
      className="lg:col-span-5 flex flex-col gap-3"
    >
      <SpotlightCard className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-4">
        <header className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-[16px] font-semibold text-light-on-surface">
              2. Fotos del Local (3 Grupos)
            </h2>
            <p className="text-[12px] text-light-on-surface-variant">
              Fachada → Parte Interna → Inventario (se unifican en PDF)
            </p>
          </div>
          <button
            type="button"
            onClick={onBackToDocuments}
            className="px-2.5 py-1.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant text-[12px] font-semibold text-light-on-surface hover:bg-light-surface-container whitespace-nowrap shrink-0 cursor-pointer"
          >
            ← Documentos
          </button>
        </header>

        {/* Tabs de los 3 grupos */}
        <div className="grid grid-cols-3 gap-1.5">
          {groups.map((grp, idx) => {
            const isCurrent = grp.key === activeGroupKey && !isCompleted;
            const hasFiles = grp.photos.length > 0;
            return (
              <button
                key={grp.key}
                type="button"
                onClick={() => {
                  setAskAddMore(grp.photos.length > 0);
                  onSelectGroup(grp.key);
                }}
                className={`p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                  isCurrent
                    ? 'bg-light-primary text-light-on-primary border-light-primary'
                    : hasFiles
                    ? 'bg-light-secondary-container/50 text-light-on-secondary-container border-light-secondary/40'
                    : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-bold uppercase">
                    {idx + 1}/3
                  </span>
                  {grp.mergedPdf && (
                    <FileCheck2 className="w-3.5 h-3.5 shrink-0" />
                  )}
                </div>
                <p className="font-headline text-[12px] font-semibold truncate mt-0.5">
                  {grp.label}
                </p>
                <p className="text-[10px] opacity-80">
                  {grp.photos.length} foto{grp.photos.length === 1 ? '' : 's'}
                </p>
              </button>
            );
          })}
        </div>

        {/* Inputs ocultos */}
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            handleFilesSelected(e.target.files);
            e.target.value = '';
          }}
        />
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            handleFilesSelected(e.target.files);
            e.target.value = '';
          }}
        />

        {isCompleted ? (
          <div className="rounded-xl bg-light-surface-container-low border border-light-secondary/40 p-4 flex flex-col gap-3">
            <div className="flex items-center gap-2 text-light-secondary">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span className="font-headline text-[15px] font-bold text-light-on-surface">
                Expediente Listo para Descargar
              </span>
            </div>

            <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-2.5 flex flex-col gap-1.5">
              <div>
                <span className="text-[11px] font-semibold text-light-on-surface-variant block">
                  Carpeta que se creará (YYYY MM DD Nombre Completo):
                </span>
                <span className="font-mono text-[12px] font-bold text-light-primary break-all">
                  📁 {suggestedFolderName}
                </span>
              </div>
              <div className="pt-1 border-t border-light-outline-variant/60 flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-light-on-surface-variant">
                  Contraseña en Informacion_Expediente.txt:
                </span>
                <span className="font-mono text-[12px] font-bold text-light-secondary">
                  {generatedPassword}
                </span>
              </div>
            </div>

            {/* Selector de carpeta destino */}
            <div className="flex flex-col gap-2">
              {supportsDirectoryPicker() && (
                <button
                  type="button"
                  onClick={onPickDirectory}
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-3 py-2 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant text-[13px] font-semibold text-light-on-surface hover:bg-light-surface-container cursor-pointer"
                >
                  <FolderOpen className="w-4 h-4 text-light-primary shrink-0" />
                  <span className="truncate">
                    {selectedDir
                      ? `Destino: ${selectedDir.name} (Cambiar)`
                      : 'Elegir carpeta de descarga'}
                  </span>
                </button>
              )}

              <button
                type="button"
                disabled={isExporting}
                onClick={onFinishAndDownload}
                className="w-full inline-flex items-center justify-center gap-2 min-h-[50px] px-4 py-3 rounded-lg bg-light-primary text-light-on-primary font-headline text-[14px] font-semibold hover:bg-light-primary-container cursor-pointer disabled:opacity-60"
              >
                {isExporting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                    <span>Generando y comprimiendo...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-5 h-5 shrink-0" />
                    <span>
                      {selectedDir
                        ? 'Finalizar y Guardar en Carpeta'
                        : 'Finalizar y Descargar Expediente'}
                    </span>
                  </>
                )}
              </button>
            </div>

            {exportResult && (
              <div className="rounded-lg bg-success-container/70 border border-success/40 p-3 flex flex-col gap-1.5 text-on-success-container">
                <p className="font-headline text-[13px] font-bold">
                  ¡Descarga completada ({exportResult.fileCount} archivos)!
                </p>
                <p className="text-[11px]">
                  {exportResult.mode === 'folder'
                    ? `Guardado en la carpeta: ${exportResult.folderName}`
                    : `Descargado ZIP con la carpeta: ${exportResult.folderName}`}
                </p>
                <ul className="text-[11px] font-mono space-y-0.5 mt-1">
                  {exportResult.filesSummary.map((f) => (
                    <li key={f.name}>
                      • {f.name} ({f.sizeKB} KB)
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Descarga individual rápida por grupo */}
            {groups.some((g) => g.mergedPdf) && (
              <div className="flex flex-col gap-1.5 pt-1 border-t border-light-outline-variant">
                <span className="text-[11px] font-semibold text-light-on-surface-variant">
                  PDFs de fotos por grupo:
                </span>
                {groups.map((grp) =>
                  grp.mergedPdf ? (
                    <div
                      key={grp.key}
                      className="flex items-center justify-between gap-2 p-2 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant"
                    >
                      <span className="font-headline text-[12px] font-semibold text-light-on-surface truncate">
                        {grp.label} ({grp.photos.length} foto/s)
                      </span>
                      <button
                        type="button"
                        onClick={() => downloadFile(grp.mergedPdf!)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-light-secondary text-light-on-secondary text-[11px] font-semibold cursor-pointer shrink-0"
                      >
                        <Download className="w-3 h-3" />
                        <span>PDF</span>
                      </button>
                    </div>
                  ) : null
                )}
              </div>
            )}
          </div>
        ) : (
          <AnimatedContent key={activeGroup.key} distance={10} durationMs={220}>
          <div className="rounded-xl bg-light-surface-container-low border border-light-outline-variant p-3 flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-lg bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center shrink-0">
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-headline text-[14px] font-bold text-light-on-surface">
                  Grupo {activeIndex + 1}: {activeGroup.label}
                </h3>
                <p className="text-[12px] text-light-on-surface-variant">
                  {activeGroup.description}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => cameraRef.current?.click()}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-3 py-2.5 rounded-lg bg-light-primary text-light-on-primary font-headline text-[13px] font-semibold hover:bg-light-primary-container cursor-pointer"
              >
                <Camera className="w-4 h-4 shrink-0" />
                <span>Tomar Foto</span>
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-3 py-2.5 rounded-lg bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-headline text-[13px] font-semibold hover:bg-light-surface-container cursor-pointer"
              >
                <UploadCloud className="w-4 h-4 text-light-primary shrink-0" />
                <span>Subir Foto(s)</span>
              </button>
            </div>

            {activeGroup.photos.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] font-semibold text-light-on-surface-variant">
                  Fotos cargadas en {activeGroup.label} ({activeGroup.photos.length}):
                </span>
                <div className="flex flex-col gap-1.5 max-h-[150px] overflow-y-auto">
                  {activeGroup.photos.map((photo, idx) => (
                    <div
                      key={`${photo.name}-${idx}`}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant"
                    >
                      <span className="font-mono text-[11px] text-light-on-surface truncate">
                        {idx + 1}. {photo.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => onRemovePhoto(activeGroup.key, idx)}
                        aria-label={`Eliminar foto ${photo.name}`}
                        className="inline-flex items-center justify-center w-11 h-11 text-light-error hover:bg-light-error-container/50 rounded-lg cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(askAddMore || activeGroup.photos.length > 0) && (
              <div className="rounded-xl bg-light-secondary-container/40 border border-light-secondary/40 p-3 flex flex-col gap-2.5">
                <p className="font-headline text-[13px] font-semibold text-light-on-surface">
                  ¿Deseas subir otra foto de {activeGroup.label} o continuar?
                </p>
                {activeGroup.photos.length > 1 && (
                  <p className="text-[11px] text-light-on-secondary-container">
                    Al continuar, las {activeGroup.photos.length} fotos se unirán en un solo archivo PDF ({activeGroup.label}).
                  </p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant text-[13px] font-semibold text-light-on-surface hover:bg-light-surface-container cursor-pointer"
                  >
                    <ImagePlus className="w-4 h-4 text-light-primary" />
                    <span>Subir otra foto</span>
                  </button>
                  <button
                    type="button"
                    disabled={isMerging}
                    onClick={() => {
                      setAskAddMore(false);
                      onContinueGroup();
                    }}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-lg bg-light-secondary text-light-on-secondary text-[13px] font-semibold hover:opacity-95 cursor-pointer disabled:opacity-60"
                  >
                    {isMerging ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Unificando PDF...</span>
                      </>
                    ) : (
                      <>
                        <span>
                          {activeIndex < groups.length - 1
                            ? `Continuar a ${groups[activeIndex + 1].label}`
                            : 'Finalizar Grupos'}
                        </span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {activeGroup.photos.length === 0 && (
              <button
                type="button"
                onClick={onContinueGroup}
                className="self-end text-[12px] font-semibold text-light-on-surface-variant hover:text-light-primary underline cursor-pointer"
              >
                Omitir {activeGroup.label} y continuar →
              </button>
            )}
          </div>
          </AnimatedContent>
        )}
      </SpotlightCard>
    </section>
  );
}
