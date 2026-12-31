import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/requireAuth.js';
import {
  assignAccountByEmail,
  getAdminDepartments,
  getAdminOverviewData,
  listAdminComplaints,
  listAdminUsers,
  removeRoleInvite,
  updateAdminUserRole,
} from '../services/admin.service.js';
import {
  validateAdminComplaintsQuery,
  validateAdminUsersQuery,
  validateAssignByEmailBody,
  validateInviteEmailParam,
  validateUpdateUserRoleBody,
  validateUserIdParam,
} from '../validators/admin.validator.js';

export async function handleGetAdminOverview(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const data = await getAdminOverviewData();
  res.json({
    ok: true,
    data: {
      ...data,
      message: `Welcome, ${req.user!.name}.`,
    },
  });
}

export async function handleListAdminUsers(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const query = validateAdminUsersQuery(req.query as Record<string, unknown>);
  const data = await listAdminUsers(query);
  res.json({
    ok: true,
    data,
  });
}

export async function handleUpdateAdminUserRole(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const targetUserId = validateUserIdParam(req.params.id);
  const body = validateUpdateUserRoleBody(req.body);
  const user = await updateAdminUserRole(req.user!.id, targetUserId, body);
  res.json({
    ok: true,
    data: { user },
  });
}

export async function handleGetAdminDepartments(
  _req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const data = await getAdminDepartments();
  res.json({
    ok: true,
    data,
  });
}

export async function handleListAdminComplaints(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const query = validateAdminComplaintsQuery(
    req.query as Record<string, unknown>,
  );
  const data = await listAdminComplaints(query);
  res.json({
    ok: true,
    data,
  });
}

export async function handleAssignAccountByEmail(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const dto = validateAssignByEmailBody(req.body);
  const result = await assignAccountByEmail(req.user!.id, dto);
  res.status(result.status === 'pending_invite' ? 201 : 200).json({
    ok: true,
    data: result,
  });
}

export async function handleRemoveRoleInvite(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  const email = validateInviteEmailParam(req.params.email);
  await removeRoleInvite(email);
  res.json({
    ok: true,
    data: { removed: email },
  });
}
