import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { ZodError } from 'zod';
import { AppError, sendError } from '../utils/apiResponse.js';

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function notFoundHandler(req: Request, res: Response): Response {
  return sendError(res, `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan.`, 404);
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): Response {
  if (res.headersSent) {
    return res;
  }

  if (err instanceof ZodError) {
    const details = err.errors
      .map((issue) => `${issue.path.join('.') || 'body'}: ${issue.message}`)
      .join('; ');
    return sendError(res, `Validasi input gagal: ${details}`, 400);
  }

  if (err instanceof AppError) {
    return sendError(res, err.message, err.statusCode);
  }

  console.error('[ServerError]', err);
  const message =
    err instanceof Error ? err.message : 'Terjadi kesalahan internal pada server.';
  return sendError(res, message, 500);
}
