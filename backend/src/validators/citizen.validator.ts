import { AppError } from '../errors/AppError.js';

export const COMPLAINT_CATEGORIES = [
  { id: 'road_damage', label: 'Road and pothole' },
  { id: 'garbage_sanitation', label: 'Garbage and sanitation' },
  { id: 'water_leakage', label: 'Water supply and leakage' },
  { id: 'drainage_sewage', label: 'Drainage and sewage' },
  { id: 'streetlight_electricity', label: 'Streetlight and electricity' },
  { id: 'other', label: 'Other / needs manual review' },
] as const;

export type ComplaintCategoryId = (typeof COMPLAINT_CATEGORIES)[number]['id'];

export const COMPLAINT_STATUSES = [
  'submitted',
  'under_review',
  'assigned',
  'in_progress',
  'resolved',
  'rejected',
  'needs_more_info',
  'reopened',
] as const;

export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];

export const LOCATION_SOURCES = [
  'current_location',
  'search',
  'map_pin',
] as const;
export type LocationSource = (typeof LOCATION_SOURCES)[number];

const VALID_CATEGORY_SET = new Set<string>(
  COMPLAINT_CATEGORIES.map((c) => c.id),
);
const VALID_STATUS_SET = new Set<string>(COMPLAINT_STATUSES);
const VALID_SOURCE_SET = new Set<string>(LOCATION_SOURCES);

export interface CreateComplaintDto {
  title: string;
  description: string;
  category: ComplaintCategoryId;
  location: {
    latitude: number;
    longitude: number;
    formattedAddress: string | null;
    placeId: string | null;
    source: LocationSource;
    accuracyMeters: number | null;
    confirmed: true;
  };
}

export interface ListComplaintsQueryDto {
  status: ComplaintStatus | null;
  category: ComplaintCategoryId | null;
  page: number;
  limit: number;
}

export interface NearbyComplaintsQueryDto {
  latitude: number;
  longitude: number;
  radiusMeters: number;
  limit: number;
}

function cleanText(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ') : '';
}

function parseFiniteNumber(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string' && raw.trim().length > 0) {
    const parsed = Number(raw);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

/**
 * Validates and transforms a POST /api/citizen/complaints payload into a safe DTO.
 */
export function validateCreateComplaint(body: unknown): CreateComplaintDto {
  if (!body || typeof body !== 'object') {
    throw new AppError(
      400,
      'INVALID_BODY',
      'Request body must be a JSON object.',
    );
  }

  const input = body as Record<string, unknown>;
  const errors: Record<string, string> = {};

  const title = cleanText(input.title);
  if (title.length < 5 || title.length > 140) {
    errors.title = 'Title must be between 5 and 140 characters.';
  }

  const description =
    typeof input.description === 'string' ? input.description.trim() : '';
  if (description.length < 10 || description.length > 2000) {
    errors.description = 'Description must be between 10 and 2000 characters.';
  }

  const category = cleanText(input.category);
  if (!VALID_CATEGORY_SET.has(category)) {
    errors.category = 'Select a valid civic complaint category.';
  }

  const loc =
    input.location && typeof input.location === 'object'
      ? (input.location as Record<string, unknown>)
      : null;

  const latitude = loc ? parseFiniteNumber(loc.latitude) : null;
  const longitude = loc ? parseFiniteNumber(loc.longitude) : null;
  const source = loc ? cleanText(loc.source) : '';
  const confirmed = loc ? loc.confirmed === true : false;
  const accuracyRaw = loc ? loc.accuracyMeters : undefined;
  const accuracyMeters =
    accuracyRaw === null || accuracyRaw === undefined
      ? null
      : parseFiniteNumber(accuracyRaw);

  if (latitude === null || latitude < -90 || latitude > 90) {
    errors['location.latitude'] = 'Latitude must be between -90 and 90.';
  }
  if (longitude === null || longitude < -180 || longitude > 180) {
    errors['location.longitude'] = 'Longitude must be between -180 and 180.';
  }
  if (!VALID_SOURCE_SET.has(source)) {
    errors['location.source'] =
      'Location source must be current_location, search, or map_pin.';
  }
  if (!confirmed) {
    errors['location.confirmed'] =
      'Please confirm the selected issue location before submitting.';
  }
  if (
    accuracyMeters !== null &&
    (accuracyMeters < 0 || accuracyMeters > 100_000)
  ) {
    errors['location.accuracyMeters'] = 'Accuracy value is out of range.';
  }

  const formattedAddress =
    loc && typeof loc.formattedAddress === 'string'
      ? loc.formattedAddress.trim().slice(0, 400) || null
      : null;
  const placeId =
    loc && typeof loc.placeId === 'string'
      ? loc.placeId.trim().slice(0, 255) || null
      : null;

  if (Object.keys(errors).length > 0) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Please fix the highlighted complaint fields.',
      errors,
    );
  }

  return {
    title,
    description,
    category: category as ComplaintCategoryId,
    location: {
      latitude: latitude!,
      longitude: longitude!,
      formattedAddress,
      placeId,
      source: source as LocationSource,
      accuracyMeters,
      confirmed: true,
    },
  };
}

export function validateListComplaintsQuery(
  query: Record<string, unknown>,
): ListComplaintsQueryDto {
  const statusRaw = cleanText(query.status);
  const categoryRaw = cleanText(query.category);

  let status: ComplaintStatus | null = null;
  if (statusRaw && statusRaw !== 'all') {
    if (!VALID_STATUS_SET.has(statusRaw)) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Invalid complaint status filter.',
      );
    }
    status = statusRaw as ComplaintStatus;
  }

  let category: ComplaintCategoryId | null = null;
  if (categoryRaw && categoryRaw !== 'all') {
    if (!VALID_CATEGORY_SET.has(categoryRaw)) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Invalid complaint category filter.',
      );
    }
    category = categoryRaw as ComplaintCategoryId;
  }

  const pageNum = parseFiniteNumber(query.page) ?? 1;
  const limitNum = parseFiniteNumber(query.limit) ?? 10;

  return {
    status,
    category,
    page: Math.max(1, Math.min(1000, Math.floor(pageNum))),
    limit: Math.max(1, Math.min(50, Math.floor(limitNum))),
  };
}

export function validateNearbyQuery(
  query: Record<string, unknown>,
): NearbyComplaintsQueryDto {
  const latitude = parseFiniteNumber(query.lat ?? query.latitude);
  const longitude = parseFiniteNumber(query.lng ?? query.longitude);
  const radiusRaw = parseFiniteNumber(query.radius) ?? 2000;
  const limitRaw = parseFiniteNumber(query.limit) ?? 20;

  if (latitude === null || latitude < -90 || latitude > 90) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Valid latitude (-90 to 90) is required.',
    );
  }
  if (longitude === null || longitude < -180 || longitude > 180) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Valid longitude (-180 to 180) is required.',
    );
  }

  return {
    latitude,
    longitude,
    radiusMeters: Math.max(50, Math.min(25_000, Math.floor(radiusRaw))),
    limit: Math.max(1, Math.min(50, Math.floor(limitRaw))),
  };
}

export function validateSuggestCategoryBody(body: unknown): {
  title: string;
  description: string;
} {
  if (!body || typeof body !== 'object') {
    throw new AppError(400, 'INVALID_BODY', 'Request body must be an object.');
  }
  const input = body as Record<string, unknown>;
  const title = cleanText(input.title).slice(0, 200);
  const description =
    typeof input.description === 'string'
      ? input.description.trim().slice(0, 2000)
      : '';

  if (title.length + description.length < 3) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Enter at least a few words to suggest a category.',
    );
  }
  return { title, description };
}

export function validateGeocodeSearchQuery(
  query: Record<string, unknown>,
): string {
  const q = cleanText(query.q);
  if (q.length < 2 || q.length > 160) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Search query must be between 2 and 160 characters.',
    );
  }
  return q;
}

export function validateReverseGeocodeQuery(query: Record<string, unknown>): {
  latitude: number;
  longitude: number;
} {
  const latitude = parseFiniteNumber(query.lat);
  const longitude = parseFiniteNumber(query.lng);
  if (latitude === null || latitude < -90 || latitude > 90) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Valid latitude is required.');
  }
  if (longitude === null || longitude < -180 || longitude > 180) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Valid longitude is required.');
  }
  return { latitude, longitude };
}
