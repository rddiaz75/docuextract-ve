import {
  AIConfig,
  DocumentTemplate,
  ExtractedValues,
  SampleId,
  TemplateCategory,
} from '../types';
import { MOCK_SAMPLES } from '../data/mockSamples';
import { buildAutoDetectSystemPrompt } from './systemPrompt';
import { normalizeTerritoryMatch } from '../utils/venezuelaGeo';
import {
  compressImageToPdfUnderLimit,
  mockCardToPdf,
} from '../utils/pdfUtils';
import { autoCropDocumentImage } from '../utils/imageCropUtils';
import { enrichAddressWithMaps } from './mapsEnricher';

export function calculateAgeFromBirthDate(birthDateStr: string): string {
  const clean = birthDateStr.trim();
  if (!clean) return '';

  let day = 0;
  let month = 0;
  let year = 0;

  const dmy = clean.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  const ymd = clean.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);

  if (dmy) {
    day = parseInt(dmy[1], 10);
    month = parseInt(dmy[2], 10);
    year = parseInt(dmy[3], 10);
  } else if (ymd) {
    year = parseInt(ymd[1], 10);
    month = parseInt(ymd[2], 10);
    day = parseInt(ymd[3], 10);
  } else {
    return '';
  }

  if (!year || month < 1 || month > 12 || day < 1 || day > 31) return '';

  const today = new Date();
  let age = today.getFullYear() - year;
  const mDiff = today.getMonth() + 1 - month;
  if (mDiff < 0 || (mDiff === 0 && today.getDate() < day)) {
    age--;
  }
  return age >= 0 && age <= 130 ? String(age) : '';
}

export interface AutoExtractionInput {
  file: File | null;
  sampleId: SampleId | null;
  templates: DocumentTemplate[];
  config: AIConfig;
}

export interface AutoExtractionResult {
  detectedCategory: TemplateCategory;
  detectedLabel: string;
  templateId: string;
  values: ExtractedValues;
  territoryVerified: boolean;
  skipExtraction: boolean;
  pdfFile: File | null;
  convertedToPdf: boolean;
  croppedFile: File | null;
  wasAutoCropped: boolean;
  source: 'mock' | 'gemini' | 'openai';
  durationMs: number;
}

const CATEGORY_LABELS: Record<TemplateCategory, string> = {
  rif: 'RIF (SENIAT)',
  cedula: 'Cédula de Identidad (V/E)',
  contacto_bancario: 'Cuenta Bancaria / Contacto',
  constitutivo: 'Documento Constitutivo',
  custom: 'Documento Personalizado',
};

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () =>
      reject(new Error('No se pudo leer el archivo seleccionado.'));
    reader.readAsDataURL(file);
  });
}

function extractJsonFromText(rawText: string): Record<string, unknown> {
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1) {
    throw new Error('La respuesta de la IA no contiene un objeto JSON válido.');
  }
  return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
}

function inferCategoryFromFilename(filename: string): TemplateCategory {
  const lower = filename.toLowerCase();
  if (
    lower.includes('constitutiv') ||
    lower.includes('acta') ||
    lower.includes('mercantil') ||
    lower.includes('estatuto')
  ) {
    return 'constitutivo';
  }
  if (
    lower.includes('ced') ||
    lower.includes('saime') ||
    lower.includes('dni') ||
    lower.includes('identidad')
  ) {
    return 'cedula';
  }
  if (
    lower.includes('cuenta') ||
    lower.includes('banco') ||
    lower.includes('correo') ||
    lower.includes('tel') ||
    lower.includes('contacto') ||
    lower.includes('pago')
  ) {
    return 'contacto_bancario';
  }
  return 'rif';
}

function mapAndValidateValues(
  rawObj: Record<string, unknown>,
  template: DocumentTemplate
): { values: ExtractedValues; territoryVerified: boolean } {
  const values: ExtractedValues = {};
  for (const field of template.fields) {
    const rawVal = rawObj[field.key];
    values[field.key] =
      rawVal !== undefined && rawVal !== null ? String(rawVal).trim() : '';
  }

  let territoryVerified = false;
  if ('estado' in values || 'municipio' in values || 'parroquia' in values) {
    const match = normalizeTerritoryMatch(
      values.estado,
      values.municipio,
      values.parroquia
    );
    if ('estado' in values && match.estado) values.estado = match.estado;
    if ('municipio' in values && match.municipio)
      values.municipio = match.municipio;
    if ('parroquia' in values && match.parroquia)
      values.parroquia = match.parroquia;
    territoryVerified = match.verified;
  }

  return { values, territoryVerified };
}

async function maybeConvertRifImageToPdf(
  category: TemplateCategory,
  file: File | null,
  sampleId: SampleId | null
): Promise<{ pdfFile: File | null; convertedToPdf: boolean }> {
  if (category !== 'rif') {
    return { pdfFile: file?.type === 'application/pdf' ? file : null, convertedToPdf: false };
  }

  if (file) {
    if (file.type === 'application/pdf') {
      return { pdfFile: file, convertedToPdf: false };
    }
    const baseName = file.name.replace(/\.[^.]+$/, '');
    const pdfFile = await compressImageToPdfUnderLimit(
      file,
      `${baseName}_RIF.pdf`
    );
    return { pdfFile, convertedToPdf: true };
  }

  if (sampleId === 'rif') {
    const rifSample = MOCK_SAMPLES.find((s) => s.id === 'rif')!;
    const pdfFile = await mockCardToPdf(
      rifSample.headerBadge,
      `${rifSample.docId} — ${rifSample.docTitle}`,
      rifSample.docBody,
      'Muestra_RIF_SENIAT.pdf'
    );
    return { pdfFile, convertedToPdf: true };
  }

  return { pdfFile: null, convertedToPdf: false };
}

export async function detectAndExtractDocument(
  input: AutoExtractionInput
): Promise<AutoExtractionResult> {
  const startTime = performance.now();
  const { file, sampleId, templates, config } = input;

  // 1. MODO SIMULACIÓN
  if (config.provider === 'mock') {
    await new Promise((r) => setTimeout(r, 550));

    let category: TemplateCategory = 'rif';
    if (sampleId) {
      category = sampleId;
    } else if (file) {
      category = inferCategoryFromFilename(file.name);
    }

    const template =
      templates.find((t) => t.category === category) || templates[0];
    const sample =
      MOCK_SAMPLES.find((s) => s.id === category) || MOCK_SAMPLES[0];

    const skipExtraction = Boolean(template.skipExtraction || category === 'constitutivo');
    let { values, territoryVerified } = skipExtraction
      ? { values: {}, territoryVerified: false }
      : mapAndValidateValues(sample.mockData, template);

    if (category === 'cedula' && values.fecha_nacimiento) {
      const calc = calculateAgeFromBirthDate(values.fecha_nacimiento);
      if (calc) values.edad = calc;
    }

    if (category === 'rif') {
      values = await enrichAddressWithMaps(values, config.googleMapsApiKey);
    }

    let workingFile = file;
    let wasAutoCropped = false;
    if (
      workingFile &&
      workingFile.type.startsWith('image/') &&
      (category === 'rif' || category === 'cedula')
    ) {
      const croppedRes = await autoCropDocumentImage(workingFile);
      workingFile = croppedRes.file;
      wasAutoCropped = croppedRes.wasCropped;
    }

    const { pdfFile, convertedToPdf } = await maybeConvertRifImageToPdf(
      category,
      workingFile,
      sampleId
    );

    return {
      detectedCategory: category,
      detectedLabel: CATEGORY_LABELS[category],
      templateId: template.id,
      values,
      territoryVerified,
      skipExtraction,
      pdfFile,
      convertedToPdf,
      croppedFile: workingFile,
      wasAutoCropped,
      source: 'mock',
      durationMs: Math.round(performance.now() - startTime),
    };
  }

  // Validaciones para API en vivo
  if (!config.apiKey.trim()) {
    throw new Error(
      'Falta la API Key. Configúrala en el botón de IA o activa el Modo Simulación.'
    );
  }
  if (!file) {
    throw new Error(
      'En modo API en vivo debes subir o tomar foto de un archivo real.'
    );
  }

  const systemPrompt = buildAutoDetectSystemPrompt(templates);
  const base64Data = await fileToBase64(file);
  const mimeType = file.type || 'image/jpeg';

  let rawResponseObj: Record<string, unknown> = {};

  if (config.provider === 'gemini') {
    const rawModel = config.geminiModel || 'gemini-3.5-flash-lite';
    const model =
      rawModel === 'gemini-2.5-flash' ? 'gemini-3.5-flash-lite' : rawModel;
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
      config.apiKey.trim()
    )}`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: 'Clasifica automáticamente este documento y extrae sus campos según las reglas de Venezuela en JSON puro.',
              },
              {
                inline_data: { mime_type: mimeType, data: base64Data },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!response.ok) {
      const errBody = await response.text();
      throw new Error(`Error de Gemini API (${response.status}): ${errBody.slice(0, 180)}`);
    }

    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    rawResponseObj = extractJsonFromText(rawText);
  } else {
    if (mimeType === 'application/pdf') {
      throw new Error(
        'OpenAI Vision requiere una imagen (.jpg, .png, .webp). Para PDFs usa Google Gemini 2.5 Flash.'
      );
    }

    const openaiModel = config.openaiModel || 'gpt-4o';
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: openaiModel,
        temperature: 0.1,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: 'Clasifica automáticamente este documento y extrae sus campos según las reglas de Venezuela en JSON puro.',
              },
              {
                type: 'image_url',
                image_url: {
                  url: `data:${mimeType};base64,${base64Data}`,
                  detail: 'high',
                },
              },
            ],
          },
        ],
      }),
    });

    if (!response.ok) {
      const errBody = await response.text();
      throw new Error(`Error de OpenAI API (${response.status}): ${errBody.slice(0, 180)}`);
    }

    const data = await response.json();
    const rawText = data?.choices?.[0]?.message?.content || '';
    rawResponseObj = extractJsonFromText(rawText);
  }

  const rawCategory = String(rawResponseObj.detected_type || 'rif') as TemplateCategory;
  const detectedCategory: TemplateCategory =
    rawCategory in CATEGORY_LABELS ? rawCategory : 'rif';

  const template =
    templates.find((t) => t.category === detectedCategory) || templates[0];
  const skipExtraction = Boolean(
    template.skipExtraction || detectedCategory === 'constitutivo'
  );

  const dataPayload =
    (rawResponseObj.data as Record<string, unknown>) || rawResponseObj;

  let { values, territoryVerified } = skipExtraction
    ? { values: {}, territoryVerified: false }
    : mapAndValidateValues(dataPayload, template);

  if (detectedCategory === 'cedula' && values.fecha_nacimiento) {
    const calc = calculateAgeFromBirthDate(values.fecha_nacimiento);
    if (calc) values.edad = calc;
  }

  if (detectedCategory === 'rif') {
    values = await enrichAddressWithMaps(values, config.googleMapsApiKey);
    const recheck = normalizeTerritoryMatch(
      values.estado,
      values.municipio,
      values.parroquia
    );
    territoryVerified = recheck.verified;
  }

  let workingFile: File | null = file;
  let wasAutoCropped = false;
  if (
    workingFile &&
    workingFile.type.startsWith('image/') &&
    (detectedCategory === 'rif' || detectedCategory === 'cedula')
  ) {
    const croppedRes = await autoCropDocumentImage(workingFile);
    workingFile = croppedRes.file;
    wasAutoCropped = croppedRes.wasCropped;
  }

  const { pdfFile, convertedToPdf } = await maybeConvertRifImageToPdf(
    detectedCategory,
    workingFile,
    sampleId
  );

  return {
    detectedCategory,
    detectedLabel: CATEGORY_LABELS[detectedCategory],
    templateId: template.id,
    values,
    territoryVerified,
    skipExtraction,
    pdfFile,
    convertedToPdf,
    croppedFile: workingFile,
    wasAutoCropped,
    source: config.provider,
    durationMs: Math.round(performance.now() - startTime),
  };
}
