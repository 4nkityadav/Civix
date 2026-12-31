import { AppError } from '../errors/AppError.js';
import {
  assignAccountByEmailTx,
  checkAdminSchemaReadiness,
  claimRoleInviteForVerifiedUser,
  deleteRoleInviteByEmail,
  findAllComplaintsAdmin,
  findAllRoleInvites,
  findAllUsersWithDepartments,
  getAdminDepartmentsSummary,
  updateUserRoleAndDepartmentTx,
  type AdminComplaintRowDto,
  type AdminDepartmentSummaryDto,
  type AdminSchemaReadiness,
  type AdminUserDto,
  type RoleInviteDto,
} from '../repositories/admin.repository.js';
import { appCache } from '../utils/cache.js';
import type {
  AdminComplaintsQueryDto,
  AdminUsersQueryDto,
  AssignByEmailDto,
  UpdateUserRoleDto,
} from '../validators/admin.validator.js';
import {
  AUTHORITY_DEPARTMENTS,
  type DepartmentDefinition,
} from '../validators/authority.validator.js';
import { checkDatabaseConnection, getRoleCounts, type RoleCounts } from './db.js';

export async function getAdminOverviewData(): Promise<{
  section: 'admin';
  databaseConnected: boolean;
  userCounts: RoleCounts;
  uptimeSeconds: number;
  readiness: AdminSchemaReadiness;
  departmentCount: number;
}> {
  const [databaseConnected, userCounts, readiness] = await Promise.all([
    checkDatabaseConnection(),
    getRoleCounts(),
    checkAdminSchemaReadiness(),
  ]);

  return {
    section: 'admin',
    databaseConnected,
    userCounts,
    uptimeSeconds: Math.floor(process.uptime()),
    readiness,
    departmentCount: AUTHORITY_DEPARTMENTS.length,
  };
}

export async function listAdminUsers(query: AdminUsersQueryDto): Promise<{
  users: AdminUserDto[];
  invites: RoleInviteDto[];
  departments: DepartmentDefinition[];
  officerProfilesReady: boolean;
}> {
  const readiness = await checkAdminSchemaReadiness();
  const [users, invites] = await Promise.all([
    findAllUsersWithDepartments(query, readiness.officerProfilesReady),
    findAllRoleInvites(readiness.invitesReady),
  ]);
  return {
    users,
    invites,
    departments: AUTHORITY_DEPARTMENTS,
    officerProfilesReady: readiness.officerProfilesReady,
  };
}

export async function assignAccountByEmail(
  actorAdminId: string,
  dto: AssignByEmailDto,
) {
  const readiness = await checkAdminSchemaReadiness();
  if (dto.role === 'staff' && !readiness.officerProfilesReady) {
    throw new AppError(
      503,
      'OFFICER_TABLE_MISSING',
      'The officer_profiles table is missing in PostgreSQL.',
    );
  }
  const result = await assignAccountByEmailTx({
    email: dto.email,
    name: dto.name,
    role: dto.role,
    departmentId: dto.departmentId,
    assignedBy: actorAdminId,
    officerProfilesReady: readiness.officerProfilesReady,
    invitesReady: readiness.invitesReady,
  });

  if (
    result.status === 'updated_existing' &&
    result.user.id === actorAdminId &&
    result.user.role !== 'admin'
  ) {
    // Safeguard should normally not trigger; already updated safely by admin only.
  }

  appCache.invalidatePrefix('authority:counts:');
  appCache.invalidatePrefix('schema:');
  return result;
}

export async function removeRoleInvite(email: string): Promise<void> {
  const deleted = await deleteRoleInviteByEmail(email);
  if (!deleted) {
    throw new AppError(404, 'INVITE_NOT_FOUND', 'Pending assignment not found.');
  }
}

export async function claimPendingRoleInvite(
  userId: string,
  email: string,
) {
  return claimRoleInviteForVerifiedUser(userId, email);
}

export async function updateAdminUserRole(
  actorAdminId: string,
  targetUserId: string,
  dto: UpdateUserRoleDto,
): Promise<AdminUserDto> {
  if (actorAdminId === targetUserId && dto.role !== 'admin') {
    throw new AppError(
      400,
      'SELF_DEMOTE_BLOCKED',
      'You cannot remove Admin access from your own signed-in account.',
    );
  }

  const readiness = await checkAdminSchemaReadiness();
  if (dto.role === 'staff' && !readiness.officerProfilesReady) {
    throw new AppError(
      503,
      'OFFICER_TABLE_MISSING',
      'The officer_profiles table is missing in PostgreSQL.',
    );
  }

  const updated = await updateUserRoleAndDepartmentTx({
    targetUserId,
    role: dto.role,
    departmentId: dto.departmentId,
    officerProfilesReady: readiness.officerProfilesReady,
  });

  if (!updated) {
    throw new AppError(404, 'USER_NOT_FOUND', 'Account not found.');
  }

  appCache.invalidatePrefix('authority:counts:');
  appCache.invalidatePrefix('schema:');
  return updated;
}

export async function getAdminDepartments(): Promise<{
  schemaReady: boolean;
  officerProfilesReady: boolean;
  departments: AdminDepartmentSummaryDto[];
}> {
  const readiness = await checkAdminSchemaReadiness();
  const departments = await getAdminDepartmentsSummary(readiness);
  return {
    schemaReady: readiness.complaintsReady,
    officerProfilesReady: readiness.officerProfilesReady,
    departments,
  };
}

export async function listAdminComplaints(
  query: AdminComplaintsQueryDto,
): Promise<{
  schemaReady: boolean;
  items: AdminComplaintRowDto[];
  departments: DepartmentDefinition[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}> {
  const readiness = await checkAdminSchemaReadiness();
  if (!readiness.complaintsReady) {
    return {
      schemaReady: false,
      items: [],
      departments: AUTHORITY_DEPARTMENTS,
      pagination: {
        page: query.page,
        limit: query.limit,
        total: 0,
        totalPages: 0,
      },
    };
  }

  const { items, total } = await findAllComplaintsAdmin(query);
  return {
    schemaReady: true,
    items,
    departments: AUTHORITY_DEPARTMENTS,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}
