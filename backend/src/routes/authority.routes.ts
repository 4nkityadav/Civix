import { Router } from 'express';
import {
  handleAssignComplaint,
  handleGetAuthorityComplaintDetail,
  handleGetAuthorityMapPins,
  handleGetAuthorityOverview,
  handleGetDepartments,
  handleListAuthorityComplaints,
  handleUpdateComplaintStatus,
} from '../controllers/authority.controller.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import { requireAuth, requireRole } from '../middleware/requireAuth.js';

const router = Router();

const authorityWriteLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 40,
  keyPrefix: 'authority-write',
});

// Every route under /api/authority requires an authenticated staff/officer session.
router.use(requireAuth, requireRole('staff'));

router.get('/departments', asyncHandler(handleGetDepartments));
router.get('/overview', asyncHandler(handleGetAuthorityOverview));
router.get('/complaints', asyncHandler(handleListAuthorityComplaints));
router.get('/complaints/map', asyncHandler(handleGetAuthorityMapPins));
router.get('/complaints/:id', asyncHandler(handleGetAuthorityComplaintDetail));
router.patch(
  '/complaints/:id/status',
  authorityWriteLimiter,
  asyncHandler(handleUpdateComplaintStatus),
);
router.patch(
  '/complaints/:id/assign',
  authorityWriteLimiter,
  asyncHandler(handleAssignComplaint),
);

export { router as authorityRouter };
