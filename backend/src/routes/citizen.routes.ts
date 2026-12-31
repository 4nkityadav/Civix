import { Router } from 'express';
import {
  handleCreateComplaint,
  handleGeocodeSearch,
  handleGetCategories,
  handleGetCitizenComplaintUpdates,
  handleGetCitizenOverview,
  handleListComplaints,
  handleNearbyComplaints,
  handleReverseGeocode,
  handleSuggestCategory,
} from '../controllers/citizen.controller.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import { requireAuth, requireRole } from '../middleware/requireAuth.js';

const router = Router();

const citizenWriteLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 15,
  keyPrefix: 'citizen-write',
});

const geocodeLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 45,
  keyPrefix: 'citizen-geo',
});

// Every route under /api/citizen requires an authenticated citizen session.
router.use(requireAuth, requireRole('citizen'));

router.get('/overview', asyncHandler(handleGetCitizenOverview));
router.get('/categories', asyncHandler(handleGetCategories));
router.post('/suggest-category', asyncHandler(handleSuggestCategory));
router.get(
  '/geocode/search',
  geocodeLimiter,
  asyncHandler(handleGeocodeSearch),
);
router.get(
  '/geocode/reverse',
  geocodeLimiter,
  asyncHandler(handleReverseGeocode),
);
router.get('/complaints', asyncHandler(handleListComplaints));
router.get(
  '/complaints/:id/updates',
  asyncHandler(handleGetCitizenComplaintUpdates),
);
router.post(
  '/complaints',
  citizenWriteLimiter,
  asyncHandler(handleCreateComplaint),
);
router.get('/complaints/nearby', asyncHandler(handleNearbyComplaints));

export { router as citizenRouter };
