import JSZip from 'jszip';
import { CapturedDocItem, PhotoGroupState } from '../types';
import { MOCK_SAMPLES } from '../data/mockSamples';
import {
  compressImageFileIfOverLimit,
  compressImageToPdfUnderLimit,
  downloadFile,
  imagesToSinglePdf,
  MAX_DOC_BYTES,
  mockCardToPdf,
} from './pdfUtils';

export interface DirectoryHandleLike {
  name: string;
  getDirectoryHandle: (
    name: string,
    options?: { create?: boolean }
  ) => Promise<DirectoryHandleLike>;
  getFileHandle: (
    name: string,
    options?: { create?: boolean }
  ) => Promise<{
    createWritable: () => Promise<{
      write: (data: Blob | BufferSource | string) => Promise<void>;
      close: () => Promise<void>;
    }>;
  }>;
}

export function supportsDirectoryPicker(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}

export async function pickDestinationDirectory(): Promise<DirectoryHandleLike> {
  if (!supportsDirectoryPicker()) {
    throw new Error(
      'Tu navegador no soporta seleccionar carpeta directa. Se descargará un archivo ZIP con la carpeta organizada.'
    );
  }
  const picker = (
    window as unknown as {
      showDirectoryPicker: (opts?: {
        mode?: 'read' | 'readwrite';
      }) => Promise<DirectoryHandleLike>;
    }
  ).showDirectoryPicker;
  return await picker({ mode: 'readwrite' });
}

function getTodaySpacedDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y} ${m} ${d}`;
}

function sanitizeFolderPart(input: string): string {
  return input
    .replace(/[<>:"/\\|?*]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Genera la contraseña:
 * Primer nombre con la primera letra en mayúscula seguido de "123*" (ej. "Carlos123*").
 */
export function buildExpedientePassword(documents: CapturedDocItem[]): string {
  const cedulaDoc = documents.find((d) => d.detectedCategory === 'cedula');
  const nombres = cedulaDoc?.values?.nombres?.trim() || '';
  const rifDoc = documents.find((d) => d.detectedCategory === 'rif');
  const razonSocial = rifDoc?.values?.razon_social?.trim() || '';

  const source = nombres || razonSocial || 'Usuario';
  const rawFirstWord = source.split(/\s+/)[0].replace(/[^a-zA-ZÁÉÍÓÚÑáéíóúñ]/g, '');
  const word = rawFirstWord || 'Usuario';
  const capitalized =
    word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  return `${capitalized}123*`;
}

/**
 * Construye el nombre de la carpeta: "YYYY MM DD Nombre Completo"
 */
export function buildExpedienteFolderName(
  documents: CapturedDocItem[]
): string {
  const datePart = getTodaySpacedDate();

  const cedulaDoc = documents.find((d) => d.detectedCategory === 'cedula');
  const nombres = cedulaDoc?.values?.nombres?.trim() || '';
  const apellidos = cedulaDoc?.values?.apellidos?.trim() || '';
  let fullName = `${nombres} ${apellidos}`.trim();

  if (!fullName) {
    const rifDoc = documents.find((d) => d.detectedCategory === 'rif');
    fullName = rifDoc?.values?.razon_social?.trim() || 'Expediente';
  }

  const safeName = sanitizeFolderPart(fullName) || 'Expediente';
  return `${datePart} ${safeName}`;
}

/**
 * Genera un único archivo de texto con toda la información extraída de los documentos
 * y la contraseña generada al final.
 */
export function buildUnifiedInfoFile(
  documents: CapturedDocItem[],
  templates: { id: string; fields: { key: string; label: string }[] }[]
): File {
  const lines: string[] = [];
  lines.push('==================================================');
  lines.push('DOCUEXTRACT VE — INFORMACIÓN DEL EXPEDIENTE');
  lines.push(`Fecha: ${getTodaySpacedDate()}`);
  lines.push('==================================================');
  lines.push('');

  documents.forEach((doc, idx) => {
    lines.push(`[${idx + 1}] ${doc.detectedLabel} (${doc.filename})`);
    if (doc.skipExtraction) {
      lines.push('  - Documento adjunto (no requiere extracción de datos).');
    } else {
      const tpl = templates.find((t) => t.id === doc.templateId);
      if (tpl && tpl.fields.length > 0) {
        for (const f of tpl.fields) {
          lines.push(`  - ${f.label}: ${doc.values[f.key] ?? ''}`);
        }
      } else {
        for (const [k, v] of Object.entries(doc.values)) {
          lines.push(`  - ${k}: ${v}`);
        }
      }
    }
    lines.push('');
  });

  const password = buildExpedientePassword(documents);
  lines.push('--------------------------------------------------');
  lines.push(`Contraseña generada: ${password}`);
  lines.push('--------------------------------------------------');

  const content = lines.join('\n');
  return new File([content], 'Informacion_Expediente.txt', {
    type: 'text/plain;charset=utf-8',
  });
}

function getFileExt(file: File | null, fallback = 'jpg'): string {
  if (!file) return fallback;
  const parts = file.name.split('.');
  if (parts.length > 1) return parts[parts.length - 1].toLowerCase();
  if (file.type === 'application/pdf') return 'pdf';
  if (file.type === 'image/png') return 'png';
  return fallback;
}

/**
 * Reúne todos los archivos del expediente con sus nombres oficiales:
 * - Fotos por grupo: Fachada.pdf, Parte_Interna.pdf, Inventario.pdf
 * - RIF en PDF comprimido a < 4.9 MB: RIF.pdf
 * - Cédula: Cedula.<ext>
 * - Otros documentos: Cuenta_Contacto.<ext>, Documento_Constitutivo.<ext>
 */
export async function collectExpedienteFiles(
  documents: CapturedDocItem[],
  photoGroups: PhotoGroupState[]
): Promise<File[]> {
  const result: File[] = [];
  const usedNames = new Set<string>();

  const uniqueName = (desired: string): string => {
    if (!usedNames.has(desired)) {
      usedNames.add(desired);
      return desired;
    }
    const dot = desired.lastIndexOf('.');
    const base = dot > -1 ? desired.slice(0, dot) : desired;
    const ext = dot > -1 ? desired.slice(dot) : '';
    let i = 2;
    while (usedNames.has(`${base}_${i}${ext}`)) i++;
    const finalName = `${base}_${i}${ext}`;
    usedNames.add(finalName);
    return finalName;
  };

  for (const doc of documents) {
    if (doc.detectedCategory === 'rif') {
      let rifPdf = doc.pdfFile;
      if (!rifPdf && doc.originalFile) {
        if (doc.originalFile.type === 'application/pdf') {
          rifPdf = doc.originalFile;
        } else {
          rifPdf = await compressImageToPdfUnderLimit(
            doc.originalFile,
            'RIF.pdf',
            MAX_DOC_BYTES
          );
        }
      }
      if (!rifPdf) {
        const sample = MOCK_SAMPLES.find((s) => s.id === 'rif')!;
        rifPdf = await mockCardToPdf(
          sample.headerBadge,
          `${sample.docId} — ${sample.docTitle}`,
          sample.docBody,
          'RIF.pdf'
        );
      }
      const name = uniqueName('RIF.pdf');
      result.push(new File([rifPdf], name, { type: 'application/pdf' }));
      continue;
    }

    if (doc.detectedCategory === 'cedula') {
      if (doc.originalFile) {
        const ext = getFileExt(doc.originalFile, 'jpg');
        const name = uniqueName(`Cedula.${ext}`);
        const finalFile = await compressImageFileIfOverLimit(
          doc.originalFile,
          name,
          MAX_DOC_BYTES
        );
        result.push(finalFile);
      } else {
        const sample = MOCK_SAMPLES.find((s) => s.id === 'cedula')!;
        const pdf = await mockCardToPdf(
          sample.headerBadge,
          `${sample.docId} — ${sample.docTitle}`,
          sample.docBody,
          uniqueName('Cedula.pdf')
        );
        result.push(pdf);
      }
      continue;
    }

    const baseLabel =
      doc.detectedCategory === 'constitutivo'
        ? 'Documento_Constitutivo'
        : doc.detectedCategory === 'contacto_bancario'
        ? 'Cuenta_Contacto'
        : 'Documento';

    if (doc.originalFile) {
      const ext = getFileExt(doc.originalFile, 'pdf');
      const name = uniqueName(`${baseLabel}.${ext}`);
      const finalFile = await compressImageFileIfOverLimit(
        doc.originalFile,
        name,
        MAX_DOC_BYTES
      );
      result.push(finalFile);
    } else {
      const sample = MOCK_SAMPLES.find((s) => s.id === doc.sampleId);
      const pdf = await mockCardToPdf(
        sample?.headerBadge || doc.detectedLabel,
        sample?.docId || doc.filename,
        sample?.docBody || '',
        uniqueName(`${baseLabel}.pdf`)
      );
      result.push(pdf);
    }
  }

  // Grupos de fotos con el nombre que corresponde a cada grupo
  const groupFileNames: Record<string, string> = {
    fachada: 'Fachada.pdf',
    parte_interna: 'Parte_Interna.pdf',
    inventario: 'Inventario.pdf',
  };

  for (const grp of photoGroups) {
    if (grp.photos.length === 0 && !grp.mergedPdf) continue;
    const targetName = uniqueName(
      groupFileNames[grp.key] || `${grp.label}.pdf`
    );
    const pdf =
      grp.mergedPdf ||
      (await imagesToSinglePdf(grp.photos, targetName, MAX_DOC_BYTES));
    result.push(new File([pdf], targetName, { type: 'application/pdf' }));
  }

  return result;
}

export interface ExportResult {
  mode: 'folder' | 'zip';
  folderName: string;
  fileCount: number;
  filesSummary: Array<{ name: string; sizeKB: number }>;
}

export async function exportExpediente(
  documents: CapturedDocItem[],
  photoGroups: PhotoGroupState[],
  templates: { id: string; fields: { key: string; label: string }[] }[],
  dirHandle?: DirectoryHandleLike | null
): Promise<ExportResult> {
  const folderName = buildExpedienteFolderName(documents);
  const files = await collectExpedienteFiles(documents, photoGroups);
  if (documents.length > 0) {
    files.push(buildUnifiedInfoFile(documents, templates));
  }

  if (files.length === 0) {
    throw new Error('No hay documentos ni fotos para descargar.');
  }

  const filesSummary = files.map((f) => ({
    name: f.name,
    sizeKB: Math.max(1, Math.round(f.size / 1024)),
  }));

  if (dirHandle) {
    const subFolder = await dirHandle.getDirectoryHandle(folderName, {
      create: true,
    });
    for (const file of files) {
      const fileHandle = await subFolder.getFileHandle(file.name, {
        create: true,
      });
      const writable = await fileHandle.createWritable();
      await writable.write(file);
      await writable.close();
    }
    return {
      mode: 'folder',
      folderName: `${dirHandle.name}/${folderName}`,
      fileCount: files.length,
      filesSummary,
    };
  }

  // Fallback universal: ZIP con la carpeta YYYYMMDD Nombre Completo/
  const zip = new JSZip();
  const folder = zip.folder(folderName)!;
  for (const file of files) {
    folder.file(file.name, file);
  }
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const zipFile = new File([zipBlob], `${folderName}.zip`, {
    type: 'application/zip',
  });
  downloadFile(zipFile);

  return {
    mode: 'zip',
    folderName,
    fileCount: files.length,
    filesSummary,
  };
}
