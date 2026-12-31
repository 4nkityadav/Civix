import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/requireAuth.js';
import { suggestComplaintCategory } from '../services/categoryClassifier.service.js';
import {
  createCitizenComplaint,
  getCategories,
  getCitizenComplaintUpdates,
  getCitizenOverview,
  listCitizenComplaints,
  searchNearbyComplaints,
} from '../services/citizen.service.js';
import {
  reverseGeocodePoint,
  searchAddressPlaces,
} from '../services/geocode.service.js';
import {
  validateCreateComplaint,
  validateGeocodeSearchQuery,
  validateListComplaintsQuery,
  validateNearbyQuery,
  validateReverseGeocodeQuery,
  validateSuggestCategoryBody,
} from '../validators/citizen.validator.js';

export async function handleGetCitizenOverview(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const data = await getCitizenOverview(req.user!.id);
  res.json({
    ok: true,
    data: {
      ...data,
      message: `Welcome, ${req.user!.name}.`,
    },
  });
}

export async function handleGetCategories(
  _req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.json({
    ok: true,
    data: {
      categories: getCategories(),
    },
  });
}

export async function handleListComplaints(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const query = validateListComplaintsQuery(
    req.query as Record<string, unknown>,
  );
  const result = await listCitizenComplaints(req.user!.id, query);
  res.json({
    ok: true,
    data: result,
  });
}

export async function handleCreateComplaint(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const dto = validateCreateComplaint(req.body);
  const complaint = await createCitizenComplaint(req.user!.id, dto);
  res.status(201).json({
    ok: true,
    data: { complaint },
  });
}

export async function handleNearbyComplaints(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const query = validateNearbyQuery(req.query as Record<string, unknown>);
  const result = await searchNearbyComplaints(query);
  res.json({
    ok: true,
    data: result,
  });
}

export async function handleSuggestCategory(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const { title, description } = validateSuggestCategoryBody(req.body);
  const suggestion = suggestComplaintCategory(title, description);
  res.json({
    ok: true,
    data: { suggestion },
  });
}

export async function handleGeocodeSearch(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const q = validateGeocodeSearchQuery(req.query as Record<string, unknown>);
  const places = await searchAddressPlaces(q);
  res.json({
    ok: true,
    data: { places },
  });
}

export async function handleReverseGeocode(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const { latitude, longitude } = validateReverseGeocodeQuery(
    req.query as Record<string, unknown>,
  );
  const result = await reverseGeocodePoint(latitude, longitude);
  res.json({
    ok: true,
    data: result,
  });
}

export async function handleGetCitizenComplaintUpdates(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const rawId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
  const data = await getCitizenComplaintUpdates(req.user!.id, rawId);
  res.json({
    ok: true,
    data,
  });
}
