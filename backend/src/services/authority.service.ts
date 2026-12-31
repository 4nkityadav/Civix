import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AppError } from '../errors/AppError.js';
import {
  checkAuthoritySchemaStatus,
  findAuthorityComplaintById,
  findAuthorityComplaints,
  findAuthorityMapPins,
  findOfficerDepartmentId,
  findPossibleDuplicateCandidates,
  getAuthorityInsightsData,
  getAuthorityStatusCounts,
  insertProofPhotoTx,
  updateComplaintAssignmentTx,
  updateComplaintStatusTx,
  type AuthorityComplaintUpdateDto,
  type AuthorityInsightsDto,
  type AuthorityMapPinDto,
  type AuthorityPhotoDto,
  type AuthorityQueueItemDto,
  type AuthoritySchemaStatus,
  type AuthorityStatusCounts,
} from '../repositories/authority.repository.js';
import { appCache } from '../utils/cache.js';
import {
  AUTHORITY_DEPARTMENTS,
  findDepartmentById,
  type AssignComplaintDto,
  type AuthorityListQueryDto,
  type DepartmentDefinition,
  type UpdateStatusDto,
  type UploadProofPhotoDto,
} from '../validators/authority.validator.js';
import type { ComplaintCategoryId } from '../validators/citizen.validator.js';
import {
  buildCaseAdvice,
  rankDuplicateHints,
  type CaseAdvice,
  type DuplicateHint,
} from './caseIntelligence.service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROOF_UPLOAD_DIR = path.resolve(__dirname, '../../uploads/proofs');

const SCHEMA_CACHE_KEY = 'schema:authority_status';
const SCHEMA_TTL_MS = 15_000;
const OVERVIEW_TTL_MS = 15_000;

async function getSchemaStatus(): Promise<AuthoritySchemaStatus> {
  const cached = appCache.get<AuthoritySchemaStatus>(SCHEMA_CACHE_KEY);
  if (cached) return cached;

  const status = await checkAuthoritySchemaStatus();
  appCache.set(SCHEMA_CACHE_KEY, status, SCHEMA_TTL_MS);
  return status;
}

function resolveScopeCategories(
  assignedDept: DepartmentDefinition | null,
  requestedDepartmentId: string | null,
): ComplaintCategoryId[] | null {
  // Once an officer account is bound to a specific department in DB,
  // enforce that scope unless another desk is not applicable.
  if (assignedDept) return assignedDept.categories;
  if (requestedDepartmentId) {
    const dept = findDepartmentById(requestedDepartmentId);
    if (dept) return dept.categories;
  }
  return null;
}

export function getDepartments(): DepartmentDefinition[] {
  return AUTHORITY_DEPARTMENTS;
}

/**
 * Looks up the assigned government department for an authenticated officer.
 * Used during login redirect and /api/auth/me so each officer lands directly
 * inside their own department section URL.
 */
export async function getAssignedDepartmentForOfficer(
  userId: string,
): Promise<DepartmentDefinition | null> {
  const schema = await getSchemaStatus();
  const boundDeptId = await findOfficerDepartmentId(
    userId,
    schema.officerProfilesReady,
  );
  return boundDeptId ? findDepartmentById(boundDeptId) : null;
}

function assertOfficerDepartmentAccess(
  assignedDept: DepartmentDefinition | null,
  requestedDepartmentId: string | null,
): void {
  if (
    assignedDept &&
    requestedDepartmentId &&
    requestedDepartmentId !== assignedDept.id
  ) {
    throw new AppError(
      403,
      'DEPARTMENT_FORBIDDEN',
      `You can only access records for ${assignedDept.name}.`,
    );
  }
}

export async function getAuthorityOverview(
  userId: string,
  requestedDepartmentId: string | null,
): Promise<{
  section: 'authority';
  schemaReady: boolean;
  complaintsModuleReady: boolean;
  assignedDepartment: DepartmentDefinition | null;
  activeDepartment: DepartmentDefinition | null;
  departments: DepartmentDefinition[];
  counts: AuthorityStatusCounts | null;
}> {
  const schema = await getSchemaStatus();
  const boundDeptId = await findOfficerDepartmentId(
    userId,
    schema.officerProfilesReady,
  );
  const assignedDepartment = boundDeptId
    ? findDepartmentById(boundDeptId)
    : null;
  assertOfficerDepartmentAccess(assignedDepartment, requestedDepartmentId);
  const activeDepartment =
    assignedDepartment ??
    (requestedDepartmentId ? findDepartmentById(requestedDepartmentId) : null);

  if (!schema.complaintsReady) {
    return {
      section: 'authority',
      schemaReady: false,
      complaintsModuleReady: false,
      assignedDepartment,
      activeDepartment,
      departments: AUTHORITY_DEPARTMENTS,
      counts: null,
    };
  }

  const scopeKey = activeDepartment?.id ?? 'all';
  const cacheKey = `authority:counts:${scopeKey}`;
  const cached = appCache.get<AuthorityStatusCounts>(cacheKey);
  if (cached) {
    return {
      section: 'authority',
      schemaReady: true,
      complaintsModuleReady: true,
      assignedDepartment,
      activeDepartment,
      departments: AUTHORITY_DEPARTMENTS,
      counts: cached,
    };
  }

  const categories = resolveScopeCategories(
    assignedDepartment,
    requestedDepartmentId,
  );
  const counts = await getAuthorityStatusCounts(categories);
  appCache.set(cacheKey, counts, OVERVIEW_TTL_MS);

  return {
    section: 'authority',
    schemaReady: true,
    complaintsModuleReady: true,
    assignedDepartment,
    activeDepartment,
    departments: AUTHORITY_DEPARTMENTS,
    counts,
  };
}

export async function listAuthorityComplaints(
  userId: string,
  query: AuthorityListQueryDto,
): Promise<{
  schemaReady: boolean;
  assignedDepartment: DepartmentDefinition | null;
  items: AuthorityQueueItemDto[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}> {
  const schema = await getSchemaStatus();
  const boundDeptId = await findOfficerDepartmentId(
    userId,
    schema.officerProfilesReady,
  );
  const assignedDepartment = boundDeptId
    ? findDepartmentById(boundDeptId)
    : null;
  assertOfficerDepartmentAccess(assignedDepartment, query.departmentId);

  if (!schema.complaintsReady) {
    return {
      schemaReady: false,
      assignedDepartment,
      items: [],
      pagination: {
        page: query.page,
        limit: query.limit,
        total: 0,
        totalPages: 0,
      },
    };
  }

  const categories = resolveScopeCategories(
    assignedDepartment,
    query.departmentId,
  );
  const { items, total } = await findAuthorityComplaints(query, categories);

  return {
    schemaReady: true,
    assignedDepartment,
    items,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}

export async function getAuthorityMapPins(
  userId: string,
  requestedDepartmentId: string | null,
): Promise<{
  schemaReady: boolean;
  assignedDepartment: DepartmentDefinition | null;
  pins: AuthorityMapPinDto[];
}> {
  const schema = await getSchemaStatus();
  const boundDeptId = await findOfficerDepartmentId(
    userId,
    schema.officerProfilesReady,
  );
  const assignedDepartment = boundDeptId
    ? findDepartmentById(boundDeptId)
    : null;
  assertOfficerDepartmentAccess(assignedDepartment, requestedDepartmentId);

  if (!schema.complaintsReady) {
    return { schemaReady: false, assignedDepartment, pins: [] };
  }

  const categories = resolveScopeCategories(
    assignedDepartment,
    requestedDepartmentId,
  );
  const pins = await findAuthorityMapPins(categories);
  return { schemaReady: true, assignedDepartment, pins };
}

export async function getAuthorityComplaintDetail(
  userId: string,
  id: string,
): Promise<{
  complaint: AuthorityQueueItemDto;
  updates: AuthorityComplaintUpdateDto[];
  photos: AuthorityPhotoDto[];
  advice: CaseAdvice;
  duplicates: DuplicateHint[];
}> {
  const schema = await getSchemaStatus();
  if (!schema.complaintsReady) {
    throw new AppError(
      503,
      'COMPLAINTS_SCHEMA_MISSING',
      'Complaint records are not connected yet.',
    );
  }

  const result = await findAuthorityComplaintById(
    id,
    schema.updatesReady,
    schema.photosReady,
  );
  if (!result) {
    throw new AppError(404, 'COMPLAINT_NOT_FOUND', 'Complaint not found.');
  }

  const boundDeptId = await findOfficerDepartmentId(
    userId,
    schema.officerProfilesReady,
  );
  if (boundDeptId) {
    const dept = findDepartmentById(boundDeptId);
    if (dept && !dept.categories.includes(result.complaint.category)) {
      throw new AppError(
        403,
        'DEPARTMENT_FORBIDDEN',
        'This complaint belongs to a different department.',
      );
    }
  }

  const advice = buildCaseAdvice({
    title: result.complaint.title,
    description: result.complaint.description,
    formattedAddress: result.complaint.formattedAddress,
    latitude: result.complaint.latitude,
    longitude: result.complaint.longitude,
    status: result.complaint.status,
    createdAt: result.complaint.createdAt,
  });

  let duplicates: DuplicateHint[] = [];
  if (
    result.complaint.latitude !== null &&
    result.complaint.longitude !== null
  ) {
    const candidates = await findPossibleDuplicateCandidates({
      excludeId: result.complaint.id,
      latitude: result.complaint.latitude,
      longitude: result.complaint.longitude,
      radiusMeters: 250,
    });
    duplicates = rankDuplicateHints(
      {
        title: result.complaint.title,
        description: result.complaint.description,
        category: result.complaint.category,
      },
      candidates,
    );
  }

  return {
    complaint: result.complaint,
    updates: result.updates,
    photos: result.photos,
    advice,
    duplicates,
  };
}

export async function changeComplaintStatus(
  userId: string,
  id: string,
  dto: UpdateStatusDto,
): Promise<AuthorityQueueItemDto> {
  const schema = await getSchemaStatus();
  if (!schema.complaintsReady) {
    throw new AppError(
      503,
      'COMPLAINTS_SCHEMA_MISSING',
      'Complaint records are not connected yet.',
    );
  }

  await getAuthorityComplaintDetail(userId, id);

  const updated = await updateComplaintStatusTx({
    id,
    officerId: userId,
    status: dto.status,
    note: dto.note,
    updatesReady: schema.updatesReady,
  });

  if (!updated) {
    throw new AppError(404, 'COMPLAINT_NOT_FOUND', 'Complaint not found.');
  }

  appCache.invalidatePrefix('authority:counts:');
  appCache.invalidatePrefix('citizen:counts:');
  return updated;
}

export async function assignOrTransferComplaint(
  userId: string,
  id: string,
  dto: AssignComplaintDto,
): Promise<AuthorityQueueItemDto> {
  const schema = await getSchemaStatus();
  if (!schema.complaintsReady) {
    throw new AppError(
      503,
      'COMPLAINTS_SCHEMA_MISSING',
      'Complaint records are not connected yet.',
    );
  }

  await getAuthorityComplaintDetail(userId, id);

  const targetDept = dto.departmentId
    ? findDepartmentById(dto.departmentId)
    : null;
  const noteParts: string[] = [];
  if (dto.note) noteParts.push(dto.note);
  if (dto.assignedTo) noteParts.push(`Assigned to: ${dto.assignedTo}.`);
  if (dto.priority) noteParts.push(`Priority set to ${dto.priority}.`);
  if (targetDept) noteParts.push(`Department: ${targetDept.name}.`);
  const note = noteParts.length > 0 ? noteParts.join(' ') : null;

  const updated = await updateComplaintAssignmentTx({
    id,
    officerId: userId,
    priority: dto.priority,
    category: targetDept ? targetDept.primaryCategory : null,
    note,
    updatesReady: schema.updatesReady,
  });

  if (!updated) {
    throw new AppError(404, 'COMPLAINT_NOT_FOUND', 'Complaint not found.');
  }

  appCache.invalidatePrefix('authority:counts:');
  appCache.invalidatePrefix('citizen:counts:');
  return updated;
}

export async function getAuthorityInsights(
  userId: string,
  requestedDepartmentId: string | null,
): Promise<{
  schemaReady: boolean;
  assignedDepartment: DepartmentDefinition | null;
  insights: AuthorityInsightsDto | null;
}> {
  const schema = await getSchemaStatus();
  const boundDeptId = await findOfficerDepartmentId(
    userId,
    schema.officerProfilesReady,
  );
  const assignedDepartment = boundDeptId
    ? findDepartmentById(boundDeptId)
    : null;
  assertOfficerDepartmentAccess(assignedDepartment, requestedDepartmentId);

  if (!schema.complaintsReady) {
    return { schemaReady: false, assignedDepartment, insights: null };
  }

  const categories = resolveScopeCategories(
    assignedDepartment,
    requestedDepartmentId,
  );
  const insights = await getAuthorityInsightsData(categories);
  return { schemaReady: true, assignedDepartment, insights };
}

export async function uploadResolutionProofPhoto(
  userId: string,
  id: string,
  dto: UploadProofPhotoDto,
): Promise<AuthorityPhotoDto> {
  const schema = await getSchemaStatus();
  if (!schema.complaintsReady) {
    throw new AppError(
      503,
      'COMPLAINTS_SCHEMA_MISSING',
      'Complaint records are not connected yet.',
    );
  }
  if (!schema.photosReady) {
    throw new AppError(
      503,
      'PHOTOS_SCHEMA_MISSING',
      'Photo storage table (complaint_photos) is not created yet.',
    );
  }

  await getAuthorityComplaintDetail(userId, id);

  const match = dto.dataUrl.match(
    /^data:image\/(jpeg|jpg|png|webp);base64,(.+)$/,
  );
  if (!match) {
    throw new AppError(400, 'INVALID_IMAGE', 'Unsupported image format.');
  }
  const ext = match[1] === 'jpeg' ? 'jpg' : match[1]!;
  const buffer = Buffer.from(match[2]!, 'base64');
  if (buffer.length > 5 * 1024 * 1024) {
    throw new AppError(
      400,
      'IMAGE_TOO_LARGE',
      'Proof photo must be 5 MB or smaller.',
    );
  }

  await fs.mkdir(PROOF_UPLOAD_DIR, { recursive: true });
  const safeName = `${Date.now()}-${crypto.randomUUID()}.${ext}`;
  const fullPath = path.join(PROOF_UPLOAD_DIR, safeName);
  await fs.writeFile(fullPath, buffer);

  return insertProofPhotoTx({
    complaintId: id,
    officerId: userId,
    imageUrl: `/api/uploads/proofs/${safeName}`,
    note: dto.note,
    photosReady: schema.photosReady,
    updatesReady: schema.updatesReady,
  });
}
