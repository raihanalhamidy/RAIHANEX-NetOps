import { pipeUIMessageStreamToResponse, toUIMessageStream, type ModelMessage } from 'ai';
import { asc, eq } from 'drizzle-orm';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { createNetopsStream, runNetopsGenerate } from '../ai/agent.js';
import { db } from '../db/index.js';
import { aiActionRequests, chatMessages, customers } from '../db/schema.js';
import {
  createChatSession,
  deleteChatSession,
  ensureChatSession,
  getChatSessionMessages,
  listChatSessions,
  saveChatMessage,
  updateSessionTitleIfDefault,
} from '../services/chat.service.js';
import { AppError, sendSuccess } from '../utils/apiResponse.js';

const sessionParamSchema = z.object({
  id: z.string().uuid('ID sesi harus berupa UUID'),
});

const createSessionBodySchema = z
  .object({
    title: z.string().trim().max(120).optional(),
  })
  .optional()
  .default({});

const incomingPartSchema = z
  .object({
    type: z.string(),
    text: z.string().optional(),
  })
  .passthrough();

const incomingMessageSchema = z
  .object({
    role: z.enum(['user', 'assistant', 'system', 'tool']),
    content: z.string().optional(),
    parts: z.array(incomingPartSchema).optional(),
  })
  .passthrough();

const chatBodySchema = z.object({
  sessionId: z.string().uuid('sessionId harus berupa UUID').optional(),
  message: z.string().trim().min(1).optional(),
  messages: z.array(incomingMessageSchema).optional(),
  stream: z.boolean().optional().default(true),
});

function extractTextFromIncoming(msg: z.infer<typeof incomingMessageSchema>): string {
  if (typeof msg.content === 'string' && msg.content.trim().length > 0) {
    return msg.content.trim();
  }
  if (Array.isArray(msg.parts)) {
    return msg.parts
      .filter((p) => p.type === 'text' && typeof p.text === 'string')
      .map((p) => p.text ?? '')
      .join('')
      .trim();
  }
  return '';
}

export async function getSessions(_req: Request, res: Response) {
  const data = await listChatSessions();
  return sendSuccess(res, data);
}

export async function postSession(req: Request, res: Response) {
  const body = createSessionBodySchema.parse(req.body ?? {});
  const data = await createChatSession(body.title);
  return sendSuccess(res, data, 201);
}

export async function getSessionMessages(req: Request, res: Response) {
  const { id } = sessionParamSchema.parse(req.params);
  const data = await getChatSessionMessages(id);
  return sendSuccess(res, data);
}

export async function removeSession(req: Request, res: Response) {
  const { id } = sessionParamSchema.parse(req.params);
  const data = await deleteChatSession(id);
  return sendSuccess(res, data);
}

export async function postChat(req: Request, res: Response) {
  const body = chatBodySchema.parse(req.body);

  let latestUserPrompt = body.message ?? '';
  if (!latestUserPrompt && body.messages && body.messages.length > 0) {
    const lastUser = [...body.messages].reverse().find((m) => m.role === 'user');
    if (lastUser) {
      latestUserPrompt = extractTextFromIncoming(lastUser);
    }
  }

  if (!latestUserPrompt) {
    throw new AppError('Pesan user wajib diisi (message atau messages).', 400);
  }

  const session = await ensureChatSession(body.sessionId, latestUserPrompt);
  await updateSessionTitleIfDefault(session.id, latestUserPrompt);

  await saveChatMessage({
    sessionId: session.id,
    role: 'user',
    content: latestUserPrompt,
  });

  const storedMessages = await db
    .select()
    .from(chatMessages)
    .where(eq(chatMessages.sessionId, session.id))
    .orderBy(asc(chatMessages.createdAt));

  const modelMessages: ModelMessage[] = storedMessages
    .filter((m) => (m.role === 'user' || m.role === 'assistant') && m.content.trim().length > 0)
    .map((m) => ({
      role: m.role as 'user' | 'assistant',
      content: m.content,
    }));

  if (!body.stream) {
    const generated = await runNetopsGenerate({
      sessionId: session.id,
      messages: modelMessages,
    });

    const savedAssistant = await saveChatMessage({
      sessionId: session.id,
      role: 'assistant',
      content: generated.text,
      toolInvocations: generated.toolInvocations,
    });

    const actionRequests = await db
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
      .where(eq(aiActionRequests.sessionId, session.id))
      .orderBy(asc(aiActionRequests.createdAt));

    return sendSuccess(res, {
      sessionId: session.id,
      message: savedAssistant,
      toolInvocations: generated.toolInvocations,
      actionRequests: actionRequests.map((item) => ({
        ...item.action,
        customer: item.customer,
      })),
    });
  }

  const { result, tools } = await createNetopsStream({
    sessionId: session.id,
    messages: modelMessages,
    onCompleted: async ({ text, toolInvocations }) => {
      await saveChatMessage({
        sessionId: session.id,
        role: 'assistant',
        content: text,
        toolInvocations,
      });
    },
  });

  res.setHeader('X-Session-Id', session.id);

  const uiStream = toUIMessageStream({
    stream: result.stream,
    tools,
    onError: (err) =>
      err instanceof Error ? err.message : 'Terjadi kesalahan saat memproses respon AI Copilot.',
  });

  await pipeUIMessageStreamToResponse({
    response: res,
    stream: uiStream,
  });

  return undefined;
}
