import { Router } from 'express';
import {
  handleCreateComplaint,
  handleGetCategories,
  handleGetCitizenOverview,
  handleListComplaints,
  handleNearbyComplaints,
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

// Every route under /api/citizen requires an authenticated citizen session.
router.use(requireAuth, requireRole('citizen'));

router.get('/overview', asyncHandler(handleGetCitizenOverview));
router.get('/categories', asyncHandler(handleGetCategories));
router.get('/complaints', asyncHandler(handleListComplaints));
router.post(
  '/complaints',
  citizenWriteLimiter,
  asyncHandler(handleCreateComplaint),
);
router.get('/complaints/nearby', asyncHandler(handleNearbyComplaints));

export { router as citizenRouter };
