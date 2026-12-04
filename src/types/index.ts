export type FieldType = 'text' | 'number' | 'date' | 'currency';

export type TemplateCategory =
  | 'rif'
  | 'cedula'
  | 'contacto_bancario'
  | 'constitutivo'
  | 'custom';

export interface TemplateField {
  id: string;
  key: string;
  label: string;
  type: FieldType;
  instruction: string;
  isInferred?: boolean;
}

export interface DocumentTemplate {
  id: string;
  name: string;
  description: string;
  category: TemplateCategory;
  skipExtraction?: boolean;
  fields: TemplateField[];
}

export type AIProvider = 'mock' | 'gemini' | 'openai';

export interface AIConfig {
  provider: AIProvider;
  apiKey: string;
  geminiModel: string;
  openaiModel: string;
  googleMapsApiKey?: string;
}

export type ExtractedValues = Record<string, string>;

export type SampleId = 'rif' | 'cedula' | 'contacto_bancario' | 'constitutivo';

export interface SampleDocument {
  id: SampleId;
  label: string;
  templateId: string;
  filename: string;
  headerBadge: string;
  docId: string;
  docTitle: string;
  docBody: string;
  isImageSample?: boolean;
  mockData: ExtractedValues;
}

export interface CapturedDocItem {
  id: string;
  filename: string;
  originalFile: File | null;
  pdfFile: File | null;
  sampleId: SampleId | null;
  detectedCategory: TemplateCategory;
  detectedLabel: string;
  templateId: string;
  values: ExtractedValues;
  territoryVerified: boolean;
  convertedToPdf: boolean;
  skipExtraction: boolean;
  status: 'pending' | 'extracting' | 'done' | 'skipped' | 'error';
  errorMessage?: string;
}

export type PhotoGroupKey = 'fachada' | 'parte_interna' | 'inventario';

export interface PhotoGroupState {
  key: PhotoGroupKey;
  label: string;
  description: string;
  photos: File[];
  mergedPdf: File | null;
}

export interface ParroquiaInfo {
  nombre: string;
  codigoPostal: string;
}

export interface MunicipioInfo {
  nombre: string;
  capital: string;
  parroquias: ParroquiaInfo[];
}

export interface EstadoInfo {
  estado: string;
  municipios: MunicipioInfo[];
}

export interface VenezuelaTerritoriesData {
  estados: EstadoInfo[];
}
