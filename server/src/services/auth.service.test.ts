import type { NextFunction, Request, Response } from 'express';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';
import { AppError } from '../utils/apiResponse.js';
import {
  hashPassword,
  signAccessToken,
  verifyAccessToken,
  verifyPassword,
  type AuthUser,
} from './auth.service.js';

function createMockReq(authorization?: string, user?: AuthUser): Request {
  return {
    headers: authorization ? { authorization } : {},
    user,
  } as unknown as Request;
}

describe('auth.service password hashing & JWT', () => {
  const originalJwtSecret = process.env.JWT_SECRET;
  const originalJwtExpiresIn = process.env.JWT_EXPIRES_IN;

  beforeEach(() => {
    process.env.JWT_SECRET = 'unit-test-super-secret-key-minimum-32-chars';
    process.env.JWT_EXPIRES_IN = '1h';
  });

  afterEach(() => {
    process.env.JWT_SECRET = originalJwtSecret;
    process.env.JWT_EXPIRES_IN = originalJwtExpiresIn;
  });

  it('menghasilkan hash scrypt unik dengan salt acak dan memverifikasi password secara akurat', () => {
    const hash1 = hashPassword('RahasiaNOC#2026');
    const hash2 = hashPassword('RahasiaNOC#2026');

    expect(hash1).toMatch(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
    expect(hash1).not.toBe(hash2);
    expect(verifyPassword('RahasiaNOC#2026', hash1)).toBe(true);
    expect(verifyPassword('RahasiaNOC#2026', hash2)).toBe(true);
    expect(verifyPassword('SalahPassword!', hash1)).toBe(false);
    expect(verifyPassword('RahasiaNOC#2026', 'invalid-hash-format')).toBe(false);
  });

  it('menandatangani dan memverifikasi JWT payload user dengan benar', async () => {
    const user: AuthUser = {
      id: '00000000-0000-0000-0000-000000000010',
      username: 'admin',
      name: 'Administrator NOC',
      role: 'admin',
    };

    const token = await signAccessToken(user);
    const verified = await verifyAccessToken(token);

    expect(verified).toEqual(user);
    await expect(verifyAccessToken(`${token}tampered`)).rejects.toMatchObject({
      statusCode: 401,
    });
  });
});

describe('auth.middleware requireAuth & requireRole', () => {
  const originalJwtSecret = process.env.JWT_SECRET;
  const originalJwtExpiresIn = process.env.JWT_EXPIRES_IN;

  beforeEach(() => {
    process.env.JWT_SECRET = 'unit-test-super-secret-key-minimum-32-chars';
    process.env.JWT_EXPIRES_IN = '1h';
  });

  afterEach(() => {
    process.env.JWT_SECRET = originalJwtSecret;
    process.env.JWT_EXPIRES_IN = originalJwtExpiresIn;
  });

  it('menolak request tanpa header Authorization dengan 401', async () => {
    const req = createMockReq();
    const next = vi.fn() as unknown as NextFunction;

    await requireAuth(req, {} as Response, next);

    const err = (next as unknown as ReturnType<typeof vi.fn>).mock.calls[0]?.[0];
    expect(err).toBeInstanceOf(AppError);
    expect((err as AppError).statusCode).toBe(401);
  });

  it('menolak request dengan token invalid dengan 401', async () => {
    const req = createMockReq('Bearer invalid.jwt.token');
    const next = vi.fn() as unknown as NextFunction;

    await requireAuth(req, {} as Response, next);

    const err = (next as unknown as ReturnType<typeof vi.fn>).mock.calls[0]?.[0];
    expect(err).toBeInstanceOf(AppError);
    expect((err as AppError).statusCode).toBe(401);
  });

  it('meloloskan token valid dan mengisi req.user, lalu menolak role operator pada route admin (403)', async () => {
    const operatorUser: AuthUser = {
      id: '00000000-0000-0000-0000-000000000020',
      username: 'operator1',
      name: 'Operator NOC',
      role: 'operator',
    };
    const token = await signAccessToken(operatorUser);

    const req = createMockReq(`Bearer ${token}`);
    const authNext = vi.fn() as unknown as NextFunction;
    await requireAuth(req, {} as Response, authNext);

    expect((authNext as unknown as ReturnType<typeof vi.fn>).mock.calls[0]?.[0]).toBeUndefined();
    expect(req.user).toEqual(operatorUser);

    const adminOnly = requireRole('admin');
    const roleNext = vi.fn() as unknown as NextFunction;
    adminOnly(req, {} as Response, roleNext);

    const roleErr = (roleNext as unknown as ReturnType<typeof vi.fn>).mock.calls[0]?.[0];
    expect(roleErr).toBeInstanceOf(AppError);
    expect((roleErr as AppError).statusCode).toBe(403);
  });

  it('meloloskan role admin pada route requireRole("admin")', async () => {
    const adminUser: AuthUser = {
      id: '00000000-0000-0000-0000-000000000030',
      username: 'admin',
      name: 'Administrator NOC',
      role: 'admin',
    };
    const token = await signAccessToken(adminUser);

    const req = createMockReq(`Bearer ${token}`);
    const authNext = vi.fn() as unknown as NextFunction;
    await requireAuth(req, {} as Response, authNext);
    expect(req.user).toEqual(adminUser);

    const adminOnly = requireRole('admin');
    const roleNext = vi.fn() as unknown as NextFunction;
    adminOnly(req, {} as Response, roleNext);

    expect((roleNext as unknown as ReturnType<typeof vi.fn>).mock.calls[0]?.[0]).toBeUndefined();
  });
});
