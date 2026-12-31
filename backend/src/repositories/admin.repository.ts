import { pool } from '../services/db.js';
import type { UserRole } from '../types/session.js';
import type {
  AdminComplaintsQueryDto,
  AdminUsersQueryDto,
} from '../validators/admin.validator.js';
import {
  AUTHORITY_DEPARTMENTS,
  findDepartmentById,
} from '../validators/authority.validator.js';

export interface AdminSchemaReadiness {
  usersReady: boolean;
  officerProfilesReady: boolean;
  invitesReady: boolean;
  complaintsReady: boolean;
  photosReady: boolean;
  updatesReady: boolean;
}

export interface RoleInviteDto {
  email: string;
  name: string;
  role: UserRole;
  departmentId: string | null;
  departmentName: string | null;
  updatedAt: string;
}

export interface AdminUserDto {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  role: UserRole;
  departmentId: string | null;
  departmentName: string | null;
  createdAt: string;
  lastLoginAt: string;
}

export interface AdminDepartmentSummaryDto {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  authorityGroup: string;
  description: string;
  examples: string[];
  officers: Array<{ id: string; name: string; email: string }>;
  openComplaints: number | null;
  resolvedComplaints: number | null;
}

export interface AdminComplaintRowDto {
  id: string;
  title: string;
  category: string;
  status: string;
  priority: string | null;
  formattedAddress: string | null;
  createdAt: string;
}

export async function checkAdminSchemaReadiness(): Promise<AdminSchemaReadiness> {
  if (!pool) {
    return {
      usersReady: false,
      officerProfilesReady: false,
      invitesReady: false,
      complaintsReady: false,
      photosReady: false,
      updatesReady: false,
    };
  }

  const res = await pool.query<{
    users_tbl: string | null;
    officers_tbl: string | null;
    invites_tbl: string | null;
    complaints_tbl: string | null;
    locations_tbl: string | null;
    photos_tbl: string | null;
    updates_tbl: string | null;
  }>(`
    SELECT
      to_regclass('public.users')::text AS users_tbl,
      to_regclass('public.officer_profiles')::text AS officers_tbl,
      to_regclass('public.role_invites')::text AS invites_tbl,
      to_regclass('public.complaints')::text AS complaints_tbl,
      to_regclass('public.complaint_locations')::text AS locations_tbl,
      to_regclass('public.complaint_photos')::text AS photos_tbl,
      to_regclass('public.complaint_updates')::text AS updates_tbl;
  `);

  const row = res.rows[0];
  return {
    usersReady: Boolean(row?.users_tbl),
    officerProfilesReady: Boolean(row?.officers_tbl),
    invitesReady: Boolean(row?.invites_tbl),
    complaintsReady: Boolean(row?.complaints_tbl && row?.locations_tbl),
    photosReady: Boolean(row?.photos_tbl),
    updatesReady: Boolean(row?.updates_tbl),
  };
}

export async function findAllUsersWithDepartments(
  query: AdminUsersQueryDto,
  officerProfilesReady: boolean,
): Promise<AdminUserDto[]> {
  if (!pool) {
    throw new Error('Database pool is not initialized.');
  }

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (query.role) {
    params.push(query.role);
    conditions.push(`u.role = $${params.length}`);
  }
  if (query.search) {
    params.push(`%${query.search}%`);
    conditions.push(
      `(u.email ILIKE $${params.length} OR u.name ILIKE $${params.length})`,
    );
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const deptJoin = officerProfilesReady
    ? 'LEFT JOIN officer_profiles op ON op.user_id = u.id'
    : '';
  const deptSelect = officerProfilesReady
    ? 'op.department_id'
    : 'NULL::varchar AS department_id';

  const res = await pool.query<{
    id: string;
    email: string;
    name: string;
    avatar_url: string | null;
    role: UserRole;
    department_id: string | null;
    created_at: Date;
    last_login_at: Date;
  }>(
    `
      SELECT
        u.id,
        u.email,
        u.name,
        u.avatar_url,
        u.role,
        ${deptSelect},
        u.created_at,
        u.last_login_at
      FROM users u
      ${deptJoin}
      ${whereClause}
      ORDER BY
        CASE u.role WHEN 'admin' THEN 0 WHEN 'staff' THEN 1 ELSE 2 END,
        u.email ASC;
    `,
    params,
  );

  return res.rows.map((r) => {
    const dept = r.department_id ? findDepartmentById(r.department_id) : null;
    return {
      id: r.id,
      email: r.email,
      name: r.name,
      avatarUrl: r.avatar_url,
      role: r.role,
      departmentId: r.department_id,
      departmentName: dept?.name ?? null,
      createdAt: r.created_at.toISOString(),
      lastLoginAt: r.last_login_at.toISOString(),
    };
  });
}

export async function updateUserRoleAndDepartmentTx(params: {
  targetUserId: string;
  role: UserRole;
  departmentId: string | null;
  officerProfilesReady: boolean;
}): Promise<AdminUserDto | null> {
  if (!pool) {
    throw new Error('Database pool is not initialized.');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const upd = await client.query<{
      id: string;
      email: string;
      name: string;
      avatar_url: string | null;
      role: UserRole;
      created_at: Date;
      last_login_at: Date;
    }>(
      `
        UPDATE users
        SET role = $2, updated_at = NOW()
        WHERE id = $1
        RETURNING id, email, name, avatar_url, role, created_at, last_login_at;
      `,
      [params.targetUserId, params.role],
    );

    const row = upd.rows[0];
    if (!row) {
      await client.query('ROLLBACK');
      return null;
    }

    if (params.officerProfilesReady) {
      if (params.role === 'staff' && params.departmentId) {
        await client.query(
          `
            INSERT INTO officer_profiles (user_id, department_id, assigned_at)
            VALUES ($1, $2, NOW())
            ON CONFLICT (user_id)
            DO UPDATE SET department_id = EXCLUDED.department_id, assigned_at = NOW();
          `,
          [params.targetUserId, params.departmentId],
        );
      } else {
        await client.query(
          'DELETE FROM officer_profiles WHERE user_id = $1;',
          [params.targetUserId],
        );
      }
    }

    await client.query('COMMIT');
    const dept =
      params.role === 'staff' && params.departmentId
        ? findDepartmentById(params.departmentId)
        : null;

    return {
      id: row.id,
      email: row.email,
      name: row.name,
      avatarUrl: row.avatar_url,
      role: row.role,
      departmentId: dept?.id ?? null,
      departmentName: dept?.name ?? null,
      createdAt: row.created_at.toISOString(),
      lastLoginAt: row.last_login_at.toISOString(),
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function getAdminDepartmentsSummary(
  readiness: AdminSchemaReadiness,
): Promise<AdminDepartmentSummaryDto[]> {
  if (!pool) return [];

  const officersByDept = new Map<
    string,
    Array<{ id: string; name: string; email: string }>
  >();

  if (readiness.officerProfilesReady) {
    const res = await pool.query<{
      department_id: string;
      id: string;
      name: string;
      email: string;
    }>(`
      SELECT op.department_id, u.id, u.name, u.email
      FROM officer_profiles op
      INNER JOIN users u ON u.id = op.user_id
      WHERE u.role = 'staff'
      ORDER BY u.email ASC;
    `);
    for (const r of res.rows) {
      const list = officersByDept.get(r.department_id) ?? [];
      list.push({ id: r.id, name: r.name, email: r.email });
      officersByDept.set(r.department_id, list);
    }
  }

  const openByCat = new Map<string, number>();
  const resolvedByCat = new Map<string, number>();

  if (readiness.complaintsReady) {
    const res = await pool.query<{
      category: string;
      open_count: number;
      resolved_count: number;
    }>(`
      SELECT
        category,
        COUNT(*) FILTER (WHERE status NOT IN ('resolved', 'rejected'))::int AS open_count,
        COUNT(*) FILTER (WHERE status = 'resolved')::int AS resolved_count
      FROM complaints
      GROUP BY category;
    `);
    for (const r of res.rows) {
      openByCat.set(r.category, r.open_count);
      resolvedByCat.set(r.category, r.resolved_count);
    }
  }

  return AUTHORITY_DEPARTMENTS.map((dept) => {
    const openComplaints = readiness.complaintsReady
      ? dept.categories.reduce((sum, c) => sum + (openByCat.get(c) ?? 0), 0)
      : null;
    const resolvedComplaints = readiness.complaintsReady
      ? dept.categories.reduce((sum, c) => sum + (resolvedByCat.get(c) ?? 0), 0)
      : null;

    return {
      id: dept.id,
      slug: dept.slug,
      name: dept.name,
      shortName: dept.shortName,
      authorityGroup: dept.authorityGroup,
      description: dept.description,
      examples: dept.examples,
      officers: officersByDept.get(dept.id) ?? [],
      openComplaints,
      resolvedComplaints,
    };
  });
}

export async function findAllComplaintsAdmin(
  query: AdminComplaintsQueryDto,
): Promise<{ items: AdminComplaintRowDto[]; total: number }> {
  if (!pool) {
    throw new Error('Database pool is not initialized.');
  }

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (query.departmentId) {
    const dept = findDepartmentById(query.departmentId);
    if (dept) {
      params.push(dept.categories);
      conditions.push(`c.category = ANY($${params.length}::text[])`);
    }
  }
  if (query.status) {
    params.push(query.status);
    conditions.push(`c.status = $${params.length}`);
  }
  if (query.search) {
    params.push(`%${query.search}%`);
    conditions.push(
      `(c.title ILIKE $${params.length} OR c.description ILIKE $${params.length} OR COALESCE(l.formatted_address, '') ILIKE $${params.length})`,
    );
  }

  const whereClause =
    conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (query.page - 1) * query.limit;

  const countRes = await pool.query<{ count: number }>(
    `
      SELECT COUNT(*)::int AS count
      FROM complaints c
      LEFT JOIN complaint_locations l ON l.complaint_id = c.id
      ${whereClause};
    `,
    params,
  );
  const total = countRes.rows[0]?.count ?? 0;

  const listParams = [...params, query.limit, offset];
  const res = await pool.query<{
    id: string;
    title: string;
    category: string;
    status: string;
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
      ${whereClause}
      ORDER BY c.created_at DESC
      LIMIT $${listParams.length - 1}
      OFFSET $${listParams.length};
    `,
    listParams,
  );

  return {
    total,
    items: res.rows.map((r) => ({
      id: r.id,
      title: r.title,
      category: r.category,
      status: r.status,
      priority: r.priority,
      formattedAddress: r.formatted_address,
      createdAt: r.created_at.toISOString(),
    })),
  };
}

export async function findAllRoleInvites(
  invitesReady: boolean,
): Promise<RoleInviteDto[]> {
  if (!pool || !invitesReady) return [];
  const res = await pool.query<{
    email: string;
    name: string;
    role: UserRole;
    department_id: string | null;
    updated_at: Date;
  }>(`
    SELECT email, name, role, department_id, updated_at
    FROM role_invites
    ORDER BY updated_at DESC;
  `);
  return res.rows.map((r) => {
    const dept = r.department_id ? findDepartmentById(r.department_id) : null;
    return {
      email: r.email,
      name: r.name,
      role: r.role,
      departmentId: r.department_id,
      departmentName: dept?.name ?? null,
      updatedAt: r.updated_at.toISOString(),
    };
  });
}

/**
 * If the email already exists in `users`, updates name + role + department immediately.
 * Otherwise stores a pending pre-assignment in `role_invites` applied on first Google login.
 */
export async function assignAccountByEmailTx(params: {
  email: string;
  name: string;
  role: UserRole;
  departmentId: string | null;
  assignedBy: string;
  officerProfilesReady: boolean;
  invitesReady: boolean;
}): Promise<
  | { status: 'updated_existing'; user: AdminUserDto }
  | { status: 'pending_invite'; invite: RoleInviteDto }
> {
  if (!pool) {
    throw new Error('Database pool is not initialized.');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const existing = await client.query<{
      id: string;
      email: string;
      name: string;
      avatar_url: string | null;
      role: UserRole;
      created_at: Date;
      last_login_at: Date;
    }>(
      `
        UPDATE users
        SET name = $2, role = $3, updated_at = NOW()
        WHERE LOWER(email) = LOWER($1)
        RETURNING id, email, name, avatar_url, role, created_at, last_login_at;
      `,
      [params.email, params.name, params.role],
    );

    const row = existing.rows[0];
    if (row) {
      if (params.officerProfilesReady) {
        if (params.role === 'staff' && params.departmentId) {
          await client.query(
            `
              INSERT INTO officer_profiles (user_id, department_id, assigned_at)
              VALUES ($1, $2, NOW())
              ON CONFLICT (user_id)
              DO UPDATE SET department_id = EXCLUDED.department_id, assigned_at = NOW();
            `,
            [row.id, params.departmentId],
          );
        } else {
          await client.query(
            'DELETE FROM officer_profiles WHERE user_id = $1;',
            [row.id],
          );
        }
      }
      if (params.invitesReady) {
        await client.query('DELETE FROM role_invites WHERE LOWER(email) = LOWER($1);', [
          params.email,
        ]);
      }

      await client.query('COMMIT');
      const dept =
        params.role === 'staff' && params.departmentId
          ? findDepartmentById(params.departmentId)
          : null;
      return {
        status: 'updated_existing',
        user: {
          id: row.id,
          email: row.email,
          name: row.name,
          avatarUrl: row.avatar_url,
          role: row.role,
          departmentId: dept?.id ?? null,
          departmentName: dept?.name ?? null,
          createdAt: row.created_at.toISOString(),
          lastLoginAt: row.last_login_at.toISOString(),
        },
      };
    }

    if (!params.invitesReady) {
      await client.query('ROLLBACK');
      throw new Error('role_invites table is not available.');
    }

    const invRes = await client.query<{
      email: string;
      name: string;
      role: UserRole;
      department_id: string | null;
      updated_at: Date;
    }>(
      `
        INSERT INTO role_invites (email, name, role, department_id, assigned_by, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
        ON CONFLICT (email)
        DO UPDATE SET
          name = EXCLUDED.name,
          role = EXCLUDED.role,
          department_id = EXCLUDED.department_id,
          assigned_by = EXCLUDED.assigned_by,
          updated_at = NOW()
        RETURNING email, name, role, department_id, updated_at;
      `,
      [
        params.email.toLowerCase(),
        params.name,
        params.role,
        params.role === 'staff' ? params.departmentId : null,
        params.assignedBy,
      ],
    );

    await client.query('COMMIT');
    const inv = invRes.rows[0]!;
    const dept = inv.department_id
      ? findDepartmentById(inv.department_id)
      : null;
    return {
      status: 'pending_invite',
      invite: {
        email: inv.email,
        name: inv.name,
        role: inv.role,
        departmentId: inv.department_id,
        departmentName: dept?.name ?? null,
        updatedAt: inv.updated_at.toISOString(),
      },
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function deleteRoleInviteByEmail(
  email: string,
): Promise<boolean> {
  if (!pool) return false;
  const res = await pool.query(
    'DELETE FROM role_invites WHERE LOWER(email) = LOWER($1);',
    [email],
  );
  return (res.rowCount ?? 0) > 0;
}

/**
 * Called right after verified Google OIDC login: if an admin pre-assigned
 * this email in `role_invites`, applies its name/role/department and deletes the invite.
 */
export async function claimRoleInviteForVerifiedUser(
  userId: string,
  email: string,
): Promise<UserRole | null> {
  if (!pool) return null;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const tbl = await client.query<{
      invites_tbl: string | null;
      officers_tbl: string | null;
    }>(`
      SELECT
        to_regclass('public.role_invites')::text AS invites_tbl,
        to_regclass('public.officer_profiles')::text AS officers_tbl;
    `);
    const ready = tbl.rows[0];
    if (!ready?.invites_tbl) {
      await client.query('ROLLBACK');
      return null;
    }

    const invRes = await client.query<{
      email: string;
      name: string;
      role: UserRole;
      department_id: string | null;
    }>(
      `
        SELECT email, name, role, department_id
        FROM role_invites
        WHERE LOWER(email) = LOWER($1)
        LIMIT 1
        FOR UPDATE;
      `,
      [email],
    );

    const inv = invRes.rows[0];
    if (!inv) {
      await client.query('ROLLBACK');
      return null;
    }

    await client.query(
      'UPDATE users SET role = $2, name = $3, updated_at = NOW() WHERE id = $1;',
      [userId, inv.role, inv.name],
    );

    if (ready.officers_tbl) {
      if (inv.role === 'staff' && inv.department_id) {
        await client.query(
          `
            INSERT INTO officer_profiles (user_id, department_id, assigned_at)
            VALUES ($1, $2, NOW())
            ON CONFLICT (user_id)
            DO UPDATE SET department_id = EXCLUDED.department_id, assigned_at = NOW();
          `,
          [userId, inv.department_id],
        );
      } else {
        await client.query('DELETE FROM officer_profiles WHERE user_id = $1;', [
          userId,
        ]);
      }
    }

    await client.query('DELETE FROM role_invites WHERE email = $1;', [
      inv.email,
    ]);
    await client.query('COMMIT');
    return inv.role;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
