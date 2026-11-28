import type { Response } from 'express';

export interface ApiResponsePayload<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

export function sendSuccess<T>(res: Response, data: T, statusCode = 200): Response {
  const payload: ApiResponsePayload<T> = { success: true, data };
  return res.status(statusCode).json(payload);
}

export function sendError(res: Response, error: string, statusCode = 400): Response {
  const payload: ApiResponsePayload<never> = { success: false, error };
  return res.status(statusCode).json(payload);
}

export class AppError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
  }
}
