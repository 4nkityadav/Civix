import { AppError } from '../errors/AppError.js';
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUSES,
  type ComplaintCategoryId,
  type ComplaintStatus,
} from './citizen.validator.js';

export const PRIORITIES = ['low', 'normal', 'high'] as const;
export type ComplaintPriority = (typeof PRIORITIES)[number];

export interface DepartmentDefinition {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  authorityGroup: string;
  description: string;
  examples: string[];
  categories: ComplaintCategoryId[];
  primaryCategory: ComplaintCategoryId;
}

/**
 * Separate government authority desks mapped to complaint categories.
 * Each unique officer account (`role = 'staff'`) operates under one assigned
 * department once linked in PostgreSQL (`officer_profiles`).
 */
export const AUTHORITY_DEPARTMENTS: DepartmentDefinition[] = [
  {
    id: 'municipal_roads',
    slug: 'municipal-roads',
    name: 'Municipal Corporation — Roads & Footpaths',
    shortName: 'Roads & Footpaths',
    authorityGroup: 'Municipal Corporation',
    description:
      'Handles damaged streets, deep potholes, cracked footpaths, and broken dividers.',
    examples: ['Potholes', 'Broken road surface', 'Damaged footpath'],
    categories: ['road_damage'],
    primaryCategory: 'road_damage',
  },
  {
    id: 'municipal_sanitation',
    slug: 'municipal-sanitation',
    name: 'Municipal Corporation — Sanitation & Waste',
    shortName: 'Sanitation & Waste',
    authorityGroup: 'Municipal Corporation',
    description:
      'Handles missed garbage pickup, overflowing dustbins, open dumping, and street cleaning.',
    examples: ['Garbage piles', 'Overflowing bins', 'Open dumping'],
    categories: ['garbage_sanitation'],
    primaryCategory: 'garbage_sanitation',
  },
  {
    id: 'electricity_dept',
    slug: 'electricity',
    name: 'Electricity Department',
    shortName: 'Electricity Dept.',
    authorityGroup: 'Power & Lighting Authority',
    description:
      'Handles transformer blasts, loose or hanging wires, power faults, and broken streetlights.',
    examples: ['Transformer blast', 'Hanging wires', 'Dark streetlights'],
    categories: ['streetlight_electricity'],
    primaryCategory: 'streetlight_electricity',
  },
  {
    id: 'water_supply',
    slug: 'water',
    name: 'Water Supply Department',
    shortName: 'Water Supply',
    authorityGroup: 'Water & Utilities Board',
    description:
      'Handles burst water pipes, continuous leakage, contaminated supply, and no-water areas.',
    examples: ['Burst pipe', 'Water leak', 'No water supply'],
    categories: ['water_leakage'],
    primaryCategory: 'water_leakage',
  },
  {
    id: 'drainage_sewage',
    slug: 'drainage',
    name: 'Drainage & Sewerage Board',
    shortName: 'Drainage & Sewage',
    authorityGroup: 'Water & Utilities Board',
    description:
      'Handles blocked drains, overflowing sewers, open manholes, and street waterlogging.',
    examples: ['Blocked drain', 'Sewer overflow', 'Waterlogging'],
    categories: ['drainage_sewage'],
    primaryCategory: 'drainage_sewage',
  },
  {
    id: 'general_civic',
    slug: 'general',
    name: 'General Civic Desk',
    shortName: 'General Desk',
    authorityGroup: 'Central Helpdesk',
    description:
      'Reviews general issues or complaints that need to be routed to the right department.',
    examples: ['Unclassified report', 'Cross-department issue'],
    categories: ['other'],
    primaryCategory: 'other',
  },
];

const DEPARTMENT_MAP = new Map<string, DepartmentDefinition>(
  AUTHORITY_DEPARTMENTS.map((d) => [d.id, d]),
);
const CATEGORY_SET = new Set<string>(COMPLAINT_CATEGORIES.map((c) => c.id));
const STATUS_SET = new Set<string>(COMPLAINT_STATUSES);
const PRIORITY_SET = new Set<string>(PRIORITIES);

export function findDepartmentById(id: string): DepartmentDefinition | null {
  return DEPARTMENT_MAP.get(id) ?? null;
}

export interface AuthorityListQueryDto {
  status: ComplaintStatus | null;
  category: ComplaintCategoryId | null;
  priority: ComplaintPriority | null;
  departmentId: string | null;
  search: string;
  fromDate: string | null;
  toDate: string | null;
  page: number;
  limit: number;
}

export interface UpdateStatusDto {
  status: ComplaintStatus;
  note: string | null;
}

export interface AssignComplaintDto {
  priority: ComplaintPriority | null;
  departmentId: string | null;
  assignedTo: string | null;
  note: string | null;
}

export interface UploadProofPhotoDto {
  fileName: string;
  dataUrl: string;
  note: string | null;
}

function cleanText(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ') : '';
}

function parsePositiveInt(
  raw: unknown,
  fallback: number,
  max: number,
): number {
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 1) return fallback;
  return Math.min(Math.floor(num), max);
}

function parseIsoDateOnly(raw: unknown): string | null {
  const val = cleanText(raw);
  if (!val) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) {
    throw new AppError(400, 'INVALID_DATE', 'Dates must use YYYY-MM-DD format.');
  }
  return val;
}

export function validateAuthorityListQuery(
  query: Record<string, unknown>,
): AuthorityListQueryDto {
  const rawStatus = cleanText(query.status).toLowerCase();
  const rawCategory = cleanText(query.category).toLowerCase();
  const rawPriority = cleanText(query.priority).toLowerCase();
  const rawDepartment = cleanText(query.department).toLowerCase();
  const search = cleanText(query.search).slice(0, 120);
  const fromDate = parseIsoDateOnly(query.fromDate);
  const toDate = parseIsoDateOnly(query.toDate);

  if (rawStatus && rawStatus !== 'all' && !STATUS_SET.has(rawStatus)) {
    throw new AppError(400, 'INVALID_STATUS', 'Unknown status filter.');
  }
  if (rawCategory && rawCategory !== 'all' && !CATEGORY_SET.has(rawCategory)) {
    throw new AppError(400, 'INVALID_CATEGORY', 'Unknown category filter.');
  }
  if (rawPriority && rawPriority !== 'all' && !PRIORITY_SET.has(rawPriority)) {
    throw new AppError(400, 'INVALID_PRIORITY', 'Unknown priority filter.');
  }
  if (
    rawDepartment &&
    rawDepartment !== 'all' &&
    !DEPARTMENT_MAP.has(rawDepartment)
  ) {
    throw new AppError(400, 'INVALID_DEPARTMENT', 'Unknown department filter.');
  }

  return {
    status:
      rawStatus && rawStatus !== 'all' ? (rawStatus as ComplaintStatus) : null,
    category:
      rawCategory && rawCategory !== 'all'
        ? (rawCategory as ComplaintCategoryId)
        : null,
    priority:
      rawPriority && rawPriority !== 'all'
        ? (rawPriority as ComplaintPriority)
        : null,
    departmentId:
      rawDepartment && rawDepartment !== 'all' ? rawDepartment : null,
    search,
    fromDate,
    toDate,
    page: parsePositiveInt(query.page, 1, 1000),
    limit: parsePositiveInt(query.limit, 20, 50),
  };
}

export function validateDepartmentQuery(
  rawDepartment: unknown,
): string | null {
  const dept = cleanText(rawDepartment).toLowerCase();
  if (!dept || dept === 'all') return null;
  if (!DEPARTMENT_MAP.has(dept)) {
    throw new AppError(400, 'INVALID_DEPARTMENT', 'Unknown department filter.');
  }
  return dept;
}

export function validateComplaintIdParam(rawId: unknown): string {
  const id = cleanText(rawId);
  if (!id || id.length > 80 || !/^[a-zA-Z0-9-]+$/.test(id)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid complaint ID.');
  }
  return id;
}

export function validateUpdateStatusBody(body: unknown): UpdateStatusDto {
  if (!body || typeof body !== 'object') {
    throw new AppError(400, 'INVALID_BODY', 'Request body must be JSON.');
  }
  const data = body as Record<string, unknown>;
  const status = cleanText(data.status).toLowerCase();
  const note = cleanText(data.note).slice(0, 1000);

  if (!STATUS_SET.has(status)) {
    throw new AppError(400, 'INVALID_STATUS', 'Please select a valid status.');
  }

  return {
    status: status as ComplaintStatus,
    note: note.length > 0 ? note : null,
  };
}

export function validateAssignComplaintBody(body: unknown): AssignComplaintDto {
  if (!body || typeof body !== 'object') {
    throw new AppError(400, 'INVALID_BODY', 'Request body must be JSON.');
  }
  const data = body as Record<string, unknown>;
  const rawPriority = cleanText(data.priority).toLowerCase();
  const rawDept = cleanText(data.departmentId).toLowerCase();
  const assignedTo = cleanText(data.assignedTo).slice(0, 120);
  const note = cleanText(data.note).slice(0, 1000);

  if (rawPriority && !PRIORITY_SET.has(rawPriority)) {
    throw new AppError(
      400,
      'INVALID_PRIORITY',
      'Please choose low, normal, or high priority.',
    );
  }
  if (rawDept && !DEPARTMENT_MAP.has(rawDept)) {
    throw new AppError(
      400,
      'INVALID_DEPARTMENT',
      'Please choose a valid government department.',
    );
  }
  if (!rawPriority && !rawDept && !assignedTo) {
    throw new AppError(
      400,
      'NOTHING_TO_UPDATE',
      'Choose a priority, department, or field team name to save.',
    );
  }

  return {
    priority: rawPriority ? (rawPriority as ComplaintPriority) : null,
    departmentId: rawDept || null,
    assignedTo: assignedTo || null,
    note: note.length > 0 ? note : null,
  };
}

export function validateUploadProofBody(body: unknown): UploadProofPhotoDto {
  if (!body || typeof body !== 'object') {
    throw new AppError(400, 'INVALID_BODY', 'Request body must be JSON.');
  }
  const data = body as Record<string, unknown>;
  const fileName = cleanText(data.fileName).slice(0, 140) || 'proof.jpg';
  const dataUrl = typeof data.dataUrl === 'string' ? data.dataUrl.trim() : '';
  const note = cleanText(data.note).slice(0, 1000);

  if (
    !/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(dataUrl)
  ) {
    throw new AppError(
      400,
      'INVALID_IMAGE',
      'Upload a valid JPG, PNG, or WebP photo.',
    );
  }
  // 5 MB binary ~= 6.7M base64 chars
  if (dataUrl.length > 7_000_000) {
    throw new AppError(
      400,
      'IMAGE_TOO_LARGE',
      'Proof photo must be 5 MB or smaller.',
    );
  }

  return {
    fileName,
    dataUrl,
    note: note.length > 0 ? note : null,
  };
}
