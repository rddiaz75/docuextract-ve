import { DocumentTemplate, ExtractedValues } from '../types';

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback abajo
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function formatAllAsText(
  template: DocumentTemplate,
  values: ExtractedValues
): string {
  return template.fields
    .map((f) => `${f.label}: ${values[f.key] ?? ''}`)
    .join('\n');
}

export function formatAsJson(
  template: DocumentTemplate,
  values: ExtractedValues
): string {
  const ordered: Record<string, string> = {};
  for (const field of template.fields) {
    ordered[field.key] = values[field.key] ?? '';
  }
  return JSON.stringify(ordered, null, 2);
}

export function exportAsCsv(
  template: DocumentTemplate,
  values: ExtractedValues
): void {
  const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
  const headers = template.fields.map((f) => escapeCsv(f.label)).join(',');
  const row = template.fields
    .map((f) => escapeCsv(values[f.key] ?? ''))
    .join(',');

  // BOM UTF-8 para abrir tildes y ñ correctamente en Excel
  const csvContent = `\uFEFF${headers}\n${row}\n`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  const safeName = template.name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  link.href = url;
  link.setAttribute('download', `docuextract_${safeName}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
