export interface CropInsetsPercent {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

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
    img.onerror = () => reject(new Error('No se pudo cargar la imagen.'));
    img.src = dataUrl;
  });
}

/**
 * Recorta una imagen según porcentajes de margen (0-45%) desde cada borde.
 */
export async function cropImageByPercent(
  file: File,
  insets: CropInsetsPercent
): Promise<File> {
  const dataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(dataUrl);

  const sx = Math.round((insets.left / 100) * img.width);
  const sy = Math.round((insets.top / 100) * img.height);
  const sw = Math.max(
    20,
    Math.round(img.width - ((insets.left + insets.right) / 100) * img.width)
  );
  const sh = Math.max(
    20,
    Math.round(img.height - ((insets.top + insets.bottom) / 100) * img.height)
  );

  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo inicializar el canvas de recorte.');

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

  const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
  const blob: Blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Error al recortar imagen.'))),
      mime,
      0.92
    );
  });

  return new File([blob], file.name, { type: mime });
}

/**
 * Detecta automáticamente los bordes del documento (Cédula o RIF) sobre un fondo
 * y recorta el exceso exterior si encuentra un área clara/contrastante válida.
 */
export async function autoCropDocumentImage(
  file: File
): Promise<{ file: File; wasCropped: boolean }> {
  if (!file.type.startsWith('image/')) {
    return { file, wasCropped: false };
  }

  try {
    const dataUrl = await readFileAsDataUrl(file);
    const img = await loadImage(dataUrl);

    // Muestra reducida para análisis rápido
    const sampleW = 160;
    const sampleH = Math.max(40, Math.round((img.height / img.width) * sampleW));
    const canvas = document.createElement('canvas');
    canvas.width = sampleW;
    canvas.height = sampleH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { file, wasCropped: false };

    ctx.drawImage(img, 0, 0, sampleW, sampleH);
    const { data } = ctx.getImageData(0, 0, sampleW, sampleH);

    // Calcula luminancia promedio del borde exterior (fondo)
    const lumAt = (x: number, y: number) => {
      const i = (y * sampleW + x) * 4;
      return 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    };

    let borderSum = 0;
    let borderCount = 0;
    for (let x = 0; x < sampleW; x++) {
      borderSum += lumAt(x, 0) + lumAt(x, sampleH - 1);
      borderCount += 2;
    }
    for (let y = 0; y < sampleH; y++) {
      borderSum += lumAt(0, y) + lumAt(sampleW - 1, y);
      borderCount += 2;
    }
    const bgLum = borderSum / borderCount;

    // Busca píxeles que contrastan con el fondo (documento)
    const threshold = 28;
    let minX = sampleW;
    let minY = sampleH;
    let maxX = 0;
    let maxY = 0;
    let foregroundCount = 0;

    for (let y = 0; y < sampleH; y++) {
      for (let x = 0; x < sampleW; x++) {
        if (Math.abs(lumAt(x, y) - bgLum) > threshold) {
          foregroundCount++;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    const fgRatio = foregroundCount / (sampleW * sampleH);
    const boxW = maxX - minX;
    const boxH = maxY - minY;
    const areaRatio = (boxW * boxH) / (sampleW * sampleH);

    // Solo recorta si el documento ocupa entre 20% y 90% de la foto
    if (fgRatio < 0.12 || areaRatio < 0.2 || areaRatio > 0.9) {
      return { file, wasCropped: false };
    }

    // Margen de seguridad del 2%
    const padX = Math.round(sampleW * 0.02);
    const padY = Math.round(sampleH * 0.02);
    minX = Math.max(0, minX - padX);
    minY = Math.max(0, minY - padY);
    maxX = Math.min(sampleW, maxX + padX);
    maxY = Math.min(sampleH, maxY + padY);

    const insets: CropInsetsPercent = {
      left: (minX / sampleW) * 100,
      top: (minY / sampleH) * 100,
      right: ((sampleW - maxX) / sampleW) * 100,
      bottom: ((sampleH - maxY) / sampleH) * 100,
    };

    const croppedFile = await cropImageByPercent(file, insets);
    return { file: croppedFile, wasCropped: true };
  } catch {
    return { file, wasCropped: false };
  }
}
