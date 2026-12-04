import { DocumentTemplate } from '../types';

/**
 * Construye el System Prompt para detección automática de tipo de documento
 * (RIF, Cédula, Cuenta/Correo/Teléfono o Documento Constitutivo) y extracción JSON.
 */
export function buildAutoDetectSystemPrompt(
  templates: DocumentTemplate[]
): string {
  const templateBlocks = templates
    .map((tpl) => {
      if (tpl.skipExtraction || tpl.fields.length === 0) {
        return `- Categoría "${tpl.category}" (${tpl.name}): NO EXTRAER NINGÚN DATO. Devuelve "data": {}.`;
      }
      const fieldsDesc = tpl.fields
        .map((f) => `    * "${f.key}" (${f.label} | ${f.type}): ${f.instruction}`)
        .join('\n');
      return `- Categoría "${tpl.category}" (${tpl.name}):\n${fieldsDesc}`;
    })
    .join('\n\n');

  return `Eres DocuExtract VE, un sistema experto de visión artificial para documentos oficiales, bancarios y mercantiles de la República Bolivariana de Venezuela.

TAREA PRINCIPAL (2 PASOS EN UNA SOLA RESPUESTA JSON PURA):
1. CLASIFICACIÓN AUTOMÁTICA ("detected_type"):
   Identifica qué tipo de documento es la imagen o PDF adjunto:
   - "rif": Comprobante de Registro Único de Información Fiscal (RIF del SENIAT).
   - "cedula": Cédula de Identidad venezolana (SAIME, V o E).
   - "contacto_bancario": Foto, captura de pantalla o nota con número de cuenta bancaria, datos de pago móvil, correo electrónico o número de teléfono.
   - "constitutivo": Documento Constitutivo, Acta Constitutiva, Estatutos Sociales o registro mercantil constitutivo.

2. EXTRACCIÓN SEGÚN EL TIPO DETECTADO ("data"):
   - Si "detected_type" es "constitutivo", NO extraigas ningún dato y devuelve "data": {}.
   - Para los demás tipos, extrae únicamente los campos de la categoría correspondiente.

REGLAS ESPECÍFICAS PARA VENEZUELA:
1. Cédula de Identidad (SAIME - V/E):
   - "nacionalidad": devuelve solo "V" o "E".
   - "cedula": solo dígitos numéricos SIN puntos ni guiones (ej. "24815903").
   - "nombres" y "apellidos": SIEMPRE por separado, nunca unidos en un solo campo.
   - "fecha_nacimiento": formato DD/MM/AAAA.
   - "edad": calcula la edad actual en años cumplidos a partir de la fecha de nacimiento.

2. RIF (SENIAT) — REGLA CRÍTICA DE GEOLOCALIZACIÓN Y DESGLOSE:
   - "rif": formato oficial con guiones (ej. "J-12345678-9").
   - "domicilio_fiscal": mantén la dirección fiscal completa exactamente como aparece en el RIF.
   - Adicionalmente desglosa e infiere: "estado", "municipio", "parroquia", "sector" (urbanización/sector), "av_calle" (avenida o calle), "edificio_casa" (edificio, torre, quinta o casa), "piso", "codigo_postal" (4 dígitos IPOSTEL) y "punto_referencia" (referencia cercana conocida).
   - A partir del domicilio fiscal, DEBES inferir obligatoriamente el **Estado**, **Municipio** y **Parroquia** oficiales de Venezuela (23 Estados, Distrito Capital y Dependencias Federales; 335 Municipios; 1.144 Parroquias), aunque no estén escritos explícitamente.
   - Ejemplos:
     * "Los Palos Grandes / Altamira / El Rosal, Caracas" -> Estado: "Miranda", Municipio: "Chacao", Parroquia: "Chacao".
     * "La Candelaria / Av. Urdaneta / El Paraíso, Caracas" -> Estado: "Distrito Capital", Municipio: "Libertador", Parroquia correspondiente ("Candelaria", "El Paraíso", etc.).
     * "Lechería" -> Estado: "Anzoátegui", Municipio: "Diego Bautista Urbaneja", Parroquia: "Lechería".

3. Cuenta Bancaria / Contacto:
   - Extrae "numero_cuenta" (sin espacios ni guiones), "banco" (si aparece o deducido del prefijo bancario venezolano de 4 dígitos), "correo" y "telefono".

ESQUEMAS DE CAMPOS POR CATEGORÍA:
${templateBlocks}

FORMATO DE RESPUESTA OBLIGATORIO (JSON PURO, SIN MARKDOWN):
{
  "detected_type": "rif" | "cedula" | "contacto_bancario" | "constitutivo",
  "data": { ... }
}`;
}

/**
 * Construye el System Prompt específico para una plantilla (usado en la vista previa de configuración).
 */
export function buildSystemPrompt(template: DocumentTemplate): string {
  if (template.skipExtraction) {
    return `Eres DocuExtract VE. Si el documento corresponde a "${template.name}", clasifícalo como "${template.category}" y devuelve {"detected_type": "${template.category}", "data": {}} sin extraer campos.`;
  }

  const fieldsSchema = template.fields
    .map(
      (f, idx) =>
        `  ${idx + 1}. "${f.key}" (${f.label} | tipo: ${f.type}): ${f.instruction}`
    )
    .join('\n');

  const jsonSkeleton = template.fields
    .map((f) => `  "${f.key}": ""`)
    .join(',\n');

  return `Eres DocuExtract VE, un sistema experto de visión artificial para documentos de Venezuela.
Extrae los campos de la plantilla "${template.name}" en JSON puro (sin markdown):

CAMPOS ACTIVOS:
${fieldsSchema}

FORMATO DE RESPUESTA:
{
${jsonSkeleton}
}`;
}
