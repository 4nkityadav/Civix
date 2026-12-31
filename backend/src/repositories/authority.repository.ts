import { pool } from '../services/db.js';
import type {
  AuthorityListQueryDto,
  ComplaintPriority,
} from '../validators/authority.validator.js';
import type {
  ComplaintCategoryId,
  ComplaintStatus,
} from '../validators/citizen.validator.js';

export interface AuthoritySchemaStatus {
  complaintsReady: boolean;
  updatesReady: boolean;
  photosReady: boolean;
  officerProfilesReady: boolean;
}

export interface AuthorityPhotoDto {
  id: string;
  imageUrl: string;
  kind: string;
  uploadedAt: string;
}

export interface AuthorityInsightsDto {
  total: number;
  openCount: number;
  resolvedCount: number;
  resolutionRatePercent: number;
  avgResolutionHours: number | null;
  byCategory: Array<{ category: string; count: number }>;
  oldestPending: Array<{
    id: string;
    title: string;
    category: ComplaintCategoryId;
    status: ComplaintStatus;
    priority: string | null;
    formattedAddress: string | null;
    createdAt: string;
  }>;
  topHotspots: Array<{ area: string; count: number }>;
}

export interface AuthorityStatusCounts {
  total: number;
  submitted: number;
  under_review: number;
  assigned: number;
  in_progress: number;
  resolved: number;
  needs_more_info: number;
  high_priority: number;
}

export interface AuthorityQueueItemDto {
  id: string;
  title: string;
  description: string;
  category: ComplaintCategoryId;
  status: ComplaintStatus;
  priority: string | null;
  latitude: number | null;
  longitude: number | null;
  formattedAddress: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthorityMapPinDto {
  id: string;
  title: string;
  category: ComplaintCategoryId;
  status: ComplaintStatus;
  priority: string | null;
  latitude: number;
  longitude: number;
  formattedAddress: string | null;
  createdAt: string;
}

export interface AuthorityComplaintUpdateDto {
  id: string;
  status: string;
  note: string | null;
  updatedByName: string | null;
  createdAt: string;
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
  created_at: Date;
  updated_at: Date;
}

function mapQueueItem(row: ComplaintJoinRow): AuthorityQueueItemDto {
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
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

/**
 * Pure read-only schema check — never creates or modifies PostgreSQL tables.
 */
export async function checkAuthoritySchemaStatus(): Promise<AuthoritySchemaStatus> {
  if (!pool) {
    return {
      complaintsReady: false,
      updatesReady: false,
      photosReady: false,
      officerProfilesReady: false,
    };
  }

  const result = await pool.query<{
    complaints_tbl: string | null;
    locations_tbl: string | null;
    updates_tbl: string | null;
    photos_tbl: string | null;
    officers_tbl: string | null;
  }>(`
    SELECT
      to_regclass('public.complaints')::text AS complaints_tbl,
      to_regclass('public.complaint_locations')::text AS locations_tbl,
      to_regclass('public.complaint_updates')::text AS updates_tbl,
      to_regclass('public.complaint_photos')::text AS photos_tbl,
      to_regclass('public.officer_profiles')::text AS officers_tbl;
  `);

  const row = result.rows[0];
  return {
    complaintsReady: Boolean(row?.complaints_tbl && row?.locations_tbl),
    updatesReady: Boolean(row?.updates_tbl),
    photosReady: Boolean(row?.photos_tbl),
    officerProfilesReady: Boolean(row?.officers_tbl),
  };
}

/**
 * When `public.officer_profiles` exists later, looks up the officer's bound
 * department ID so each unique officer account stays scoped to its authority.
 */
export async function findOfficerDepartmentId(
  userId: string,
  officerProfilesReady: boolean,
): Promise<string | null> {
  if (!pool || !officerProfilesReady) return null;

  const result = await pool.query<{ department_id: string | null }>(
    `
      SELECT department_id
      FROM officer_profiles
      WHERE user_id = $1
      LIMIT 1;
    `,
    [userId],
  );
  return result.rows[0]?.department_id ?? null;
}

export async function getAuthorityStatusCounts(
  allowedCategories: ComplaintCategoryId[] | null,
): Promise<AuthorityStatusCounts> {
  if (!pool) {
    throw new Error('Database pool is not initialized.');
  }

  const params: unknown[] = [];
  let whereSql = '';
  if (allowedCategories && allowedCategories.length > 0) {
    params.push(allowedCategories);
    whereSql = 'WHERE category = ANY($1::text[])';
  }

  const [statusResult, highResult] = await Promise.all([
    pool.query<{ status: string; count: number }>(
      `SELECT status, COUNT(*)::int AS count FROM complaints ${whereSql} GROUP BY status;`,
      params,
    ),
    pool.query<{ count: number }>(
      `SELECT COUNT(*)::int AS count FROM complaints ${
        whereSql ? `${whereSql} AND` : 'WHERE'
      } priority = 'high' AND status <> 'resolved';`,
      params,
    ),
  ]);

  const counts: AuthorityStatusCounts = {
    total: 0,
    submitted: 0,
    under_review: 0,
    assigned: 0,
    in_progress: 0,
    resolved: 0,
    needs_more_info: 0,
    high_priority: highResult.rows[0]?.count ?? 0,
  };

  for (const row of statusResult.rows) {
    counts.total += row.count;
    if (row.status === 'submitted') counts.submitted += row.count;
    else if (row.status === 'under_review') counts.under_review += row.count;
    else if (row.status === 'assigned') counts.assigned += row.count;
    else if (row.status === 'in_progress') counts.in_progress += row.count;
    else if (row.status === 'resolved') counts.resolved += row.count;
    else if (row.status === 'needs_more_info') {
      counts.needs_more_info += row.count;
    }
  }

  return counts;
}

export async function findAuthorityComplaints(
  query: AuthorityListQueryDto,
  allowedCategories: ComplaintCategoryId[] | null,
): Promise<{ items: AuthorityQueueItemDto[]; total: number }> {
  if (!pool) {
    throw new Error('Database pool is not initialized.');
  }

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (allowedCategories && allowedCategories.length > 0) {
    params.push(allowedCategories);
    conditions.push(`c.category = ANY($${params.length}::text[])`);
  }
  if (query.category) {
    params.push(query.category);
    conditions.push(`c.category = $${params.length}`);
  }
  if (query.status) {
    params.push(query.status);
    conditions.push(`c.status = $${params.length}`);
  }
  if (query.priority) {
    params.push(query.priority);
    conditions.push(`c.priority = $${params.length}`);
  }
  if (query.search) {
    params.push(`%${query.search}%`);
    conditions.push(
      `(c.title ILIKE $${params.length} OR c.description ILIKE $${params.length} OR COALESCE(l.formatted_address, '') ILIKE $${params.length})`,
    );
  }
  if (query.fromDate) {
    params.push(query.fromDate);
    conditions.push(`c.created_at >= $${params.length}::date`);
  }
  if (query.toDate) {
    params.push(query.toDate);
    conditions.push(`c.created_at < ($${params.length}::date + INTERVAL '1 day')`);
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (query.page - 1) * query.limit;

  const countResult = await pool.query<{ count: number }>(
    `
      SELECT COUNT(*)::int AS count
      FROM complaints c
      LEFT JOIN complaint_locations l ON l.complaint_id = c.id
      ${whereClause};
    `,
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
        c.created_at,
        c.updated_at
      FROM complaints c
      LEFT JOIN complaint_locations l ON l.complaint_id = c.id
      ${whereClause}
      ORDER BY
        CASE WHEN c.priority = 'high' THEN 0 WHEN c.priority = 'normal' THEN 1 ELSE 2 END,
        c.created_at DESC
      LIMIT $${listParams.length - 1}
      OFFSET $${listParams.length};
    `,
    listParams,
  );

  return {
    items: rowsResult.rows.map(mapQueueItem),
    total,
  };
}

export async function findAuthorityMapPins(
  allowedCategories: ComplaintCategoryId[] | null,
): Promise<AuthorityMapPinDto[]> {
  if (!pool) {
    throw new Error('Database pool is not initialized.');
  }

  const params: unknown[] = [];
  let categoryFilter = '';
  if (allowedCategories && allowedCategories.length > 0) {
    params.push(allowedCategories);
    categoryFilter = 'AND c.category = ANY($1::text[])';
  }

  const result = await pool.query<{
    id: string;
    title: string;
    category: ComplaintCategoryId;
    status: ComplaintStatus;
    priority: string | null;
    latitude: number;
    longitude: number;
    formatted_address: string | null;
    created_at: Date;
  }>(
    `
      SELECT
        c.id,
        c.title,
        c.category,
        c.status,
        c.priority,
        l.latitude,
        l.longitude,
        l.formatted_address,
        c.created_at
      FROM complaints c
      INNER JOIN complaint_locations l ON l.complaint_id = c.id
      WHERE l.latitude IS NOT NULL
        AND l.longitude IS NOT NULL
        ${categoryFilter}
      ORDER BY c.created_at DESC
      LIMIT 300;
    `,
    params,
  );

  return result.rows.map((r) => ({
    id: r.id,
    title: r.title,
    category: r.category,
    status: r.status,
    priority: r.priority,
    latitude: Number(r.latitude),
    longitude: Number(r.longitude),
    formattedAddress: r.formatted_address,
    createdAt: r.created_at.toISOString(),
  }));
}

export async function findAuthorityComplaintById(
  id: string,
  updatesReady: boolean,
  photosReady: boolean,
): Promise<{
  complaint: AuthorityQueueItemDto;
  updates: AuthorityComplaintUpdateDto[];
  photos: AuthorityPhotoDto[];
} | null> {
  if (!pool) {
    throw new Error('Database pool is not initialized.');
  }

  const res = await pool.query<ComplaintJoinRow>(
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
        c.created_at,
        c.updated_at
      FROM complaints c
      LEFT JOIN complaint_locations l ON l.complaint_id = c.id
      WHERE c.id = $1
      LIMIT 1;
    `,
    [id],
  );

  const row = res.rows[0];
  if (!row) return null;

  let updates: AuthorityComplaintUpdateDto[] = [];
  if (updatesReady) {
    const updRes = await pool.query<{
      id: string;
      status: string;
      note: string | null;
      name: string | null;
      created_at: Date;
    }>(
      `
        SELECT
          u.id,
          u.status,
          u.note,
          usr.name,
          u.created_at
        FROM complaint_updates u
        LEFT JOIN users usr ON usr.id = u.updated_by
        WHERE u.complaint_id = $1
        ORDER BY u.created_at DESC;
      `,
      [id],
    );
    updates = updRes.rows.map((u) => ({
      id: u.id,
      status: u.status,
      note: u.note,
      updatedByName: u.name,
      createdAt: u.created_at.toISOString(),
    }));
  }

  let photos: AuthorityPhotoDto[] = [];
  if (photosReady) {
    const photoRes = await pool.query<{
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
      [id],
    );
    photos = photoRes.rows.map((p) => ({
      id: p.id,
      imageUrl: p.image_url,
      kind: p.image_url.includes('/proofs/') ? 'resolution_proof' : 'citizen',
      uploadedAt: p.uploaded_at.toISOString(),
    }));
  }

  return { complaint: mapQueueItem(row), updates, photos };
}

export async function findPossibleDuplicateCandidates(params: {
  excludeId: string;
  latitude: number;
  longitude: number;
  radiusMeters?: number;
}): Promise<
  Array<{
    id: string;
    title: string;
    description: string;
    category: ComplaintCategoryId;
    status: string;
    distanceMeters: number;
    createdAt: string;
  }>
> {
  if (!pool) return [];
  const radius = params.radiusMeters ?? 250;

  const result = await pool.query<{
    id: string;
    title: string;
    description: string;
    category: ComplaintCategoryId;
    status: string;
    distance_meters: number;
    created_at: Date;
  }>(
    `
      SELECT *
      FROM (
        SELECT
          c.id,
          c.title,
          c.description,
          c.category,
          c.status,
          c.created_at,
          (
            6371000 * ACOS(
              LEAST(1.0, GREATEST(-1.0,
                COS(RADIANS($2)) * COS(RADIANS(l.latitude)) *
                COS(RADIANS(l.longitude) - RADIANS($3)) +
                SIN(RADIANS($2)) * SIN(RADIANS(l.latitude))
              ))
            )
          )::double precision AS distance_meters
        FROM complaints c
        INNER JOIN complaint_locations l ON l.complaint_id = c.id
        WHERE c.id <> $1
      ) AS nearby
      WHERE nearby.distance_meters <= $4
      ORDER BY nearby.distance_meters ASC
      LIMIT 12;
    `,
    [params.excludeId, params.latitude, params.longitude, radius],
  );

  return result.rows.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    category: r.category,
    status: r.status,
    distanceMeters: Number(r.distance_meters),
    createdAt: r.created_at.toISOString(),
  }));
}

export async function insertProofPhotoTx(params: {
  complaintId: string;
  officerId: string;
  imageUrl: string;
  note: string | null;
  photosReady: boolean;
  updatesReady: boolean;
}): Promise<AuthorityPhotoDto> {
  if (!pool) {
    throw new Error('Database pool is not initialized.');
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    let photo: AuthorityPhotoDto = {
      id: `local-${Date.now()}`,
      imageUrl: params.imageUrl,
      kind: 'resolution_proof',
      uploadedAt: new Date().toISOString(),
    };

    if (params.photosReady) {
      const ins = await client.query<{
        id: string;
        image_url: string;
        uploaded_at: Date;
      }>(
        `
          INSERT INTO complaint_photos (complaint_id, image_url, uploaded_at)
          VALUES ($1, $2, NOW())
          RETURNING id, image_url, uploaded_at;
        `,
        [params.complaintId, params.imageUrl],
      );
      const r = ins.rows[0]!;
      photo = {
        id: r.id,
        imageUrl: r.image_url,
        kind: 'resolution_proof',
        uploadedAt: r.uploaded_at.toISOString(),
      };
    }

    if (params.updatesReady) {
      const cur = await client.query<{ status: string }>(
        'SELECT status FROM complaints WHERE id = $1 LIMIT 1;',
        [params.complaintId],
      );
      const status = cur.rows[0]?.status ?? 'in_progress';
      await client.query(
        `
          INSERT INTO complaint_updates (complaint_id, updated_by, status, note)
          VALUES ($1, $2, $3, $4);
        `,
        [
          params.complaintId,
          params.officerId,
          status,
          params.note ?? 'Uploaded after-work proof photo.',
        ],
      );
    }

    await client.query('COMMIT');
    return photo;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function getAuthorityInsightsData(
  allowedCategories: ComplaintCategoryId[] | null,
): Promise<AuthorityInsightsDto> {
  if (!pool) {
    throw new Error('Database pool is not initialized.');
  }

  const params: unknown[] = [];
  let whereSql = '';
  if (allowedCategories && allowedCategories.length > 0) {
    params.push(allowedCategories);
    whereSql = 'WHERE c.category = ANY($1::text[])';
  }

  const [totalsRes, catRes, avgRes, oldestRes, hotspotRes] = await Promise.all([
    pool.query<{ total: number; resolved: number }>(
      `
        SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE c.status = 'resolved')::int AS resolved
        FROM complaints c
        ${whereSql};
      `,
      params,
    ),
    pool.query<{ category: string; count: number }>(
      `
        SELECT c.category, COUNT(*)::int AS count
        FROM complaints c
        ${whereSql}
        GROUP BY c.category
        ORDER BY count DESC;
      `,
      params,
    ),
    pool.query<{ avg_hours: number | null }>(
      `
        SELECT AVG(EXTRACT(EPOCH FROM (c.updated_at - c.created_at)) / 3600.0)::double precision AS avg_hours
        FROM complaints c
        ${whereSql ? `${whereSql} AND` : 'WHERE'} c.status = 'resolved';
      `,
      params,
    ),
    pool.query<{
      id: string;
      title: string;
      category: ComplaintCategoryId;
      status: ComplaintStatus;
      priority: string | null;
      formatted_address: string | null;
      created_at: Date;
    }>(
      `
        SELECT
          c.id,
          c.title,
          c.category,
          c.status,
          c.priority,
          l.formatted_address,
          c.created_at
        FROM complaints c
        LEFT JOIN complaint_locations l ON l.complaint_id = c.id
        ${whereSql ? `${whereSql} AND` : 'WHERE'} c.status NOT IN ('resolved', 'rejected')
        ORDER BY c.created_at ASC
        LIMIT 5;
      `,
      params,
    ),
    pool.query<{ area: string; count: number }>(
      `
        SELECT COALESCE(NULLIF(TRIM(l.formatted_address), ''), 'Pinned Location') AS area, COUNT(*)::int AS count
        FROM complaints c
        LEFT JOIN complaint_locations l ON l.complaint_id = c.id
        ${whereSql}
        GROUP BY area
        ORDER BY count DESC
        LIMIT 5;
      `,
      params,
    ),
  ]);

  const total = totalsRes.rows[0]?.total ?? 0;
  const resolvedCount = totalsRes.rows[0]?.resolved ?? 0;
  const openCount = Math.max(0, total - resolvedCount);
  const rawAvg = avgRes.rows[0]?.avg_hours;

  return {
    total,
    openCount,
    resolvedCount,
    resolutionRatePercent:
      total > 0 ? Math.round((resolvedCount / total) * 100) : 0,
    avgResolutionHours:
      rawAvg !== null && rawAvg !== undefined && Number.isFinite(rawAvg)
        ? Math.round(rawAvg * 10) / 10
        : null,
    byCategory: catRes.rows,
    oldestPending: oldestRes.rows.map((r) => ({
      id: r.id,
      title: r.title,
      category: r.category,
      status: r.status,
      priority: r.priority,
      formattedAddress: r.formatted_address,
      createdAt: r.created_at.toISOString(),
    })),
    topHotspots: hotspotRes.rows,
  };
}

export async function updateComplaintStatusTx(params: {
  id: string;
  officerId: string;
  status: ComplaintStatus;
  note: string | null;
  updatesReady: boolean;
}): Promise<AuthorityQueueItemDto | null> {
  if (!pool) {
    throw new Error('Database pool is not initialized.');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const upd = await client.query<{ id: string }>(
      `
        UPDATE complaints
        SET status = $2, updated_at = NOW()
        WHERE id = $1
        RETURNING id;
      `,
      [params.id, params.status],
    );

    if (upd.rows.length === 0) {
      await client.query('ROLLBACK');
      return null;
    }

    if (params.updatesReady) {
      await client.query(
        `
          INSERT INTO complaint_updates (complaint_id, updated_by, status, note)
          VALUES ($1, $2, $3, $4);
        `,
        [params.id, params.officerId, params.status, params.note],
      );
    }

    const joined = await client.query<ComplaintJoinRow>(
      `
        SELECT
          c.id, c.title, c.description, c.category, c.status, c.priority,
          l.latitude, l.longitude, l.formatted_address,
          c.created_at, c.updated_at
        FROM complaints c
        LEFT JOIN complaint_locations l ON l.complaint_id = c.id
        WHERE c.id = $1
        LIMIT 1;
      `,
      [params.id],
    );

    await client.query('COMMIT');
    return joined.rows[0] ? mapQueueItem(joined.rows[0]) : null;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function updateComplaintAssignmentTx(params: {
  id: string;
  officerId: string;
  priority: ComplaintPriority | null;
  category: ComplaintCategoryId | null;
  note: string | null;
  updatesReady: boolean;
}): Promise<AuthorityQueueItemDto | null> {
  if (!pool) {
    throw new Error('Database pool is not initialized.');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const sets: string[] = ['updated_at = NOW()'];
    const values: unknown[] = [params.id];
    if (params.priority) {
      values.push(params.priority);
      sets.push(`priority = $${values.length}`);
    }
    if (params.category) {
      values.push(params.category);
      sets.push(`category = $${values.length}`);
    }

    const upd = await client.query<{ id: string; status: string }>(
      `
        UPDATE complaints
        SET ${sets.join(', ')}
        WHERE id = $1
        RETURNING id, status;
      `,
      values,
    );

    const row = upd.rows[0];
    if (!row) {
      await client.query('ROLLBACK');
      return null;
    }

    if (params.updatesReady && params.note) {
      await client.query(
        `
          INSERT INTO complaint_updates (complaint_id, updated_by, status, note)
          VALUES ($1, $2, $3, $4);
        `,
        [params.id, params.officerId, row.status, params.note],
      );
    }

    const joined = await client.query<ComplaintJoinRow>(
      `
        SELECT
          c.id, c.title, c.description, c.category, c.status, c.priority,
          l.latitude, l.longitude, l.formatted_address,
          c.created_at, c.updated_at
        FROM complaints c
        LEFT JOIN complaint_locations l ON l.complaint_id = c.id
        WHERE c.id = $1
        LIMIT 1;
      `,
      [params.id],
    );

    await client.query('COMMIT');
    return joined.rows[0] ? mapQueueItem(joined.rows[0]) : null;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
