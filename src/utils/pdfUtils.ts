import { jsPDF } from 'jspdf';

export const MAX_DOC_BYTES = Math.floor(4.5 * 1024 * 1024); // 4.5 MB

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error(`No se pudo leer ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error('No se pudo procesar la imagen para PDF.'));
    img.src = dataUrl;
  });
}

function renderJpeg(
  img: HTMLImageElement,
  maxDimension: number | null,
  quality: number
): { dataUrl: string; width: number; height: number } {
  let { width, height } = img;
  if (maxDimension && (width > maxDimension || height > maxDimension)) {
    const scale = Math.min(maxDimension / width, maxDimension / height);
    width = Math.round(width * scale);
    height = Math.round(height * scale);
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo inicializar el canvas.');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  return {
    dataUrl: canvas.toDataURL('image/jpeg', quality),
    width,
    height,
  };
}

/**
 * Comprime un archivo de imagen individual SOLO si pesa más de 4.5 MB.
 */
export async function compressImageFileIfOverLimit(
  file: File,
  outputFilename: string,
  maxBytes: number = MAX_DOC_BYTES
): Promise<File> {
  if (file.size <= maxBytes || !file.type.startsWith('image/')) {
    return new File([file], outputFilename, { type: file.type });
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(rawDataUrl);

  const attempts: Array<{ maxDim: number | null; quality: number }> = [
    { maxDim: 2400, quality: 0.88 },
    { maxDim: 1920, quality: 0.78 },
    { maxDim: 1500, quality: 0.65 },
    { maxDim: 1200, quality: 0.5 },
    { maxDim: 900, quality: 0.35 },
  ];

  for (const { maxDim, quality } of attempts) {
    const { dataUrl } = renderJpeg(img, maxDim, quality);
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    if (blob.size <= maxBytes) {
      const jpgName = outputFilename.replace(/\.[^.]+$/, '.jpg');
      return new File([blob], jpgName, { type: 'image/jpeg' });
    }
  }

  const { dataUrl } = renderJpeg(img, 800, 0.3);
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  const jpgName = outputFilename.replace(/\.[^.]+$/, '.jpg');
  return new File([blob], jpgName, { type: 'image/jpeg' });
}

async function buildPdfFromImages(
  loadedImages: Array<{ img: HTMLImageElement; rawDataUrl: string; mime: string }>,
  maxDimension: number | null,
  quality: number | null
): Promise<Blob> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: quality !== null,
  });

  for (let i = 0; i < loadedImages.length; i++) {
    const { img, rawDataUrl, mime } = loadedImages[i];
    let dataUrl = rawDataUrl;
    let width = img.width;
    let height = img.height;
    let format: 'JPEG' | 'PNG' = mime === 'image/png' ? 'PNG' : 'JPEG';

    if (quality !== null) {
      const rendered = renderJpeg(img, maxDimension, quality);
      dataUrl = rendered.dataUrl;
      width = rendered.width;
      height = rendered.height;
      format = 'JPEG';
    }

    const isLandscape = width > height;
    if (i > 0) {
      doc.addPage('a4', isLandscape ? 'landscape' : 'portrait');
    } else if (isLandscape) {
      doc.deletePage(1);
      doc.addPage('a4', 'landscape');
    }

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 10;
    const maxW = pageWidth - margin * 2;
    const maxH = pageHeight - margin * 2;

    const ratio = Math.min(maxW / width, maxH / height);
    const drawW = width * ratio;
    const drawH = height * ratio;
    const x = (pageWidth - drawW) / 2;
    const y = (pageHeight - drawH) / 2;

    doc.addImage(
      dataUrl,
      format,
      x,
      y,
      drawW,
      drawH,
      undefined,
      quality !== null ? 'FAST' : 'NONE'
    );
  }

  return doc.output('blob');
}

/**
 * Convierte una o varias imágenes en un único archivo PDF.
 * NO comprime si el PDF resultante pesa <= 4.5 MB; solo comprime si supera 4.5 MB.
 */
export async function imagesToSinglePdf(
  files: File[],
  outputFilename: string,
  maxBytes: number = MAX_DOC_BYTES
): Promise<File> {
  if (files.length === 0) {
    throw new Error('No hay imágenes para convertir a PDF.');
  }

  const loadedImages: Array<{
    img: HTMLImageElement;
    rawDataUrl: string;
    mime: string;
  }> = [];

  for (const file of files) {
    const rawDataUrl = await readFileAsDataUrl(file);
    const img = await loadImage(rawDataUrl);
    loadedImages.push({ img, rawDataUrl, mime: file.type });
  }

  const safeName = outputFilename.endsWith('.pdf')
    ? outputFilename
    : `${outputFilename}.pdf`;

  // 1. Intento sin compresión adicional
  const uncompressedBlob = await buildPdfFromImages(loadedImages, null, null);
  if (uncompressedBlob.size <= maxBytes) {
    return new File([uncompressedBlob], safeName, { type: 'application/pdf' });
  }

  // 2. Solo si supera 4.5 MB, comprime progresivamente
  const attempts: Array<{ maxDim: number; quality: number }> = [
    { maxDim: 2200, quality: 0.85 },
    { maxDim: 1800, quality: 0.72 },
    { maxDim: 1400, quality: 0.58 },
    { maxDim: 1100, quality: 0.45 },
    { maxDim: 900, quality: 0.32 },
  ];

  let lastBlob = uncompressedBlob;
  for (const { maxDim, quality } of attempts) {
    const blob = await buildPdfFromImages(loadedImages, maxDim, quality);
    lastBlob = blob;
    if (blob.size <= maxBytes) {
      return new File([blob], safeName, { type: 'application/pdf' });
    }
  }

  return new File([lastBlob], safeName, { type: 'application/pdf' });
}

/**
 * Convierte una foto de RIF a PDF, comprimiendo SOLO si pasa de 4.5 MB.
 */
export async function compressImageToPdfUnderLimit(
  file: File,
  outputFilename: string,
  maxBytes: number = MAX_DOC_BYTES
): Promise<File> {
  return imagesToSinglePdf([file], outputFilename, maxBytes);
}

/**
 * Genera un PDF simple a partir de una tarjeta de muestra (para pruebas en Modo Simulación).
 */
export async function mockCardToPdf(
  title: string,
  subtitle: string,
  body: string,
  outputFilename: string
): Promise<File> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });
  doc.setFontSize(14);
  doc.text(title, 15, 25);
  doc.setFontSize(12);
  doc.text(subtitle, 15, 38);
  doc.setFontSize(10);
  const lines = doc.splitTextToSize(body, 180);
  doc.text(lines, 15, 50);
  const blob = doc.output('blob');
  return new File([blob], outputFilename, { type: 'application/pdf' });
}

export function downloadFile(file: File): void {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
