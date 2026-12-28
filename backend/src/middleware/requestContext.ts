import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

/**
 * Assigns a correlation X-Request-Id header and logs structured request timing.
 */
export function requestContext(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const incomingId = req.header('X-Request-Id');
  const requestId =
    incomingId && incomingId.length <= 64
      ? incomingId
      : crypto.randomUUID();
  res.setHeader('X-Request-Id', requestId);

  const startedAt = process.hrtime.bigint();
  res.on('finish', () => {
    const durationMs =
      Number(process.hrtime.bigint() - startedAt) / 1_000_000;
    console.log(
      `[http] ${requestId.slice(0, 8)} ${req.method} ${req.originalUrl} ${res.statusCode} ${durationMs.toFixed(1)}ms`,
    );
  });

  next();
}
