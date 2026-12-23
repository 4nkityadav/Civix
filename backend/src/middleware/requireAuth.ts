import type { NextFunction, Request, Response } from 'express';
import { findUserById } from '../services/db.js';
import type { PublicUser } from '../types/session.js';

export interface AuthenticatedRequest extends Request {
  user?: PublicUser;
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const userId = req.session.userId;
  if (!userId) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  try {
    const user = await findUserById(userId);
    if (!user) {
      req.session.destroy(() => undefined);
      res.status(401).json({ error: 'Session is no longer valid.' });
      return;
    }

    req.user = user;
    next();
  } catch (err) {
    console.error('[auth] Failed to load session user:', (err as Error).message);
    res.status(500).json({ error: 'Unable to verify your session right now.' });
  }
}
