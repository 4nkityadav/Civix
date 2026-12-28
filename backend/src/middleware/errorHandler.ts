import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { env } from '../config/env.js';
import { AppError } from '../errors/AppError.js';

/**
 * Wraps async route/controller handlers so thrown errors always flow into
 * the centralized error handler instead of causing unhandled rejections.
 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>,
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    ok: false,
    error: {
      code: 'NOT_FOUND',
      message: 'API route not found.',
    },
  });
}

/**
 * Centralized error handler. Never leaks stack traces in production.
 */
export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const requestId = res.getHeader('X-Request-Id');

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      ok: false,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
        ...(requestId ? { requestId } : {}),
      },
    });
    return;
  }

  const pgErr = err as { code?: string; message?: string };
  if (pgErr?.code === '23505') {
    res.status(409).json({
      ok: false,
      error: {
        code: 'CONFLICT',
        message: 'A conflicting record already exists.',
        ...(requestId ? { requestId } : {}),
      },
    });
    return;
  }

  console.error(
    `[error] ${req.method} ${req.originalUrl}`,
    pgErr?.message ?? err,
  );

  res.status(500).json({
    ok: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred.',
      ...(requestId ? { requestId } : {}),
      ...(!env.isProduction && err instanceof Error
        ? { debug: err.message }
        : {}),
    },
  });
}
