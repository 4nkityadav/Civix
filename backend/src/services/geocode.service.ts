import { appCache } from '../utils/cache.js';

export interface GeocodePlace {
  displayName: string;
  latitude: number;
  longitude: number;
  placeId: string | null;
}

const SEARCH_TTL_MS = 10 * 60 * 1000; // 10 minutes
const REVERSE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const USER_AGENT = 'BETTERBLOCK/1.0 (local civic reporting portal)';

interface NominatimSearchItem {
  place_id?: number | string;
  display_name?: string;
  lat?: string;
  lon?: string;
}

interface NominatimReverseItem {
  place_id?: number | string;
  display_name?: string;
}

/**
 * Proxies address search through OpenStreetMap Nominatim with short-TTL caching
 * and graceful timeout handling so no paid key is required for local testing.
 */
export async function searchAddressPlaces(
  query: string,
): Promise<GeocodePlace[]> {
  const normalized = query.trim().toLowerCase();
  if (normalized.length < 2) return [];

  const cacheKey = `geo:search:${normalized}`;
  const cached = appCache.get<GeocodePlace[]>(cacheKey);
  if (cached) return cached;

  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.searchParams.set('q', query.trim());
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('limit', '6');
  url.searchParams.set('addressdetails', '0');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetch(url.toString(), {
      headers: {
        Accept: 'application/json',
        'User-Agent': USER_AGENT,
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      return [];
    }

    const raw = (await response.json()) as NominatimSearchItem[];
    const places: GeocodePlace[] = [];

    for (const item of raw) {
      const lat = Number(item.lat);
      const lng = Number(item.lon);
      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        !item.display_name
      ) {
        continue;
      }
      places.push({
        displayName: item.display_name,
        latitude: lat,
        longitude: lng,
        placeId: item.place_id !== undefined ? `osm:${item.place_id}` : null,
      });
    }

    appCache.set(cacheKey, places, SEARCH_TTL_MS);
    return places;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Reverse geocodes a coordinate pair to a readable address.
 * Never throws if upstream fails — returns null so the citizen keeps their
 * selected coordinates cleanly (per BETTERBLOCK spec).
 */
export async function reverseGeocodePoint(
  latitude: number,
  longitude: number,
): Promise<{ formattedAddress: string | null; placeId: string | null }> {
  const keyLat = latitude.toFixed(4);
  const keyLng = longitude.toFixed(4);
  const cacheKey = `geo:rev:${keyLat},${keyLng}`;

  const cached = appCache.get<{
    formattedAddress: string | null;
    placeId: string | null;
  }>(cacheKey);
  if (cached) return cached;

  const url = new URL('https://nominatim.openstreetmap.org/reverse');
  url.searchParams.set('lat', String(latitude));
  url.searchParams.set('lon', String(longitude));
  url.searchParams.set('format', 'jsonv2');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetch(url.toString(), {
      headers: {
        Accept: 'application/json',
        'User-Agent': USER_AGENT,
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      return { formattedAddress: null, placeId: null };
    }

    const data = (await response.json()) as NominatimReverseItem;
    const result = {
      formattedAddress:
        typeof data.display_name === 'string' && data.display_name.trim()
          ? data.display_name.trim()
          : null,
      placeId: data.place_id !== undefined ? `osm:${data.place_id}` : null,
    };

    appCache.set(cacheKey, result, REVERSE_TTL_MS);
    return result;
  } catch {
    return { formattedAddress: null, placeId: null };
  } finally {
    clearTimeout(timer);
  }
}
