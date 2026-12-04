import { useState } from 'react';
import {
  AlertCircle,
  Braces,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  Loader2,
  MapPin,
  MapPinned,
} from 'lucide-react';
import {
  CapturedDocItem,
  DocumentTemplate,
  PhotoGroupState,
} from '../types';
import {
  copyTextToClipboard,
  exportAsCsv,
  formatAllAsText,
  formatAsJson,
} from '../utils/exportHelpers';
import {
  getEstadoNames,
  getMunicipiosByEstado,
  getParroquiasByMunicipio,
} from '../utils/venezuelaGeo';
import { downloadFile } from '../utils/pdfUtils';
import { buildGoogleMapsSearchUrl } from '../services/mapsEnricher';

interface DynamicExtractionFormProps {
  templates: DocumentTemplate[];
  documents: CapturedDocItem[];
  activeDoc: CapturedDocItem | null;
  photoGroups: PhotoGroupState[];
  statusMessage: string | null;
  errorMessage: string | null;
  isEnrichingMaps?: boolean;
  onSelectDoc: (docId: string) => void;
  onChangeDocTemplate: (docId: string, templateId: string) => void;
  onChangeValue: (docId: string, key: string, value: string) => void;
  onEnrichWithMaps?: (docId: string) => void;
}

export function DynamicExtractionForm({
  templates,
  documents,
  activeDoc,
  photoGroups,
  statusMessage,
  errorMessage,
  isEnrichingMaps,
  onSelectDoc,
  onChangeDocTemplate,
  onChangeValue,
  onEnrichWithMaps,
}: DynamicExtractionFormProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [globalFeedback, setGlobalFeedback] = useState<
    'text' | 'json' | 'csv' | null
  >(null);

  const activeTemplate =
    templates.find((t) => t.id === activeDoc?.templateId) || templates[0];
  const values = activeDoc?.values ?? {};

  const handleCopyField = async (key: string, value: string) => {
    const ok = await copyTextToClipboard(value);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1500);
    }
  };

  const handleCopyAllText = async () => {
    const ok = await copyTextToClipboard(
      formatAllAsText(activeTemplate, values)
    );
    if (ok) {
      setGlobalFeedback('text');
      setTimeout(() => setGlobalFeedback(null), 1500);
    }
  };

  const handleCopyJson = async () => {
    const ok = await copyTextToClipboard(formatAsJson(activeTemplate, values));
    if (ok) {
      setGlobalFeedback('json');
      setTimeout(() => setGlobalFeedback(null), 1500);
    }
  };

  const handleExportCsv = () => {
    exportAsCsv(activeTemplate, values);
    setGlobalFeedback('csv');
    setTimeout(() => setGlobalFeedback(null), 1500);
  };

  const estadosList = getEstadoNames();
  const municipiosList = getMunicipiosByEstado(values.estado || '');
  const parroquiasList = getParroquiasByMunicipio(
    values.estado || '',
    values.municipio || ''
  );

  const getDatalistId = (key: string) => {
    if (key === 'estado') return 've-estados-list';
    if (key === 'municipio') return 've-municipios-list';
    if (key === 'parroquia') return 've-parroquias-list';
    return undefined;
  };

  const generatedPdfs: { label: string; file: File }[] = [
    ...documents
      .filter((d) => d.pdfFile)
      .map((d) => ({
        label: `${d.detectedLabel}${d.convertedToPdf ? ' (Foto → PDF)' : ''}`,
        file: d.pdfFile!,
      })),
    ...photoGroups
      .filter((g) => g.mergedPdf)
      .map((g) => ({
        label: `Fotos ${g.label} (${g.photos.length})`,
        file: g.mergedPdf!,
      })),
  ];

  return (
    <section
      aria-label="Formulario de datos extraídos"
      className="lg:col-span-7 flex flex-col gap-3"
    >
      <article className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-4">
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-light-outline-variant">
          <div>
            <h2 className="font-headline text-[16px] font-semibold text-light-on-surface">
              3. Datos Extraídos y Archivos
            </h2>
            <p className="text-[12px] text-light-on-surface-variant">
              Reconocimiento automático · Toca Copiar para pegar en otro sistema
            </p>
          </div>

          {activeDoc && (
            <div className="flex items-center gap-2">
              <label htmlFor="template-selector" className="sr-only">
                Plantilla del documento
              </label>
              <select
                id="template-selector"
                value={activeTemplate.id}
                onChange={(e) =>
                  onChangeDocTemplate(activeDoc.id, e.target.value)
                }
                className="min-h-[44px] w-full sm:w-auto pl-3 pr-8 py-2 rounded-lg bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-headline text-[13px] font-semibold focus:border-light-primary focus:outline-none"
              >
                {templates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </header>

        {/* Tabs de documentos agregados */}
        {documents.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {documents.map((doc, idx) => {
              const isSelected = doc.id === activeDoc?.id;
              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => onSelectDoc(doc.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-semibold border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-light-primary text-light-on-primary border-light-primary'
                      : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:bg-light-surface-container'
                  }`}
                >
                  <span>
                    {idx + 1}. {doc.detectedLabel}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {errorMessage && (
          <div className="rounded-lg px-3 py-2.5 bg-light-error-container text-light-on-error-container flex items-start gap-2">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
            <span className="text-[13px] font-medium">{errorMessage}</span>
          </div>
        )}

        {statusMessage && !errorMessage && (
          <div className="rounded-lg px-3 py-2.5 bg-light-secondary-container text-light-on-secondary-container flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="text-[13px] font-medium">{statusMessage}</span>
            </div>
            {activeDoc?.territoryVerified && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-light-surface-container-lowest text-light-secondary text-[11px] font-semibold">
                <MapPin className="w-3 h-3" aria-hidden="true" />
                División VE verificada
              </span>
            )}
          </div>
        )}

        {/* Banner si el RIF fue convertido de foto a PDF + acciones de Google Maps */}
        {activeDoc?.detectedCategory === 'rif' && (
          <div className="rounded-xl px-3 py-2.5 bg-light-surface-container-low border border-light-secondary/40 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MapPinned className="w-4 h-4 text-light-secondary shrink-0" />
              <span className="text-[12px] font-semibold text-light-on-surface">
                {activeDoc.convertedToPdf && activeDoc.pdfFile
                  ? `RIF en PDF (${activeDoc.pdfFile.name})`
                  : 'Geolocalización y Maps'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {onEnrichWithMaps && (
                <button
                  type="button"
                  disabled={isEnrichingMaps}
                  onClick={() => onEnrichWithMaps(activeDoc.id)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant text-[12px] font-semibold text-light-on-surface hover:bg-light-surface-container cursor-pointer disabled:opacity-60"
                >
                  {isEnrichingMaps ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <MapPin className="w-3.5 h-3.5 text-light-primary" />
                  )}
                  <span>Completar con Maps</span>
                </button>
              )}
              {values.domicilio_fiscal && (
                <a
                  href={buildGoogleMapsSearchUrl(values.domicilio_fiscal)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant text-[12px] font-semibold text-light-secondary hover:bg-light-surface-container"
                >
                  <span>Google Maps</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
              {activeDoc.convertedToPdf && activeDoc.pdfFile && (
                <button
                  type="button"
                  onClick={() => downloadFile(activeDoc.pdfFile!)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-light-secondary text-light-on-secondary text-[12px] font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Descargar RIF PDF</span>
                </button>
              )}
            </div>
          </div>
        )}

        <datalist id="ve-estados-list">
          {estadosList.map((e) => (
            <option key={e} value={e} />
          ))}
        </datalist>
        <datalist id="ve-municipios-list">
          {municipiosList.map((m) => (
            <option key={m} value={m} />
          ))}
        </datalist>
        <datalist id="ve-parroquias-list">
          {parroquiasList.map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>

        {/* Contenido según tipo de documento */}
        {!activeDoc ? (
          <div className="rounded-xl border border-dashed border-light-outline-variant bg-light-surface-container-low p-6 text-center flex flex-col items-center gap-2">
            <FileText className="w-8 h-8 text-light-outline" />
            <p className="font-headline text-[14px] font-semibold text-light-on-surface">
              Aún no has agregado documentos
            </p>
            <p className="text-[12px] text-light-on-surface-variant max-w-md">
              Toma una foto, sube un archivo o elige un ejemplo rápido en el panel izquierdo. La IA detectará automáticamente si es RIF, Cédula, Cuenta/Contacto o Documento Constitutivo.
            </p>
          </div>
        ) : activeDoc.skipExtraction || activeTemplate.skipExtraction ? (
          <div className="rounded-xl bg-light-surface-container-low border border-light-outline-variant p-5 flex flex-col items-center text-center gap-2">
            <FileCheck2 className="w-8 h-8 text-light-secondary" />
            <h3 className="font-headline text-[15px] font-bold text-light-on-surface">
              Documento Constitutivo Adjuntado
            </h3>
            <p className="text-[13px] text-light-on-surface-variant max-w-md">
              Según la configuración, al Documento Constitutivo no se le extrae información automática. Queda guardado en el expediente como <strong>{activeDoc.filename}</strong>.
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-3">
              {activeTemplate.fields.map((field) => {
                const val = values[field.key] ?? '';
                const isCopied = copiedKey === field.key;
                const useMono =
                  field.type === 'number' ||
                  field.type === 'currency' ||
                  field.type === 'date' ||
                  field.key.includes('rif') ||
                  field.key.includes('cuenta') ||
                  field.key.includes('telefono');

                return (
                  <div
                    key={field.id}
                    className="rounded-xl bg-light-surface-container-low border border-light-outline-variant p-3 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor={`field-${field.id}`}
                        className="text-[12px] font-semibold text-light-on-surface-variant"
                      >
                        {field.label}
                      </label>

                      <div className="flex items-center gap-1.5">
                        {field.isInferred && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container text-[11px] font-semibold">
                            <MapPin className="w-3 h-3" aria-hidden="true" />
                            Inferido IA
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch gap-2">
                      <input
                        id={`field-${field.id}`}
                        type="text"
                        list={getDatalistId(field.key)}
                        value={val}
                        onChange={(e) =>
                          onChangeValue(activeDoc.id, field.key, e.target.value)
                        }
                        placeholder={`Sin dato — ${field.label}`}
                        className={`flex-1 min-w-0 min-h-[44px] px-3 py-2 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant text-[14px] text-light-on-surface placeholder:text-light-outline/70 focus:border-light-primary focus:outline-none ${
                          useMono ? 'font-mono' : 'font-body'
                        }`}
                      />

                      <button
                        type="button"
                        onClick={() => handleCopyField(field.key, val)}
                        className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-w-[116px] px-4 py-2 rounded-lg font-headline text-[13px] font-semibold shadow-[inset_0_-2px_0_rgba(0,0,0,0.12)] border transition-colors duration-100 cursor-pointer shrink-0 ${
                          isCopied
                            ? 'bg-success text-on-success border-success'
                            : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-high'
                        }`}
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>¡Copiado!</span>
                          </>
                        ) : (
                          <>
                            <Copy
                              className="w-4 h-4 text-light-primary shrink-0"
                              aria-hidden="true"
                            />
                            <span>Copiar</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <footer className="pt-3 border-t border-light-outline-variant grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={handleCopyAllText}
                className={`inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-lg font-headline text-[13px] font-semibold shadow-[inset_0_-2px_0_rgba(0,0,0,0.2)] transition-colors duration-100 cursor-pointer ${
                  globalFeedback === 'text'
                    ? 'bg-success text-on-success'
                    : 'bg-light-primary text-light-on-primary hover:bg-light-primary-container'
                }`}
              >
                {globalFeedback === 'text' ? (
                  <Check className="w-4 h-4 shrink-0" />
                ) : (
                  <ClipboardCopy className="w-4 h-4 shrink-0" />
                )}
                <span>
                  {globalFeedback === 'text'
                    ? '¡Texto Copiado!'
                    : 'Copiar Todo (Texto)'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleCopyJson}
                className={`inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-lg font-headline text-[13px] font-semibold border transition-colors duration-100 cursor-pointer ${
                  globalFeedback === 'json'
                    ? 'bg-success text-on-success border-success'
                    : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:bg-light-surface-container'
                }`}
              >
                {globalFeedback === 'json' ? (
                  <Check className="w-4 h-4 shrink-0" />
                ) : (
                  <Braces className="w-4 h-4 text-light-secondary shrink-0" />
                )}
                <span>
                  {globalFeedback === 'json' ? '¡JSON Copiado!' : 'Copiar JSON'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleExportCsv}
                className={`inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-2.5 rounded-lg font-headline text-[13px] font-semibold border transition-colors duration-100 cursor-pointer ${
                  globalFeedback === 'csv'
                    ? 'bg-success text-on-success border-success'
                    : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant hover:bg-light-surface-container'
                }`}
              >
                {globalFeedback === 'csv' ? (
                  <Check className="w-4 h-4 shrink-0" />
                ) : (
                  <Download className="w-4 h-4 text-light-primary shrink-0" />
                )}
                <span>
                  {globalFeedback === 'csv' ? 'CSV Descargado' : 'Exportar CSV'}
                </span>
              </button>
            </footer>
          </>
        )}

        {/* Sección de PDFs generados / unificados */}
        {generatedPdfs.length > 0 && (
          <div className="pt-3 border-t border-light-outline-variant flex flex-col gap-2">
            <h3 className="font-headline text-[13px] font-bold text-light-on-surface">
              Archivos PDF Generados / Unificados ({generatedPdfs.length})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {generatedPdfs.map((item, idx) => (
                <button
                  key={`${item.file.name}-${idx}`}
                  type="button"
                  onClick={() => downloadFile(item.file)}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant hover:bg-light-surface-container text-left cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="font-headline text-[12px] font-semibold text-light-on-surface truncate">
                      {item.label}
                    </p>
                    <p className="font-mono text-[10px] text-light-on-surface-variant truncate">
                      {item.file.name}
                    </p>
                  </div>
                  <Download className="w-4 h-4 text-light-secondary shrink-0" />
                </button>
              ))}
            </div>
          </div>
        )}
      </article>
    </section>
  );
}
