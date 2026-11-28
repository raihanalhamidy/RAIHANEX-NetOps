import 'dotenv/config';
import { z } from 'zod';

const DEFAULT_GEMINI_MODEL = 'gemini-3.6-flash';

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(5000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL wajib diisi di .env'),
  GOOGLE_GENERATIVE_AI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().min(1).optional().default(DEFAULT_GEMINI_MODEL),
  NETWORK_MODE: z.enum(['SIMULATION', 'LIVE']).default('SIMULATION'),
  CLIENT_URL: z.string().default('http://localhost:5173'),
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

export function getGoogleApiKey(): string {
  return process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim() ?? '';
}
