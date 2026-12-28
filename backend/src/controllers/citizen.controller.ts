import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/requireAuth.js';
import {
  createCitizenComplaint,
  getCategories,
  getCitizenOverview,
  listCitizenComplaints,
  searchNearbyComplaints,
} from '../services/citizen.service.js';
import {
  validateCreateComplaint,
  validateListComplaintsQuery,
  validateNearbyQuery,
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
