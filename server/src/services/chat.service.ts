import { asc, desc, eq } from 'drizzle-orm';
import { db } from '../db/index.js';
import { aiActionRequests, chatMessages, chatSessions, customers } from '../db/schema.js';
import type { ChatRole } from '../types/domain.js';
import { AppError } from '../utils/apiResponse.js';

export async function listChatSessions() {
  return db.select().from(chatSessions).orderBy(desc(chatSessions.updatedAt));
}

export async function createChatSession(title = 'Sesi Diagnosa Baru') {
  const [session] = await db
    .insert(chatSessions)
    .values({
      title: title.trim() || 'Sesi Diagnosa Baru',
    })
    .returning();

  return session;
}

export async function ensureChatSession(sessionId?: string, firstPrompt?: string) {
  if (sessionId) {
    const existing = await db
      .select()
      .from(chatSessions)
      .where(eq(chatSessions.id, sessionId))
      .limit(1);

    if (existing.length === 0) {
      throw new AppError('Sesi chat tidak ditemukan.', 404);
    }
    return existing[0];
  }

  const autoTitle =
    firstPrompt && firstPrompt.trim().length > 0
      ? firstPrompt.trim().slice(0, 60) + (firstPrompt.trim().length > 60 ? '...' : '')
      : 'Sesi Diagnosa Baru';

  return createChatSession(autoTitle);
}

export async function getChatSessionMessages(sessionId: string) {
  const session = await db
    .select()
    .from(chatSessions)
    .where(eq(chatSessions.id, sessionId))
    .limit(1);

  if (session.length === 0) {
    throw new AppError('Sesi chat tidak ditemukan.', 404);
  }

  const [messages, actionRequests] = await Promise.all([
    db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.sessionId, sessionId))
      .orderBy(asc(chatMessages.createdAt)),
    db
      .select({
        action: aiActionRequests,
        customer: {
          id: customers.id,
          fullName: customers.fullName,
          pppoeUsername: customers.pppoeUsername,
          ontSn: customers.ontSn,
        },
      })
      .from(aiActionRequests)
      .innerJoin(customers, eq(aiActionRequests.customerId, customers.id))
      .where(eq(aiActionRequests.sessionId, sessionId))
      .orderBy(asc(aiActionRequests.createdAt)),
  ]);

  return {
    session: session[0],
    messages,
    actionRequests: actionRequests.map((item) => ({
      ...item.action,
      customer: item.customer,
    })),
  };
}

export async function saveChatMessage(params: {
  sessionId: string;
  role: ChatRole;
  content: string;
  toolInvocations?: unknown[] | null;
}) {
  const [saved] = await db
    .insert(chatMessages)
    .values({
      sessionId: params.sessionId,
      role: params.role,
      content: params.content,
      toolInvocations: params.toolInvocations ?? null,
    })
    .returning();

  await db
    .update(chatSessions)
    .set({ updatedAt: new Date() })
    .where(eq(chatSessions.id, params.sessionId));

  return saved;
}

export async function updateSessionTitleIfDefault(sessionId: string, promptText: string) {
  const existing = await db
    .select()
    .from(chatSessions)
    .where(eq(chatSessions.id, sessionId))
    .limit(1);

  if (existing.length > 0 && existing[0].title === 'Sesi Diagnosa Baru' && promptText.trim()) {
    const newTitle =
      promptText.trim().slice(0, 60) + (promptText.trim().length > 60 ? '...' : '');
    await db
      .update(chatSessions)
      .set({ title: newTitle, updatedAt: new Date() })
      .where(eq(chatSessions.id, sessionId));
  }
}

export async function deleteChatSession(sessionId: string) {
  const deleted = await db
    .delete(chatSessions)
    .where(eq(chatSessions.id, sessionId))
    .returning();

  if (deleted.length === 0) {
    throw new AppError('Sesi chat tidak ditemukan.', 404);
  }

  return deleted[0];
}
