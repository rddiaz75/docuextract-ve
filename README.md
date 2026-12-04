# DocuExtract VE

Aplicación web progresiva (**PWA Mobile-First**) para escanear, clasificar y extraer datos de documentos venezolanos (**RIF SENIAT**, **Cédula de Identidad V/E**, **Cuenta Bancaria / Contacto**, **Documento Constitutivo**) y organizar fotografías del establecimiento (**Fachada**, **Parte Interna** e **Inventario**) en una carpeta lista para descargar.

## Características principales

- **Reconocimiento automático de documentos** con **Google Gemini 2.5 Flash** (recomendado para Venezuela por soporte nativo de imágenes y PDFs y nivel gratuito en Google AI Studio), **OpenAI Vision (`gpt-4o`)** o **Modo Simulación (Mock Data VE)**.
- **División político-territorial oficial de Venezuela**: catálogo integrado con **25 entidades federales**, **335 municipios** y **1.144 parroquias** (incluyendo códigos postales IPOSTEL).
- **RIF (SENIAT)**: conserva el `Domicilio Fiscal` y desglosa `Estado`, `Municipio (Inferido)`, `Parroquia (Inferida)`, `Sector / Urbanización`, `Av. o Calle`, `Edificio o Casa`, `Piso`, `Código Postal` y `Punto de Referencia` (con enriquecimiento vía Google Maps API u OpenStreetMap Nominatim). Convierte fotos de RIF a PDF.
- **Cédula de Identidad (V/E)**: separa `Nombres` y `Apellidos` y calcula automáticamente la `Edad`.
- **Documento Constitutivo**: se adjunta al expediente sin extracción automática.
- **Asistente de 3 grupos de fotos**: `Fachada`, `Parte Interna` e `Inventario`, unificando múltiples fotos por grupo en un solo PDF.
- **Compresión condicional (> 4.5 MB)**: solo comprime documentos o PDFs que superen los `4.5 MB`.
- **Exportación organizada**: crea la carpeta `YYYY MM DD Nombre Completo` (mediante selector de carpeta destino o descarga `.zip`), incluyendo `Informacion_Expediente.txt` con la contraseña generada (`PrimerNombre123*`).

## Instalación y uso local

```bash
npm install
cp .env.example .env.local
# Opcional: agrega VITE_GEMINI_API_KEY en .env.local o desde el botón "Simulación / Gemini" en la app
npm run dev
```

## Compilación para producción

```bash
npm run build
```
