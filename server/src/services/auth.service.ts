import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { SignJWT, jwtVerify } from 'jose';
import { db } from '../db/index.js';
import { users } from '../db/schema.js';
import { USER_ROLES, type UserRole } from '../types/domain.js';
import { AppError } from '../utils/apiResponse.js';
import { getJwtExpiresIn, getJwtSecret } from '../utils/env.js';

const SCRYPT_KEY_LENGTH = 64;
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1 } as const;
const JWT_ISSUER = 'raihanex-netops';

export interface AuthUser {
  id: string;
  username: string;
  name: string;
  role: UserRole;
}

export function hashPassword(password: string): string {
  if (!password || password.length < 1) {
    throw new AppError('Password tidak boleh kosong.', 400);
  }

  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, SCRYPT_KEY_LENGTH, SCRYPT_OPTIONS).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!password || !storedHash) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;

  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  try {
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (expectedBuf.length !== SCRYPT_KEY_LENGTH) return false;

    const derivedBuf = scryptSync(password, salt, SCRYPT_KEY_LENGTH, SCRYPT_OPTIONS);
    if (derivedBuf.length !== expectedBuf.length) return false;

    return timingSafeEqual(derivedBuf, expectedBuf);
  } catch {
    return false;
  }
}

function getEncodedJwtSecret(): Uint8Array {
  const secret = getJwtSecret();
  if (!secret || secret.length < 16) {
    throw new AppError('JWT_SECRET belum dikonfigurasi dengan benar pada server/.env.', 503);
  }
  return new TextEncoder().encode(secret);
}

function isValidRole(value: unknown): value is UserRole {
  return typeof value === 'string' && (USER_ROLES as readonly string[]).includes(value);
}

export async function signAccessToken(user: AuthUser): Promise<string> {
  const secretKey = getEncodedJwtSecret();
  return new SignJWT({
    username: user.username,
    name: user.name,
    role: user.role,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.id)
    .setIssuer(JWT_ISSUER)
    .setIssuedAt()
    .setExpirationTime(getJwtExpiresIn())
    .sign(secretKey);
}

export async function verifyAccessToken(token: string): Promise<AuthUser> {
  const secretKey = getEncodedJwtSecret();

  try {
    const { payload } = await jwtVerify(token, secretKey, {
      issuer: JWT_ISSUER,
      algorithms: ['HS256'],
    });

    const id = typeof payload.sub === 'string' ? payload.sub : '';
    const username = typeof payload.username === 'string' ? payload.username : '';
    const name = typeof payload.name === 'string' ? payload.name : '';
    const role = payload.role;

    if (!id || !username || !name || !isValidRole(role)) {
      throw new AppError('Payload token autentikasi tidak valid.', 401);
    }

    return { id, username, name, role };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError('Token autentikasi tidak valid atau sudah kedaluwarsa.', 401);
  }
}

export async function loginWithCredentials(
  usernameInput: string,
  password: string
): Promise<{ token: string; user: AuthUser }> {
  const normalizedUsername = usernameInput.trim().toLowerCase();

  const rows = await db
    .select()
    .from(users)
    .where(eq(users.username, normalizedUsername))
    .limit(1);

  if (rows.length === 0) {
    throw new AppError('Username atau password salah.', 401);
  }

  const row = rows[0];
  if (!row.isActive) {
    throw new AppError('Akun pengguna sedang dinonaktifkan.', 403);
  }

  if (!verifyPassword(password, row.passwordHash)) {
    throw new AppError('Username atau password salah.', 401);
  }

  if (!isValidRole(row.role)) {
    throw new AppError('Role akun tidak valid.', 403);
  }

  const user: AuthUser = {
    id: row.id,
    username: row.username,
    name: row.name,
    role: row.role,
  };

  const token = await signAccessToken(user);
  return { token, user };
}

export async function getActiveUserById(userId: string): Promise<AuthUser> {
  const rows = await db
    .select({
      id: users.id,
      username: users.username,
      name: users.name,
      role: users.role,
      isActive: users.isActive,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (rows.length === 0 || !rows[0].isActive) {
    throw new AppError('Sesi pengguna tidak valid atau akun telah dinonaktifkan.', 401);
  }

  const row = rows[0];
  if (!isValidRole(row.role)) {
    throw new AppError('Role akun tidak valid.', 403);
  }

  return {
    id: row.id,
    username: row.username,
    name: row.name,
    role: row.role,
  };
}
