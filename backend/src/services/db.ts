import pg from 'pg';
import { env } from '../config/env.js';
import type { PublicUser, UserRole } from '../types/session.js';

const { Pool } = pg;

export const pool = env.databaseConfigured
  ? new Pool({
      connectionString: env.databaseUrl,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    })
  : null;

interface UserRow {
  id: string;
  google_id: string;
  email: string;
  name: string;
  avatar_url: string | null;
  email_verified: boolean;
  role: 'citizen' | 'staff' | 'admin';
  created_at: Date;
  updated_at: Date;
  last_login_at: Date;
}

function mapUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    googleId: row.google_id,
    email: row.email,
    name: row.name,
    avatarUrl: row.avatar_url,
    emailVerified: row.email_verified,
    role: row.role,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    lastLoginAt: row.last_login_at.toISOString(),
  };
}

export async function checkDatabaseConnection(): Promise<boolean> {
  if (!pool) return false;
  try {
    await pool.query('SELECT 1');
    return true;
  } catch (err) {
    console.error('[db] Connection check failed:', (err as Error).message);
    return false;
  }
}

export interface UpsertGoogleUserInput {
  googleId: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  emailVerified: boolean;
}

/**
 * Finds or creates a user strictly by Google's stable `sub` claim (`google_id`).
 * Does NOT alter the existing `users` table schema.
 */
export async function upsertGoogleUser(
  input: UpsertGoogleUserInput,
): Promise<PublicUser> {
  if (!pool) {
    throw new Error(
      'Database is not configured. Set DATABASE_URL in backend/.env.',
    );
  }

  const query = `
    INSERT INTO users (
      google_id,
      email,
      name,
      avatar_url,
      email_verified,
      role,
      last_login_at,
      updated_at
    )
    VALUES ($1, $2, $3, $4, $5, 'citizen', NOW(), NOW())
    ON CONFLICT (google_id)
    DO UPDATE SET
      email = EXCLUDED.email,
      name = EXCLUDED.name,
      avatar_url = EXCLUDED.avatar_url,
      email_verified = EXCLUDED.email_verified,
      last_login_at = NOW(),
      updated_at = NOW()
    RETURNING
      id,
      google_id,
      email,
      name,
      avatar_url,
      email_verified,
      role,
      created_at,
      updated_at,
      last_login_at;
  `;

  const result = await pool.query<UserRow>(query, [
    input.googleId,
    input.email,
    input.name,
    input.avatarUrl,
    input.emailVerified,
  ]);

  const row = result.rows[0];
  if (!row) {
    throw new Error('Failed to save user record.');
  }
  return mapUser(row);
}

export async function findUserById(userId: string): Promise<PublicUser | null> {
  if (!pool) return null;

  const result = await pool.query<UserRow>(
    `
      SELECT
        id,
        google_id,
        email,
        name,
        avatar_url,
        email_verified,
        role,
        created_at,
        updated_at,
        last_login_at
      FROM users
      WHERE id = $1
      LIMIT 1;
    `,
    [userId],
  );

  const row = result.rows[0];
  return row ? mapUser(row) : null;
}

export interface RoleCounts {
  citizen: number;
  staff: number;
  admin: number;
  total: number;
}

/**
 * Returns live account counts grouped by role for the Admin maintenance view.
 */
export async function getRoleCounts(): Promise<RoleCounts> {
  if (!pool) {
    throw new Error('Database is not configured.');
  }

  const result = await pool.query<{ role: UserRole; count: number }>(
    `
      SELECT role, COUNT(*)::int AS count
      FROM users
      GROUP BY role;
    `,
  );

  const counts: RoleCounts = { citizen: 0, staff: 0, admin: 0, total: 0 };
  for (const row of result.rows) {
    counts[row.role] = row.count;
    counts.total += row.count;
  }
  return counts;
}
