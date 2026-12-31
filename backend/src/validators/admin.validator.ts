import { AppError } from '../errors/AppError.js';
import type { UserRole } from '../types/session.js';
import {
  AUTHORITY_DEPARTMENTS,
  findDepartmentById,
} from './authority.validator.js';
import {
  COMPLAINT_STATUSES,
  type ComplaintStatus,
} from './citizen.validator.js';

const ROLE_SET = new Set<string>(['citizen', 'staff', 'admin']);
const STATUS_SET = new Set<string>(COMPLAINT_STATUSES);
const DEPT_SET = new Set<string>(AUTHORITY_DEPARTMENTS.map((d) => d.id));

function cleanText(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ') : '';
}

function parsePositiveInt(
  raw: unknown,
  fallback: number,
  max: number,
): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.min(Math.floor(n), max);
}

export interface AdminUsersQueryDto {
  role: UserRole | null;
  search: string;
}

export interface UpdateUserRoleDto {
  role: UserRole;
  departmentId: string | null;
}

export interface AdminComplaintsQueryDto {
  departmentId: string | null;
  status: ComplaintStatus | null;
  search: string;
  page: number;
  limit: number;
}

export interface AssignByEmailDto {
  email: string;
  name: string;
  role: UserRole;
  departmentId: string | null;
}

export function validateAssignByEmailBody(body: unknown): AssignByEmailDto {
  if (!body || typeof body !== 'object') {
    throw new AppError(400, 'INVALID_BODY', 'Request body must be JSON.');
  }
  const data = body as Record<string, unknown>;
  const email = cleanText(data.email).toLowerCase();
  const name = cleanText(data.name).slice(0, 140);
  const role = cleanText(data.role).toLowerCase();
  const rawDept = cleanText(data.departmentId).toLowerCase();

  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AppError(
      400,
      'INVALID_EMAIL',
      'Enter a valid Google email address.',
    );
  }
  if (!name || name.length < 2) {
    throw new AppError(
      400,
      'INVALID_NAME',
      'Enter the person or officer name (at least 2 characters).',
    );
  }
  if (!ROLE_SET.has(role)) {
    throw new AppError(
      400,
      'INVALID_ROLE',
      'Role must be citizen, staff, or admin.',
    );
  }
  if (role === 'staff') {
    if (!rawDept || !DEPT_SET.has(rawDept) || !findDepartmentById(rawDept)) {
      throw new AppError(
        400,
        'DEPARTMENT_REQUIRED',
        'Select a valid government department for an Officer account.',
      );
    }
    return { email, name, role: 'staff', departmentId: rawDept };
  }

  return { email, name, role: role as UserRole, departmentId: null };
}

export function validateInviteEmailParam(rawEmail: unknown): string {
  const email = cleanText(rawEmail).toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AppError(400, 'INVALID_EMAIL', 'Invalid email address.');
  }
  return email;
}

export function validateAdminUsersQuery(
  query: Record<string, unknown>,
): AdminUsersQueryDto {
  const rawRole = cleanText(query.role).toLowerCase();
  const search = cleanText(query.search).slice(0, 120);

  if (rawRole && rawRole !== 'all' && !ROLE_SET.has(rawRole)) {
    throw new AppError(400, 'INVALID_ROLE', 'Invalid role filter.');
  }

  return {
    role: rawRole && rawRole !== 'all' ? (rawRole as UserRole) : null,
    search,
  };
}

export function validateUserIdParam(rawId: unknown): string {
  const id = cleanText(rawId);
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  ) {
    throw new AppError(400, 'INVALID_USER_ID', 'Invalid account ID.');
  }
  return id;
}

export function validateUpdateUserRoleBody(body: unknown): UpdateUserRoleDto {
  if (!body || typeof body !== 'object') {
    throw new AppError(400, 'INVALID_BODY', 'Request body must be JSON.');
  }
  const data = body as Record<string, unknown>;
  const role = cleanText(data.role).toLowerCase();
  const rawDept = cleanText(data.departmentId).toLowerCase();

  if (!ROLE_SET.has(role)) {
    throw new AppError(
      400,
      'INVALID_ROLE',
      'Role must be citizen, staff, or admin.',
    );
  }

  if (role === 'staff') {
    if (!rawDept || !DEPT_SET.has(rawDept) || !findDepartmentById(rawDept)) {
      throw new AppError(
        400,
        'DEPARTMENT_REQUIRED',
        'Select a valid government department for an Officer account.',
      );
    }
    return { role: 'staff', departmentId: rawDept };
  }

  return { role: role as UserRole, departmentId: null };
}

export function validateAdminComplaintsQuery(
  query: Record<string, unknown>,
): AdminComplaintsQueryDto {
  const rawDept = cleanText(query.department).toLowerCase();
  const rawStatus = cleanText(query.status).toLowerCase();
  const search = cleanText(query.search).slice(0, 120);

  if (rawDept && rawDept !== 'all' && !DEPT_SET.has(rawDept)) {
    throw new AppError(400, 'INVALID_DEPARTMENT', 'Invalid department filter.');
  }
  if (rawStatus && rawStatus !== 'all' && !STATUS_SET.has(rawStatus)) {
    throw new AppError(400, 'INVALID_STATUS', 'Invalid status filter.');
  }

  return {
    departmentId: rawDept && rawDept !== 'all' ? rawDept : null,
    status:
      rawStatus && rawStatus !== 'all' ? (rawStatus as ComplaintStatus) : null,
    search,
    page: parsePositiveInt(query.page, 1, 1000),
    limit: parsePositiveInt(query.limit, 20, 50),
  };
}
