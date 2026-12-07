import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ override: true });

const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash';

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(5000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL wajib diisi di .env'),
  GOOGLE_GENERATIVE_AI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().min(1).optional().default(DEFAULT_GEMINI_MODEL),
  GEMINI_FALLBACK_MODEL: z.string().optional().default(''),
  NETWORK_MODE: z.enum(['SIMULATION', 'LIVE']).default('SIMULATION'),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  MIKROTIK_HOST: z.string().optional().default(''),
  MIKROTIK_USER: z.string().optional().default(''),
  MIKROTIK_PASS: z.string().optional().default(''),
  GENIEACS_NBI_URL: z.string().optional().default(''),
  JWT_SECRET: z.string().optional().default(''),
  JWT_EXPIRES_IN: z.string().min(1).optional().default('12h'),
  DEFAULT_ADMIN_USERNAME: z.string().optional().default(''),
  DEFAULT_ADMIN_PASSWORD: z.string().optional().default(''),
  BILLING_AUTO_ISOLATE_ENABLED: z
    .string()
    .optional()
    .default('true')
    .transform((value) => {
      const normalized = value.trim().toLowerCase();
      return normalized !== 'false' && normalized !== '0' && normalized !== 'no';
    }),
  BILLING_AUTO_ISOLATE_INTERVAL_MS: z.coerce
    .number()
    .int()
    .positive()
    .default(15 * 60 * 1000),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Konfigurasi environment tidak valid:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

export function getGeminiModelId(): string {
  const value = process.env.GEMINI_MODEL?.trim();
  return value && value.length > 0 ? value : DEFAULT_GEMINI_MODEL;
}

export function getGeminiFallbackModelId(): string | null {
  const value = process.env.GEMINI_FALLBACK_MODEL?.trim();
  return value && value.length > 0 ? value : null;
}

export function getGoogleApiKey(): string {
  return process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim() ?? '';
}

export function getJwtSecret(): string {
  return process.env.JWT_SECRET?.trim() ?? '';
}

export function getJwtExpiresIn(): string {
  const value = process.env.JWT_EXPIRES_IN?.trim();
  return value && value.length > 0 ? value : '12h';
}
