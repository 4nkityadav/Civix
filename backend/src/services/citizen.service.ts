import { AppError } from '../errors/AppError.js';
import {
  checkComplaintsSchemaReady,
  findCitizenComplaintUpdates,
  findComplaintsByUserId,
  findNearbyPublicComplaints,
  getCitizenStatusCounts,
  insertComplaintWithLocation,
  type CitizenComplaintPhotoDto,
  type CitizenComplaintUpdateDto,
  type CitizenStatusCounts,
  type ComplaintSummaryDto,
  type NearbyComplaintDto,
} from '../repositories/citizen.repository.js';
import { appCache } from '../utils/cache.js';
import {
  COMPLAINT_CATEGORIES,
  type CreateComplaintDto,
  type ListComplaintsQueryDto,
  type NearbyComplaintsQueryDto,
} from '../validators/citizen.validator.js';

const SCHEMA_CACHE_KEY = 'schema:complaints_ready';
const SCHEMA_CACHE_TTL_MS = 15_000;
const COUNTS_CACHE_TTL_MS = 15_000;

async function isSchemaReady(): Promise<boolean> {
  const cached = appCache.get<boolean>(SCHEMA_CACHE_KEY);
  if (cached !== null) return cached;

  const ready = await checkComplaintsSchemaReady();
  appCache.set(SCHEMA_CACHE_KEY, ready, SCHEMA_CACHE_TTL_MS);
  return ready;
}

export function getCategories() {
  return COMPLAINT_CATEGORIES;
}

export async function getCitizenOverview(userId: string): Promise<{
  section: 'citizen';
  schemaReady: boolean;
  counts: CitizenStatusCounts | null;
}> {
  const schemaReady = await isSchemaReady();
  if (!schemaReady) {
    return {
      section: 'citizen',
      schemaReady: false,
      counts: null,
    };
  }

  const cacheKey = `citizen:counts:${userId}`;
  const cached = appCache.get<CitizenStatusCounts>(cacheKey);
  if (cached) {
    return { section: 'citizen', schemaReady: true, counts: cached };
  }

  const counts = await getCitizenStatusCounts(userId);
  appCache.set(cacheKey, counts, COUNTS_CACHE_TTL_MS);
  return { section: 'citizen', schemaReady: true, counts };
}

export async function listCitizenComplaints(
  userId: string,
  query: ListComplaintsQueryDto,
): Promise<{
  schemaReady: boolean;
  items: ComplaintSummaryDto[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}> {
  const schemaReady = await isSchemaReady();
  if (!schemaReady) {
    return {
      schemaReady: false,
      items: [],
      pagination: {
        page: query.page,
        limit: query.limit,
        total: 0,
        totalPages: 0,
      },
    };
  }

  const { items, total } = await findComplaintsByUserId(userId, query);
  return {
    schemaReady: true,
    items,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}

export async function createCitizenComplaint(
  userId: string,
  dto: CreateComplaintDto,
): Promise<ComplaintSummaryDto> {
  const schemaReady = await isSchemaReady();
  if (!schemaReady) {
    throw new AppError(
      503,
      'COMPLAINTS_SCHEMA_MISSING',
      'Complaints tables are not created in PostgreSQL yet. Add complaints and complaint_locations tables to start saving real reports.',
    );
  }

  const created = await insertComplaintWithLocation(userId, dto);
  appCache.invalidate(`citizen:counts:${userId}`);
  return created;
}

export async function searchNearbyComplaints(
  query: NearbyComplaintsQueryDto,
): Promise<{ schemaReady: boolean; items: NearbyComplaintDto[] }> {
  const schemaReady = await isSchemaReady();
  if (!schemaReady) {
    return { schemaReady: false, items: [] };
  }

  const items = await findNearbyPublicComplaints(query);
  return { schemaReady: true, items };
}

export async function getCitizenComplaintUpdates(
  userId: string,
  complaintId: string,
): Promise<{
  updates: CitizenComplaintUpdateDto[];
  photos: CitizenComplaintPhotoDto[];
}> {
  const schemaReady = await isSchemaReady();
  if (!schemaReady) {
    return { updates: [], photos: [] };
  }
  const result = await findCitizenComplaintUpdates(userId, complaintId);
  if (!result.found) {
    throw new AppError(404, 'COMPLAINT_NOT_FOUND', 'Complaint not found.');
  }
  return { updates: result.updates, photos: result.photos };
}
