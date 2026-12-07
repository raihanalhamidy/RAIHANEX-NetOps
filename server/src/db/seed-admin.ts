import { eq } from 'drizzle-orm';
import { db } from './index.js';
import { users } from './schema.js';
import { hashPassword } from '../services/auth.service.js';
import '../utils/env.js';

const DEV_FALLBACK_USERNAME = 'admin';
const DEV_FALLBACK_PASSWORD = 'NetOpsAdmin#2026';

async function seedDefaultAdmin() {
  const username = (process.env.DEFAULT_ADMIN_USERNAME?.trim() || DEV_FALLBACK_USERNAME).toLowerCase();
  const envPassword = process.env.DEFAULT_ADMIN_PASSWORD?.trim();
  const password = envPassword || DEV_FALLBACK_PASSWORD;

  if (!envPassword) {
    console.warn(
      '[seed:admin] DEFAULT_ADMIN_PASSWORD tidak diset di .env, menggunakan fallback khusus pengembangan lokal.'
    );
  }

  const existing = await db
    .select({ id: users.id, username: users.username, role: users.role })
    .from(users)
    .where(eq(users.username, username))
    .limit(1);

  if (existing.length > 0) {
    console.log(
      `[seed:admin] Akun '${existing[0].username}' (role: ${existing[0].role}) sudah ada di database. Tidak ada perubahan.`
    );
    return;
  }

  const passwordHash = hashPassword(password);
  const [created] = await db
    .insert(users)
    .values({
      username,
      name: 'Administrator NOC',
      passwordHash,
      role: 'admin',
      isActive: true,
    })
    .returning({
      id: users.id,
      username: users.username,
      name: users.name,
      role: users.role,
    });

  console.log(
    `[seed:admin] Akun admin awal berhasil dibuat: username='${created.username}', role='${created.role}', id='${created.id}'.`
  );
}

seedDefaultAdmin()
  .then(() => {
    process.exit(0);
  })
  .catch((error) => {
    console.error('[seed:admin] Gagal membuat akun admin awal:', error);
    process.exit(1);
  });
