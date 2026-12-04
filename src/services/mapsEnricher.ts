import { ExtractedValues } from '../types';
import { getCodigoPostal, normalizeTerritoryMatch } from '../utils/venezuelaGeo';

export function buildGoogleMapsSearchUrl(query: string): string {
  const clean = query.trim();
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    clean ? `${clean}, Venezuela` : 'Venezuela'
  )}`;
}

interface GoogleAddressComponent {
  long_name: string;
  short_name: string;
  types: string[];
}

async function queryGoogleMapsGeocoding(
  addressQuery: string,
  apiKey: string
): Promise<Partial<ExtractedValues>> {
  const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
    addressQuery
  )}&components=country:VE&language=es&key=${encodeURIComponent(apiKey.trim())}`;

  const res = await fetch(url);
  if (!res.ok) return {};
  const json = await res.json();
  const first = json?.results?.[0];
  if (!first) return {};

  const components: GoogleAddressComponent[] = first.address_components || [];
  const getComp = (type: string) =>
    components.find((c) => c.types.includes(type))?.long_name || '';

  const estado = getComp('administrative_area_level_1');
  const municipio =
    getComp('administrative_area_level_2') || getComp('locality');
  const sector =
    getComp('sublocality_level_1') ||
    getComp('sublocality') ||
    getComp('neighborhood');
  const avCalle = getComp('route');
  const edificio = getComp('premise') || getComp('street_number');
  const codigoPostal = getComp('postal_code');

  let puntoReferencia = '';
  const lat = first.geometry?.location?.lat;
  const lng = first.geometry?.location?.lng;

  if (lat !== undefined && lng !== undefined) {
    try {
      const revUrl = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&result_type=point_of_interest|establishment|park|transit_station&language=es&key=${encodeURIComponent(
        apiKey.trim()
      )}`;
      const revRes = await fetch(revUrl);
      if (revRes.ok) {
        const revJson = await revRes.json();
        const poi = revJson?.results?.[0]?.formatted_address;
        if (poi) {
          puntoReferencia = `Cerca de ${poi.split(',')[0]}`;
        }
      }
    } catch {
      // Ignora si falla la búsqueda de POI
    }
  }

  return {
    estado,
    municipio,
    sector,
    av_calle: avCalle,
    edificio_casa: edificio,
    codigo_postal: codigoPostal,
    punto_referencia: puntoReferencia,
  };
}

async function queryNominatimFallback(
  addressQuery: string
): Promise<Partial<ExtractedValues>> {
  const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=ve&limit=3&q=${encodeURIComponent(
    addressQuery
  )}`;

  const res = await fetch(url, {
    headers: { 'Accept-Language': 'es' },
  });
  if (!res.ok) return {};
  const items = await res.json();
  if (!Array.isArray(items) || items.length === 0) return {};

  const first = items[0];
  const addr = first.address || {};

  const estado = addr.state || addr.region || '';
  const municipio = addr.county || addr.city || addr.town || '';
  const parroquia = addr.city_district || addr.suburb || '';
  const sector = addr.neighbourhood || addr.suburb || addr.quarter || '';
  const avCalle = addr.road || addr.pedestrian || '';
  const edificio = addr.building || addr.house_number || '';
  const codigoPostal = addr.postcode || '';

  let puntoReferencia = '';
  if (first.lat && first.lon) {
    try {
      const revUrl = `https://nominatim.openstreetmap.org/reverse?format=json&zoom=17&addressdetails=1&lat=${first.lat}&lon=${first.lon}`;
      const revRes = await fetch(revUrl, {
        headers: { 'Accept-Language': 'es' },
      });
      if (revRes.ok) {
        const revData = await revRes.json();
        const rAddr = revData?.address || {};
        const landmark =
          rAddr.amenity ||
          rAddr.shop ||
          rAddr.tourism ||
          rAddr.leisure ||
          rAddr.public_building ||
          rAddr.commercial ||
          rAddr.road;
        if (landmark) {
          puntoReferencia = `Cerca de ${landmark}`;
        }
      }
    } catch {
      // Ignora errores de reverse geocode
    }
  }

  return {
    estado,
    municipio,
    parroquia,
    sector,
    av_calle: avCalle,
    edificio_casa: edificio,
    codigo_postal: codigoPostal,
    punto_referencia: puntoReferencia,
  };
}

/**
 * Completa campos faltantes del domicilio fiscal (estado, municipio, parroquia,
 * sector, av/calle, edificio, código postal y punto de referencia) usando
 * Google Maps API (si hay API key) o OpenStreetMap + catálogo oficial IPOSTEL.
 */
export async function enrichAddressWithMaps(
  currentValues: ExtractedValues,
  googleMapsApiKey?: string
): Promise<ExtractedValues> {
  const next = { ...currentValues };
  const domicilio = next.domicilio_fiscal?.trim() || '';

  const needsLookup =
    !next.estado ||
    !next.municipio ||
    !next.parroquia ||
    !next.sector ||
    !next.av_calle ||
    !next.codigo_postal ||
    !next.punto_referencia;

  if (needsLookup && domicilio) {
    let mapData: Partial<ExtractedValues> = {};
    try {
      if (googleMapsApiKey && googleMapsApiKey.trim()) {
        mapData = await queryGoogleMapsGeocoding(domicilio, googleMapsApiKey);
      }
      if (!mapData.estado && !mapData.av_calle) {
        const fallback = await queryNominatimFallback(domicilio);
        mapData = { ...fallback, ...mapData };
      }
    } catch {
      // Si no hay red o falla el geocoder, continuamos con los datos locales
    }

    const fillIfEmpty = (key: string, val?: string) => {
      if (!next[key]?.trim() && val?.trim()) {
        next[key] = val.trim();
      }
    };

    fillIfEmpty('estado', mapData.estado);
    fillIfEmpty('municipio', mapData.municipio);
    fillIfEmpty('parroquia', mapData.parroquia);
    fillIfEmpty('sector', mapData.sector);
    fillIfEmpty('av_calle', mapData.av_calle);
    fillIfEmpty('edificio_casa', mapData.edificio_casa);
    fillIfEmpty('codigo_postal', mapData.codigo_postal);
    fillIfEmpty('punto_referencia', mapData.punto_referencia);
  }

  // Normaliza Estado / Municipio / Parroquia con el catálogo oficial del Excel
  const normalized = normalizeTerritoryMatch(
    next.estado,
    next.municipio,
    next.parroquia
  );
  if (normalized.estado) next.estado = normalized.estado;
  if (normalized.municipio) next.municipio = normalized.municipio;
  if (normalized.parroquia) next.parroquia = normalized.parroquia;

  // Respaldo de Código Postal desde el Excel oficial IPOSTEL
  if (!next.codigo_postal?.trim() && next.estado && next.municipio) {
    const cp = getCodigoPostal(
      next.estado,
      next.municipio,
      next.parroquia || ''
    );
    if (cp) next.codigo_postal = cp;
  }

  // Respaldo de Punto de Referencia si sigue vacío
  if (!next.punto_referencia?.trim() && (next.sector || next.av_calle)) {
    const parts = [next.av_calle, next.sector, next.parroquia]
      .filter(Boolean)
      .join(', ');
    if (parts) {
      next.punto_referencia = `Zona ${parts}`;
    }
  }

  return next;
}
