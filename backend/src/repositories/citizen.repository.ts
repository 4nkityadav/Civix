import { pool } from '../services/db.js';
import type {
  ComplaintCategoryId,
  ComplaintStatus,
  CreateComplaintDto,
  ListComplaintsQueryDto,
  NearbyComplaintsQueryDto,
} from '../validators/citizen.validator.js';

export interface ComplaintSummaryDto {
  id: string;
  title: string;
  description: string;
  category: ComplaintCategoryId;
  status: ComplaintStatus;
  priority: string | null;
  latitude: number | null;
  longitude: number | null;
  formattedAddress: string | null;
  locationSource: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NearbyComplaintDto {
  id: string;
  title: string;
  category: ComplaintCategoryId;
  status: ComplaintStatus;
  latitude: number;
  longitude: number;
  formattedAddress: string | null;
  distanceMeters: number;
  createdAt: string;
}

export interface CitizenStatusCounts {
  total: number;
  submitted: number;
  under_review: number;
  assigned: number;
  in_progress: number;
  resolved: number;
}

interface ComplaintJoinRow {
  id: string;
  title: string;
  description: string;
  category: ComplaintCategoryId;
  status: ComplaintStatus;
  priority: string | null;
  latitude: number | null;
  longitude: number | null;
  formatted_address: string | null;
  location_source: string | null;
  created_at: Date;
  updated_at: Date;
}

interface NearbyRow {
  id: string;
  title: string;
  category: ComplaintCategoryId;
  status: ComplaintStatus;
  latitude: number;
  longitude: number;
  formatted_address: string | null;
  distance_meters: number;
  created_at: Date;
}

function mapComplaint(row: ComplaintJoinRow): ComplaintSummaryDto {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    status: row.status,
    priority: row.priority,
    latitude: row.latitude,
    longitude: row.longitude,
    formattedAddress: row.formatted_address,
    locationSource: row.location_source,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

/**
 * Pure repository layer: only talks to PostgreSQL.
 * Checks table existence read-only (never creates or alters tables unasked).
 */
export async function checkComplaintsSchemaReady(): Promise<boolean> {
  if (!pool) return false;
  const result = await pool.query<{
    complaints_tbl: string | null;
    locations_tbl: string | null;
  }>(`
    SELECT
      to_regclass('public.complaints')::text AS complaints_tbl,
      to_regclass('public.complaint_locations')::text AS locations_tbl;
  `);
  const row = result.rows[0];
  return Boolean(row?.complaints_tbl && row?.locations_tbl);
}

export async function getCitizenStatusCounts(
  userId: string,
): Promise<CitizenStatusCounts> {
  if (!pool) {
    throw new Error('Database pool is not initialized.');
  }

  const result = await pool.query<{ status: string; count: number }>(
    `
      SELECT status, COUNT(*)::int AS count
      FROM complaints
      WHERE user_id = $1
      GROUP BY status;
    `,
    [userId],
  );

  const counts: CitizenStatusCounts = {
    total: 0,
    submitted: 0,
    under_review: 0,
    assigned: 0,
    in_progress: 0,
    resolved: 0,
  };

  for (const row of result.rows) {
    counts.total += row.count;
    if (row.status in counts) {
      counts[row.status as keyof CitizenStatusCounts] = row.count;
    }
  }
  return counts;
}

export async function findComplaintsByUserId(
  userId: string,
  query: ListComplaintsQueryDto,
): Promise<{ items: ComplaintSummaryDto[]; total: number }> {
  if (!pool) {
    throw new Error('Database pool is not initialized.');
  }

  const conditions: string[] = ['c.user_id = $1'];
  const params: unknown[] = [userId];

  if (query.status) {
    params.push(query.status);
    conditions.push(`c.status = $${params.length}`);
  }
  if (query.category) {
    params.push(query.category);
    conditions.push(`c.category = $${params.length}`);
  }

  const whereClause = conditions.join(' AND ');
  const offset = (query.page - 1) * query.limit;

  const countResult = await pool.query<{ count: number }>(
    `SELECT COUNT(*)::int AS count FROM complaints c WHERE ${whereClause};`,
    params,
  );
  const total = countResult.rows[0]?.count ?? 0;

  const listParams = [...params, query.limit, offset];
  const rowsResult = await pool.query<ComplaintJoinRow>(
    `
      SELECT
        c.id,
        c.title,
        c.description,
        c.category,
        c.status,
        c.priority,
        l.latitude,
        l.longitude,
        l.formatted_address,
        l.location_source,
        c.created_at,
        c.updated_at
      FROM complaints c
      LEFT JOIN complaint_locations l ON l.complaint_id = c.id
      WHERE ${whereClause}
      ORDER BY c.created_at DESC
      LIMIT $${listParams.length - 1}
      OFFSET $${listParams.length};
    `,
    listParams,
  );

  return {
    items: rowsResult.rows.map(mapComplaint),
    total,
  };
}

/**
 * Atomic transaction inserting into `complaints` + `complaint_locations`.
 */
export async function insertComplaintWithLocation(
  userId: string,
  dto: CreateComplaintDto,
): Promise<ComplaintSummaryDto> {
  if (!pool) {
    throw new Error('Database pool is not initialized.');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const complaintRes = await client.query<{
      id: string;
      title: string;
      description: string;
      category: ComplaintCategoryId;
      status: ComplaintStatus;
      priority: string | null;
      created_at: Date;
      updated_at: Date;
    }>(
      `
        INSERT INTO complaints (user_id, title, description, category, status, created_at, updated_at)
        VALUES ($1, $2, $3, $4, 'submitted', NOW(), NOW())
        RETURNING id, title, description, category, status, priority, created_at, updated_at;
      `,
      [userId, dto.title, dto.description, dto.category],
    );

    const complaint = complaintRes.rows[0]!;

    const locRes = await client.query<{
      latitude: number;
      longitude: number;
      formatted_address: string | null;
      location_source: string;
    }>(
      `
        INSERT INTO complaint_locations (
          complaint_id,
          latitude,
          longitude,
          formatted_address,
          place_id,
          location_source,
          accuracy_meters,
          location_confirmed
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING latitude, longitude, formatted_address, location_source;
      `,
      [
        complaint.id,
        dto.location.latitude,
        dto.location.longitude,
        dto.location.formattedAddress,
        dto.location.placeId,
        dto.location.source,
        dto.location.accuracyMeters,
        dto.location.confirmed,
      ],
    );

    await client.query('COMMIT');

    const loc = locRes.rows[0]!;
    return {
      id: complaint.id,
      title: complaint.title,
      description: complaint.description,
      category: complaint.category,
      status: complaint.status,
      priority: complaint.priority,
      latitude: loc.latitude,
      longitude: loc.longitude,
      formattedAddress: loc.formatted_address,
      locationSource: loc.location_source,
      createdAt: complaint.created_at.toISOString(),
      updatedAt: complaint.updated_at.toISOString(),
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Public nearby search using Haversine formula in SQL so it works cleanly
 * even before PostGIS is enabled. Exposes NO reporter email or private info.
 */
export async function findNearbyPublicComplaints(
  query: NearbyComplaintsQueryDto,
): Promise<NearbyComplaintDto[]> {
  if (!pool) {
    throw new Error('Database pool is not initialized.');
  }

  const result = await pool.query<NearbyRow>(
    `
      SELECT *
      FROM (
        SELECT
          c.id,
          c.title,
          c.category,
          c.status,
          l.latitude,
          l.longitude,
          l.formatted_address,
          c.created_at,
          (
            6371000 * ACOS(
              LEAST(1.0, GREATEST(-1.0,
                COS(RADIANS($1)) * COS(RADIANS(l.latitude)) *
                COS(RADIANS(l.longitude) - RADIANS($2)) +
                SIN(RADIANS($1)) * SIN(RADIANS(l.latitude))
              ))
            )
          )::double precision AS distance_meters
        FROM complaints c
        INNER JOIN complaint_locations l ON l.complaint_id = c.id
      ) AS nearby
      WHERE nearby.distance_meters <= $3
      ORDER BY nearby.distance_meters ASC
      LIMIT $4;
    `,
    [query.latitude, query.longitude, query.radiusMeters, query.limit],
  );

  return result.rows.map((row) => ({
    id: row.id,
    title: row.title,
    category: row.category,
    status: row.status,
    latitude: row.latitude,
    longitude: row.longitude,
    formattedAddress: row.formatted_address,
    distanceMeters: Math.round(row.distance_meters),
    createdAt: row.created_at.toISOString(),
  }));
}

export interface CitizenComplaintUpdateDto {
  id: string;
  status: string;
  note: string | null;
  updatedByName: string | null;
  createdAt: string;
}

export interface CitizenComplaintPhotoDto {
  id: string;
  imageUrl: string;
  kind: 'citizen' | 'resolution_proof';
  uploadedAt: string;
}

/**
 * Loads officer status updates and proof photos for a single complaint owned
 * by the authenticated citizen. Uses read-only table checks.
 */
export async function findCitizenComplaintUpdates(
  userId: string,
  complaintId: string,
): Promise<{
  found: boolean;
  updates: CitizenComplaintUpdateDto[];
  photos: CitizenComplaintPhotoDto[];
}> {
  if (!pool) {
    return { found: false, updates: [], photos: [] };
  }

  const ownerCheck = await pool.query<{ id: string }>(
    'SELECT id FROM complaints WHERE id = $1 AND user_id = $2 LIMIT 1;',
    [complaintId, userId],
  );
  if (ownerCheck.rows.length === 0) {
    return { found: false, updates: [], photos: [] };
  }

  const tblCheck = await pool.query<{
    updates_tbl: string | null;
    photos_tbl: string | null;
  }>(`
    SELECT
      to_regclass('public.complaint_updates')::text AS updates_tbl,
      to_regclass('public.complaint_photos')::text AS photos_tbl;
  `);
  const tbl = tblCheck.rows[0];

  let updates: CitizenComplaintUpdateDto[] = [];
  if (tbl?.updates_tbl) {
    const res = await pool.query<{
      id: string;
      status: string;
      note: string | null;
      name: string | null;
      created_at: Date;
    }>(
      `
        SELECT u.id, u.status, u.note, usr.name, u.created_at
        FROM complaint_updates u
        LEFT JOIN users usr ON usr.id = u.updated_by
        WHERE u.complaint_id = $1
        ORDER BY u.created_at DESC;
      `,
      [complaintId],
    );
    updates = res.rows.map((r) => ({
      id: r.id,
      status: r.status,
      note: r.note,
      updatedByName: r.name,
      createdAt: r.created_at.toISOString(),
    }));
  }

  let photos: CitizenComplaintPhotoDto[] = [];
  if (tbl?.photos_tbl) {
    const res = await pool.query<{
      id: string;
      image_url: string;
      uploaded_at: Date;
    }>(
      `
        SELECT id, image_url, uploaded_at
        FROM complaint_photos
        WHERE complaint_id = $1
        ORDER BY uploaded_at ASC;
      `,
      [complaintId],
    );
    photos = res.rows.map((r) => ({
      id: r.id,
      imageUrl: r.image_url,
      kind: r.image_url.includes('/proofs/') ? 'resolution_proof' : 'citizen',
      uploadedAt: r.uploaded_at.toISOString(),
    }));
  }

  return { found: true, updates, photos };
}
