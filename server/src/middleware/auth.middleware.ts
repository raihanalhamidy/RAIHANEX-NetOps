import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { verifyAccessToken, type AuthUser } from '../services/auth.service.js';
import type { UserRole } from '../types/domain.js';
import { AppError } from '../utils/apiResponse.js';

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

function extractBearerToken(authorizationHeader?: string): string | null {
  if (!authorizationHeader) return null;
  const match = authorizationHeader.match(/^Bearer\s+(\S+)$/i);
  return match?.[1]?.trim() || null;
}

export const requireAuth: RequestHandler = async (
  req: Request,
  _res: Response,
  next: NextFunction
) => {
  try {
    const token = extractBearerToken(req.headers.authorization);
    if (!token) {
      return next(
        new AppError('Autentikasi diperlukan. Sertakan header Authorization: Bearer <token>.', 401)
      );
    }

    const user = await verifyAccessToken(token);
    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
};

export function requireRole(...allowedRoles: UserRole[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError('Autentikasi diperlukan.', 401));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError('Akses ditolak. Role Anda tidak memiliki izin untuk aksi ini.', 403)
      );
    }

    return next();
  };
}
