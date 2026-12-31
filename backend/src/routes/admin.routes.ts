import { Router } from 'express';
import {
  handleAssignAccountByEmail,
  handleGetAdminDepartments,
  handleGetAdminOverview,
  handleListAdminComplaints,
  handleListAdminUsers,
  handleRemoveRoleInvite,
  handleUpdateAdminUserRole,
} from '../controllers/admin.controller.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import { requireAuth, requireRole } from '../middleware/requireAuth.js';

const router = Router();

const adminWriteLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 30,
  keyPrefix: 'admin-write',
});

// Every route under /api/admin requires an authenticated admin session.
router.use(requireAuth, requireRole('admin'));

router.get('/overview', asyncHandler(handleGetAdminOverview));
router.get('/users', asyncHandler(handleListAdminUsers));
router.post(
  '/users/assign',
  adminWriteLimiter,
  asyncHandler(handleAssignAccountByEmail),
);
router.patch(
  '/users/:id/role',
  adminWriteLimiter,
  asyncHandler(handleUpdateAdminUserRole),
);
router.delete(
  '/invites/:email',
  adminWriteLimiter,
  asyncHandler(handleRemoveRoleInvite),
);
router.get('/departments', asyncHandler(handleGetAdminDepartments));
router.get('/complaints', asyncHandler(handleListAdminComplaints));

export { router as adminRouter };
