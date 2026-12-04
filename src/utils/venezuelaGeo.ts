import territoriesRaw from '../data/venezuelaTerritories.json';
import { EstadoInfo, VenezuelaTerritoriesData } from '../types';

const territoriesData = territoriesRaw as VenezuelaTerritoriesData;

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\b(estado|municipio|parroquia|edo\.?|mun\.?|pq\.?)\b/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getAllEstados(): EstadoInfo[] {
  return territoriesData.estados;
}

export function getEstadoNames(): string[] {
  return territoriesData.estados.map((e) => e.estado);
}

export function getMunicipiosByEstado(estadoName: string): string[] {
  const norm = normalizeText(estadoName);
  const found = territoriesData.estados.find(
    (e) => normalizeText(e.estado) === norm
  );
  return found ? found.municipios.map((m) => m.nombre) : [];
}

export function getParroquiasByMunicipio(
  estadoName: string,
  municipioName: string
): string[] {
  const normE = normalizeText(estadoName);
  const normM = normalizeText(municipioName);
  const estado = territoriesData.estados.find(
    (e) => normalizeText(e.estado) === normE
  );
  if (!estado) return [];
  const mun = estado.municipios.find((m) => normalizeText(m.nombre) === normM);
  return mun ? mun.parroquias.map((p) => p.nombre) : [];
}

/**
 * Ajusta los nombres inferidos por la IA al catálogo oficial extraído del Excel
 * (25 entidades federales, 335 municipios, 1.144 parroquias).
 */
export function normalizeTerritoryMatch(
  rawEstado?: string,
  rawMunicipio?: string,
  rawParroquia?: string
): { estado: string; municipio: string; parroquia: string; verified: boolean } {
  const estadoNorm = normalizeText(rawEstado || '');
  const munNorm = normalizeText(rawMunicipio || '');
  const parNorm = normalizeText(rawParroquia || '');

  let matchedEstado = territoriesData.estados.find(
    (e) => normalizeText(e.estado) === estadoNorm
  );

  // Alias comunes en documentos venezolanos
  if (!matchedEstado && (estadoNorm.includes('caracas') || estadoNorm === 'dc' || estadoNorm === 'dtto capital')) {
    matchedEstado = territoriesData.estados.find((e) => e.estado === 'Distrito Capital');
  }
  if (!matchedEstado && estadoNorm.includes('vargas')) {
    matchedEstado = territoriesData.estados.find((e) => e.estado === 'La Guaira');
  }

  if (!matchedEstado) {
    return {
      estado: rawEstado || '',
      municipio: rawMunicipio || '',
      parroquia: rawParroquia || '',
      verified: false,
    };
  }

  const matchedMun = matchedEstado.municipios.find(
    (m) =>
      normalizeText(m.nombre) === munNorm ||
      (munNorm && normalizeText(m.nombre).includes(munNorm)) ||
      (munNorm && munNorm.includes(normalizeText(m.nombre)))
  );

  if (!matchedMun) {
    return {
      estado: matchedEstado.estado,
      municipio: rawMunicipio || '',
      parroquia: rawParroquia || '',
      verified: false,
    };
  }

  const matchedPar = matchedMun.parroquias.find(
    (p) =>
      normalizeText(p.nombre) === parNorm ||
      (parNorm && normalizeText(p.nombre).includes(parNorm)) ||
      (parNorm && parNorm.includes(normalizeText(p.nombre)))
  );

  return {
    estado: matchedEstado.estado,
    municipio: matchedMun.nombre,
    parroquia: matchedPar ? matchedPar.nombre : rawParroquia || '',
    verified: Boolean(matchedPar),
  };
}

export function getCodigoPostal(
  estadoName: string,
  municipioName: string,
  parroquiaName: string
): string {
  const normE = normalizeText(estadoName);
  const normM = normalizeText(municipioName);
  const normP = normalizeText(parroquiaName);
  const estado = territoriesData.estados.find(
    (e) => normalizeText(e.estado) === normE
  );
  if (!estado) return '';
  const mun = estado.municipios.find((m) => normalizeText(m.nombre) === normM);
  if (!mun) return '';
  const par = mun.parroquias.find((p) => normalizeText(p.nombre) === normP);
  return par?.codigoPostal || mun.parroquias[0]?.codigoPostal || '';
}
