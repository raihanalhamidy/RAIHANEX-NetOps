import {
  generateText,
  stepCountIs,
  streamText,
  type ModelMessage,
} from 'ai';
import { recordAuditLog } from '../services/audit.service.js';
import {
  createFallbackLanguageModel,
  getGoogleModel,
  isTransientGeminiError,
  summarizeErrorReason,
  type GoogleLanguageModel,
} from './model-fallback.js';
import { NETOPS_SYSTEM_PROMPT } from './system-prompt.js';
import { createNetopsTools } from './tools.js';

export { createFallbackLanguageModel, isTransientGeminiError, NETOPS_SYSTEM_PROMPT };

export interface SerializedToolInvocation {
  toolCallId: string;
  toolName: string;
  input: unknown;
  output: unknown;
}

export function extractToolInvocationsFromSteps(
  steps: ReadonlyArray<{
    toolCalls?: ReadonlyArray<{ toolCallId: string; toolName: string; input: unknown }>;
    toolResults?: ReadonlyArray<{ toolCallId: string; toolName: string; output: unknown }>;
  }>
): SerializedToolInvocation[] {
  const resultMap = new Map<string, unknown>();
  const invocations: SerializedToolInvocation[] = [];

  for (const step of steps) {
    for (const tr of step.toolResults ?? []) {
      resultMap.set(tr.toolCallId, tr.output);
    }
  }

  for (const step of steps) {
    for (const tc of step.toolCalls ?? []) {
      invocations.push({
        toolCallId: tc.toolCallId,
        toolName: tc.toolName,
        input: tc.input,
        output: resultMap.get(tc.toolCallId) ?? null,
      });
    }
  }

  return invocations;
}

export async function createNetopsStream(params: {
  sessionId: string;
  messages: ModelMessage[];
  onCompleted: (result: {
    text: string;
    toolInvocations: SerializedToolInvocation[];
  }) => Promise<void>;
}) {
  const { model, modelId, fallbackModel, fallbackModelId } = getGoogleModel();
  const tools = createNetopsTools(params.sessionId);

  let activeModelId = modelId;
  const activeModel =
    fallbackModel && fallbackModelId
      ? createFallbackLanguageModel({
          primaryModel: model,
          primaryModelId: modelId,
          fallbackModel,
          fallbackModelId,
          onFallback: (nextModelId, error) => {
            activeModelId = nextModelId;
            console.warn(
              `[AI Copilot] Model "${modelId}" gagal sementara (${summarizeErrorReason(error)}). Fallback ke "${nextModelId}".`
            );
          },
        })
      : model;

  const result = streamText({
    model: activeModel,
    system: NETOPS_SYSTEM_PROMPT,
    messages: params.messages,
    tools,
    stopWhen: stepCountIs(8),
    onEnd: async (event) => {
      const toolInvocations = extractToolInvocationsFromSteps(event.steps);

      await recordAuditLog({
        customerId: null,
        sessionId: params.sessionId,
        eventType: 'diagnosis',
        summary: `AI Copilot menyelesaikan analisis (${toolInvocations.length} tool dipanggil).`,
        details: {
          model: activeModelId,
          stepCount: event.steps.length,
          toolsUsed: toolInvocations.map((t) => t.toolName),
          usage: event.usage,
        },
      });

      await params.onCompleted({
        text: event.text,
        toolInvocations,
      });
    },
  });

  return { result, tools };
}

export async function runNetopsGenerate(params: {
  sessionId: string;
  messages: ModelMessage[];
}) {
  const { model, modelId, fallbackModel, fallbackModelId } = getGoogleModel();
  const tools = createNetopsTools(params.sessionId);

  const executeGenerate = (targetModel: GoogleLanguageModel, maxRetries?: number) =>
    generateText({
      model: targetModel,
      system: NETOPS_SYSTEM_PROMPT,
      messages: params.messages,
      tools,
      stopWhen: stepCountIs(8),
      ...(maxRetries !== undefined ? { maxRetries } : {}),
    });

  let activeModelId = modelId;
  const result = await (async () => {
    try {
      return await executeGenerate(model, fallbackModel ? 0 : undefined);
    } catch (error) {
      if (!fallbackModel || !fallbackModelId || !isTransientGeminiError(error)) {
        throw error;
      }

      console.warn(
        `[AI Copilot] Model "${modelId}" gagal sementara (${summarizeErrorReason(error)}). Fallback ke "${fallbackModelId}".`
      );
      activeModelId = fallbackModelId;
      return executeGenerate(fallbackModel);
    }
  })();

  const toolInvocations = extractToolInvocationsFromSteps(result.steps);

  await recordAuditLog({
    customerId: null,
    sessionId: params.sessionId,
    eventType: 'diagnosis',
    summary: `AI Copilot menyelesaikan analisis (${toolInvocations.length} tool dipanggil).`,
    details: {
      model: activeModelId,
      stepCount: result.steps.length,
      toolsUsed: toolInvocations.map((t) => t.toolName),
      usage: result.usage,
    },
  });

  return {
    text: result.text,
    toolInvocations,
  };
}
