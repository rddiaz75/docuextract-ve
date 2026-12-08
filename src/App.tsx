import { useEffect, useState } from 'react';
import { Header } from './components/Header';
import { DocumentCapturePanel } from './components/DocumentCapturePanel';
import { PhotoGroupsWizard } from './components/PhotoGroupsWizard';
import { DynamicExtractionForm } from './components/DynamicExtractionForm';
import { TemplateManagerModal } from './components/TemplateManagerModal';
import { AISettingsModal } from './components/AISettingsModal';
import { InstallAppBanner } from './components/InstallAppBanner';
import { ClickSpark } from './components/reactbits/ClickSpark';
import { DEFAULT_TEMPLATES } from './data/defaultTemplates';
import { useLocalStorage } from './hooks/useLocalStorage';
import {
  calculateAgeFromBirthDate,
  detectAndExtractDocument,
} from './services/aiExtractor';
import { enrichAddressWithMaps } from './services/mapsEnricher';
import { normalizeTerritoryMatch } from './utils/venezuelaGeo';
import {
  compressImageToPdfUnderLimit,
  imagesToSinglePdf,
  MAX_DOC_BYTES,
} from './utils/pdfUtils';
import {
  buildExpedienteFolderName,
  buildExpedientePassword,
  DirectoryHandleLike,
  exportExpediente,
  ExportResult,
  pickDestinationDirectory,
} from './utils/expedienteExporter';
import {
  AIConfig,
  CapturedDocItem,
  DocumentTemplate,
  PhotoGroupKey,
  PhotoGroupState,
  SampleDocument,
} from './types';

const ENV_GEMINI_KEY = (import.meta.env.VITE_GEMINI_API_KEY || '').trim();
const ENV_MAPS_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();

const DEFAULT_AI_CONFIG: AIConfig = {
  provider: ENV_GEMINI_KEY ? 'gemini' : 'mock',
  apiKey: ENV_GEMINI_KEY,
  geminiModel: 'gemini-3.5-flash-lite',
  openaiModel: 'gpt-4o',
  googleMapsApiKey: ENV_MAPS_KEY,
};

const INITIAL_PHOTO_GROUPS: PhotoGroupState[] = [
  {
    key: 'fachada',
    label: 'Fachada',
    description: 'Fotos exteriores del frente y aviso del establecimiento.',
    photos: [],
    mergedPdf: null,
  },
  {
    key: 'parte_interna',
    label: 'Parte Interna',
    description: 'Fotos del interior, áreas de atención y oficinas.',
    photos: [],
    mergedPdf: null,
  },
  {
    key: 'inventario',
    label: 'Inventario',
    description: 'Fotos de mercancía, estanterías o equipos.',
    photos: [],
    mergedPdf: null,
  },
];

export function App() {
  const [templates, setTemplates] = useLocalStorage<DocumentTemplate[]>(
    'docuextract_ve_templates_v3',
    DEFAULT_TEMPLATES
  );
  const [aiConfig, setAiConfig] = useLocalStorage<AIConfig>(
    'docuextract_ve_ai_config_v1',
    DEFAULT_AI_CONFIG
  );
  const [theme, setTheme] = useLocalStorage<'light' | 'dark'>(
    'docuextract_ve_theme_v1',
    'light'
  );

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#131411' : '#932C17');
    }
  }, [theme]);

  const [workflowStage, setWorkflowStage] = useState<'documents' | 'photos'>(
    'documents'
  );

  // Multi-documento
  const [documents, setDocuments] = useState<CapturedDocItem[]>([]);
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isEnrichingMaps, setIsEnrichingMaps] = useState(false);
  const [askAddAnotherDoc, setAskAddAnotherDoc] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // 3 grupos de fotos
  const [photoGroups, setPhotoGroups] =
    useState<PhotoGroupState[]>(INITIAL_PHOTO_GROUPS);
  const [activeGroupKey, setActiveGroupKey] =
    useState<PhotoGroupKey>('fachada');
  const [isMergingPhotos, setIsMergingPhotos] = useState(false);
  const [photosCompleted, setPhotosCompleted] = useState(false);

  // Carpeta destino y exportación final
  const [selectedDir, setSelectedDir] = useState<DirectoryHandleLike | null>(
    null
  );
  const [isExporting, setIsExporting] = useState(false);
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);

  // Modales
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [isAIModalOpen, setIsAIModalOpen] = useState(false);
  const [modalTemplateId, setModalTemplateId] = useState(DEFAULT_TEMPLATES[0].id);

  const activeDoc = documents.find((d) => d.id === activeDocId) || null;
  const activeTemplateForModal =
    templates.find((t) => t.id === (activeDoc?.templateId || modalTemplateId)) ||
    templates[0];

  const suggestedFolderName = buildExpedienteFolderName(documents);
  const generatedPassword = buildExpedientePassword(documents);

  const handleClearAll = () => {
    setDocuments([]);
    setActiveDocId(null);
    setAskAddAnotherDoc(false);
    setPhotoGroups(INITIAL_PHOTO_GROUPS);
    setActiveGroupKey('fachada');
    setPhotosCompleted(false);
    setExportResult(null);
    setStatusMessage(null);
    setErrorMessage(null);
    setWorkflowStage('documents');
  };

  const processNewDocument = async (
    file: File | null,
    sample: SampleDocument | null
  ) => {
    setIsExtracting(true);
    setErrorMessage(null);
    setStatusMessage(null);
    setExportResult(null);

    try {
      const result = await detectAndExtractDocument({
        file,
        sampleId: sample?.id ?? null,
        templates,
        config: aiConfig,
      });

      const newDoc: CapturedDocItem = {
        id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        filename: file ? file.name : sample?.filename || 'documento',
        originalFile: result.croppedFile || file,
        pdfFile: result.pdfFile,
        sampleId: sample?.id ?? null,
        detectedCategory: result.detectedCategory,
        detectedLabel: result.detectedLabel,
        templateId: result.templateId,
        values: result.values,
        territoryVerified: result.territoryVerified,
        convertedToPdf: result.convertedToPdf,
        skipExtraction: result.skipExtraction,
        status: result.skipExtraction ? 'skipped' : 'done',
      };

      setDocuments((prev) => [...prev, newDoc]);
      setActiveDocId(newDoc.id);
      setAskAddAnotherDoc(true);

      const sourceLabel =
        result.source === 'mock'
          ? 'Modo Simulación'
          : result.source === 'gemini'
          ? 'Gemini 3.5 Flash-Lite'
          : 'OpenAI Vision';

      const cropNote = result.wasAutoCropped ? ' · Foto recortada automáticamente' : '';
      if (result.skipExtraction) {
        setStatusMessage(
          `Detectado: ${result.detectedLabel} (${sourceLabel}). No requiere extracción.`
        );
      } else {
        setStatusMessage(
          `Detectado: ${result.detectedLabel} (${sourceLabel}) en ${result.durationMs} ms${cropNote}.`
        );
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Ocurrió un error al procesar el documento.'
      );
    } finally {
      setIsExtracting(false);
    }
  };

  const handleRemoveDoc = (id: string) => {
    setDocuments((prev) => {
      const next = prev.filter((d) => d.id !== id);
      if (activeDocId === id) {
        setActiveDocId(next[0]?.id ?? null);
      }
      if (next.length === 0) {
        setAskAddAnotherDoc(false);
      }
      return next;
    });
  };

  const handleUpdateDocImage = async (docId: string, croppedFile: File) => {
    const target = documents.find((d) => d.id === docId);
    if (!target) return;

    let nextPdfFile = target.pdfFile;
    if (target.detectedCategory === 'rif') {
      const baseName = croppedFile.name.replace(/\.[^.]+$/, '');
      nextPdfFile = await compressImageToPdfUnderLimit(
        croppedFile,
        `${baseName}_RIF.pdf`,
        MAX_DOC_BYTES
      );
    }

    setDocuments((prev) =>
      prev.map((d) =>
        d.id === docId
          ? { ...d, originalFile: croppedFile, pdfFile: nextPdfFile }
          : d
      )
    );
    setStatusMessage(
      `Recorte aplicado a ${target.detectedLabel}${
        target.detectedCategory === 'rif' ? ' (PDF actualizado)' : ''
      }.`
    );
  };

  const handleChangeDocTemplate = (docId: string, templateId: string) => {
    const tpl = templates.find((t) => t.id === templateId);
    setDocuments((prev) =>
      prev.map((d) =>
        d.id === docId
          ? {
              ...d,
              templateId,
              skipExtraction: Boolean(tpl?.skipExtraction),
            }
          : d
      )
    );
  };

  const handleChangeValue = (docId: string, key: string, val: string) => {
    setDocuments((prev) =>
      prev.map((d) => {
        if (d.id !== docId) return d;
        const nextValues = { ...d.values, [key]: val };
        if (key === 'fecha_nacimiento' && d.detectedCategory === 'cedula') {
          const calcAge = calculateAgeFromBirthDate(val);
          if (calcAge) nextValues.edad = calcAge;
        }
        return { ...d, values: nextValues };
      })
    );
  };

  const handleEnrichWithMaps = async (docId: string) => {
    const doc = documents.find((d) => d.id === docId);
    if (!doc) return;
    setIsEnrichingMaps(true);
    setErrorMessage(null);
    try {
      const enriched = await enrichAddressWithMaps(
        doc.values,
        aiConfig.googleMapsApiKey
      );
      const match = normalizeTerritoryMatch(
        enriched.estado,
        enriched.municipio,
        enriched.parroquia
      );
      setDocuments((prev) =>
        prev.map((d) =>
          d.id === docId
            ? { ...d, values: enriched, territoryVerified: match.verified }
            : d
        )
      );
      setStatusMessage(
        'Dirección y punto de referencia actualizados desde Maps.'
      );
    } catch {
      setErrorMessage('No se pudo consultar Maps para esta dirección.');
    } finally {
      setIsEnrichingMaps(false);
    }
  };

  const handleAddGroupPhotos = (groupKey: PhotoGroupKey, files: File[]) => {
    setPhotosCompleted(false);
    setExportResult(null);
    setPhotoGroups((prev) =>
      prev.map((g) =>
        g.key === groupKey
          ? { ...g, photos: [...g.photos, ...files], mergedPdf: null }
          : g
      )
    );
  };

  const handleRemoveGroupPhoto = (groupKey: PhotoGroupKey, index: number) => {
    setPhotoGroups((prev) =>
      prev.map((g) => {
        if (g.key !== groupKey) return g;
        const nextPhotos = g.photos.filter((_, i) => i !== index);
        return { ...g, photos: nextPhotos, mergedPdf: null };
      })
    );
  };

  const handleContinuePhotoGroup = async () => {
    const currentIndex = photoGroups.findIndex((g) => g.key === activeGroupKey);
    const currentGroup = photoGroups[currentIndex];
    const groupFileNames: Record<PhotoGroupKey, string> = {
      fachada: 'Fachada.pdf',
      parte_interna: 'Parte_Interna.pdf',
      inventario: 'Inventario.pdf',
    };

    if (currentGroup && currentGroup.photos.length > 0) {
      setIsMergingPhotos(true);
      try {
        const merged = await imagesToSinglePdf(
          currentGroup.photos,
          groupFileNames[currentGroup.key]
        );
        setPhotoGroups((prev) =>
          prev.map((g) =>
            g.key === activeGroupKey ? { ...g, mergedPdf: merged } : g
          )
        );
      } catch (err) {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'No se pudo unificar las fotos en PDF.'
        );
      } finally {
        setIsMergingPhotos(false);
      }
    }

    if (currentIndex < photoGroups.length - 1) {
      setActiveGroupKey(photoGroups[currentIndex + 1].key);
    } else {
      setPhotosCompleted(true);
    }
  };

  const handlePickDirectory = async () => {
    setErrorMessage(null);
    try {
      const handle = await pickDestinationDirectory();
      setSelectedDir(handle);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'No se pudo seleccionar la carpeta de destino.'
      );
    }
  };

  const handleFinishAndDownload = async () => {
    setIsExporting(true);
    setErrorMessage(null);
    try {
      const res = await exportExpediente(
        documents,
        photoGroups,
        templates,
        selectedDir
      );
      setExportResult(res);
      setStatusMessage(
        res.mode === 'folder'
          ? `Expediente guardado en "${res.folderName}" (${res.fileCount} archivos).`
          : `ZIP descargado con la carpeta "${res.folderName}" (${res.fileCount} archivos).`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'No se pudo exportar el expediente.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleUpdateTemplate = (updated: DocumentTemplate) => {
    setTemplates((prev) =>
      prev.map((t) => (t.id === updated.id ? updated : t))
    );
  };

  const handleCreateTemplate = (name: string) => {
    const newTpl: DocumentTemplate = {
      id: `custom-${Date.now()}`,
      name,
      description: 'Plantilla personalizada',
      category: 'custom',
      fields: [
        {
          id: `fld-${Date.now()}`,
          key: 'campo_principal',
          label: 'Campo Principal',
          type: 'text',
          instruction: 'Extrae el dato principal del documento.',
        },
      ],
    };
    setTemplates((prev) => [...prev, newTpl]);
    setModalTemplateId(newTpl.id);
  };

  const handleRestoreDefaults = () => {
    setTemplates(DEFAULT_TEMPLATES);
    setModalTemplateId(DEFAULT_TEMPLATES[0].id);
  };

  const canClear =
    documents.length > 0 || photoGroups.some((g) => g.photos.length > 0);

  return (
    <ClickSpark
      sparkColor={theme === 'dark' ? '#FFB4A4' : '#932C17'}
      className="min-h-screen flex flex-col bg-light-surface text-light-on-surface"
    >
      <Header
        provider={aiConfig.provider}
        canClear={canClear}
        theme={theme}
        onToggleTheme={() =>
          setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
        }
        onOpenAISettings={() => setIsAIModalOpen(true)}
        onOpenTemplates={() => setIsTemplateModalOpen(true)}
        onClearAll={handleClearAll}
      />

      <InstallAppBanner />

      {/* Barra de progreso del flujo */}
      <div className="bg-light-surface-container-low border-b border-light-outline-variant">
        <div className="max-w-6xl mx-auto px-4 py-2 flex items-center gap-2">
          <button
            type="button"
            aria-current={workflowStage === 'documents' ? 'step' : undefined}
            onClick={() => setWorkflowStage('documents')}
            className={`min-h-[38px] px-3 py-1.5 rounded-full text-[12px] font-headline font-semibold whitespace-nowrap cursor-pointer ${
              workflowStage === 'documents'
                ? 'bg-light-primary text-light-on-primary'
                : 'bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant'
            }`}
          >
            1. Documentos ({documents.length})
          </button>
          <span className="text-light-outline text-[12px]" aria-hidden="true">→</span>
          <button
            type="button"
            aria-current={workflowStage === 'photos' ? 'step' : undefined}
            onClick={() => setWorkflowStage('photos')}
            className={`min-h-[38px] px-3 py-1.5 rounded-full text-[12px] font-headline font-semibold whitespace-nowrap cursor-pointer ${
              workflowStage === 'photos'
                ? 'bg-light-primary text-light-on-primary'
                : 'bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant'
            }`}
          >
            <span className="sm:hidden">2. Fotos (3 grupos)</span>
            <span className="hidden sm:inline">
              2. Fotos: Fachada · Interna · Inventario
            </span>
          </button>
        </div>
      </div>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {workflowStage === 'documents' ? (
          <DocumentCapturePanel
            documents={documents}
            activeDocId={activeDocId}
            isExtracting={isExtracting}
            askAddAnotherDoc={askAddAnotherDoc}
            onAddFile={(file) => processNewDocument(file, null)}
            onAddSample={(sample) => processNewDocument(null, sample)}
            onSelectDoc={setActiveDocId}
            onRemoveDoc={handleRemoveDoc}
            onUpdateDocImage={handleUpdateDocImage}
            onTriggerAddAnother={() => setAskAddAnotherDoc(false)}
            onContinueToPhotos={() => setWorkflowStage('photos')}
          />
        ) : (
          <PhotoGroupsWizard
            groups={photoGroups}
            activeGroupKey={activeGroupKey}
            isMerging={isMergingPhotos}
            isCompleted={photosCompleted}
            suggestedFolderName={suggestedFolderName}
            generatedPassword={generatedPassword}
            selectedDir={selectedDir}
            isExporting={isExporting}
            exportResult={exportResult}
            onAddPhotos={handleAddGroupPhotos}
            onRemovePhoto={handleRemoveGroupPhoto}
            onContinueGroup={handleContinuePhotoGroup}
            onSelectGroup={(key) => {
              setPhotosCompleted(false);
              setActiveGroupKey(key);
            }}
            onBackToDocuments={() => setWorkflowStage('documents')}
            onPickDirectory={handlePickDirectory}
            onFinishAndDownload={handleFinishAndDownload}
          />
        )}

        <DynamicExtractionForm
          templates={templates}
          documents={documents}
          activeDoc={activeDoc}
          photoGroups={photoGroups}
          statusMessage={statusMessage}
          errorMessage={errorMessage}
          isEnrichingMaps={isEnrichingMaps}
          onSelectDoc={setActiveDocId}
          onChangeDocTemplate={handleChangeDocTemplate}
          onChangeValue={handleChangeValue}
          onEnrichWithMaps={handleEnrichWithMaps}
        />
      </main>

      <TemplateManagerModal
        isOpen={isTemplateModalOpen}
        templates={templates}
        activeTemplateId={activeTemplateForModal.id}
        onClose={() => setIsTemplateModalOpen(false)}
        onSelectTemplate={setModalTemplateId}
        onUpdateTemplate={handleUpdateTemplate}
        onCreateTemplate={handleCreateTemplate}
        onRestoreDefaults={handleRestoreDefaults}
      />

      <AISettingsModal
        isOpen={isAIModalOpen}
        config={aiConfig}
        activeTemplate={activeTemplateForModal}
        onClose={() => setIsAIModalOpen(false)}
        onSaveConfig={setAiConfig}
      />
    </ClickSpark>
  );
}

export default App;
