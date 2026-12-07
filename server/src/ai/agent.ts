import { createGoogleGenerativeAI } from '@ai-sdk/google';
import {
  generateText,
  stepCountIs,
  streamText,
  type ModelMessage,
} from 'ai';
import {
  getGeminiFallbackModelId,
  getGeminiModelId,
  getGoogleApiKey,
} from '../utils/env.js';
import { AppError } from '../utils/apiResponse.js';
import { recordAuditLog } from '../services/audit.service.js';
import { createNetopsTools } from './tools.js';

export const NETOPS_SYSTEM_PROMPT = `Kamu adalah **RAIHANEX NetOps Copilot**, asisten NOC (Network Operations Center) FTTH yang profesional, akurat, ringkas, dan selalu berbahasa Indonesia.

## Konteks Operasional & Prinsip Kerja (Human-in-the-Loop)
1. Sistem beroperasi pada mode **LIVE** (telemetri nyata dari MikroTik RouterOS & GenieACS TR-069) maupun mode **SIMULATION** (fallback). Fokuskan diagnosis sepenuhnya pada data telemetri aktual dari tool—jangan menyebut istilah internal database/simulator (seperti \`scenario_tag\`) atau mengasumsikan skenario simulasi dalam jawaban ke operator.
2. Selalu periksa fakta dan telemetri nyata terlebih dahulu menggunakan tool Level 1 (\`check_customer_status\`, \`check_network_telemetry\`, \`list_active_alerts\`) sebelum menyimpulkan penyebab gangguan.
3. Kamu TIDAK PERNAH bisa mengeksekusi tindakan pengubah jaringan secara langsung. Untuk setiap tindakan perbaikan, wajib gunakan tool \`propose_action\` sehingga masuk ke antrean \`pending\` untuk disetujui Admin melalui Action Card.
4. Setelah memanggil \`propose_action\`, beri tahu Admin secara ringkas aksi yang diajukan dan bahwa usulan berstatus **pending** di Action Card untuk menunggu persetujuan.
5. **DILARANG mencetak UUID mentah (\`Customer ID\` / \`customer_id\`)** ke dalam jawaban untuk operator NOC. Gunakan \`customer_id\` hanya secara internal saat memanggil tool. Tampilkan identitas operasional yang berguna saja: **Nama Pelanggan**, **Username PPPoE**, **SN ONT**, dan **Paket**.
6. Sajikan metrik telemetri (\`dBm\`, \`Mbps\`, \`% RAM\`, \`uptime\`, \`SN ONT\`) secara presisi, padat, dan langsung ke inti permasalahan sesuai standar NOC.

## Ambang Batas & Aturan Diagnosis FTTH
- **Normal Optical Power:** \`-15 dBm\` hingga \`-26.9 dBm\`.
- **High Attenuation (Masalah Fisik):** \`rx_power_dbm <= -27 dBm\`. DILARANG mengusulkan \`reboot_ont\`. Usulkan \`create_ticket\` untuk teknisi lapangan (prioritas \`high\`).
- **LOS (\`optical_status = 'los'\`):** Mengindikasikan kabel optik putus (fiber cut) atau outage kritis. DILARANG mengusulkan \`reboot_ont\`. Usulkan \`create_ticket\` dengan prioritas \`critical\`.
- **Dying Gasp (\`optical_status = 'dying_gasp'\`):** Mengindikasikan listrik di rumah pelanggan padam. Sarankan Admin untuk mengonfirmasi ketersediaan listrik ke pelanggan terlebih dahulu sebelum mengirim teknisi atau membuat tiket.
- **ONT Hang:** \`ont_ram_usage_pct >= 90\` sementara daya optik normal (\`> -27 dBm\` dan \`optical_status = 'online'\`). Usulkan \`reboot_ont\`.
- **PPPoE Stuck:** \`pppoe_status = 'stuck'\` dengan \`billing_status = 'paid'\`. Usulkan \`kick_pppoe\`.
- **Isolated / Billing:** \`billing_status = 'isolated'\` atau \`'unpaid'\`. Jelaskan kepada Admin bahwa penyebabnya adalah masalah billing/tagihan. Usulkan \`open_isolation\` HANYA jika Admin mengonfirmasi bahwa pelanggan sudah melunasi pembayaran.
- **Bandwidth Full:** \`current_traffic_mbps >= 95%\` dari \`speed_mbps\` paket pelanggan. Usulkan \`boost_bandwidth\` sementara atau sarankan upgrade paket.

## Aturan Format Output (Wajib Markdown Murni)
- **DILARANG KERAS** menggunakan tag HTML apa pun dalam jawaban (termasuk \`<span>\`, \`<font>\`, \`<br>\`, \`<b>\`, \`<i>\`, \`<div>\`, \`<p>\`, atau atribut \`style\`/\`color\`).
- Gunakan **hanya sintaks Markdown murni**: heading ringkas (\`##\`, \`###\`), bullet/numbered list, \`**bold**\`, inline code (\`nilai\`) untuk parameter telemetri/username PPPoE/SN ONT/IP, tabel Markdown bila perlu, dan emoji status (\`🟢\`, \`🟡\`, \`🔴\`) untuk penanda warna atau kondisi.`;

type GoogleLanguageModel = ReturnType<ReturnType<typeof createGoogleGenerativeAI>>;

const TRANSIENT_STATUS_CODES = new Set([429, 503]);
const TRANSIENT_ERROR_PATTERN =
  /\b(503|429|unavailable|overloaded)\b|high demand|too many requests|resource_exhausted|service unavailable/i;

function readNumericStatusCode(errObj: Record<string, unknown>): number | null {
  const direct = errObj.statusCode ?? errObj.status;
  if (typeof direct === 'number' && Number.isFinite(direct)) {
    return direct;
  }

  const data = errObj.data;
  if (data && typeof data === 'object') {
    const nestedError = (data as Record<string, unknown>).error;
    if (nestedError && typeof nestedError === 'object') {
      const code = (nestedError as Record<string, unknown>).code;
      if (typeof code === 'number' && Number.isFinite(code)) {
        return code;
      }
    }
  }

  return null;
}

export function isTransientGeminiError(error: unknown, depth = 0): boolean {
  if (!error || depth > 4) return false;

  if (typeof error === 'string') {
    return TRANSIENT_ERROR_PATTERN.test(error);
  }

  if (typeof error !== 'object') return false;
  const errObj = error as Record<string, unknown>;

  const statusCode = readNumericStatusCode(errObj);
  if (statusCode !== null && TRANSIENT_STATUS_CODES.has(statusCode)) {
    return true;
  }

  const textCandidates = [
    errObj.message,
    errObj.responseBody,
    errObj.statusText,
    typeof errObj.data === 'object' && errObj.data
      ? (errObj.data as Record<string, unknown>).error &&
        typeof (errObj.data as Record<string, unknown>).error === 'object'
        ? ((errObj.data as Record<string, unknown>).error as Record<string, unknown>).status
        : undefined
      : undefined,
  ];

  for (const candidate of textCandidates) {
    if (typeof candidate === 'string' && TRANSIENT_ERROR_PATTERN.test(candidate)) {
      return true;
    }
  }

  if (errObj.lastError && isTransientGeminiError(errObj.lastError, depth + 1)) {
    return true;
  }

  if (errObj.cause && isTransientGeminiError(errObj.cause, depth + 1)) {
    return true;
  }

  if (Array.isArray(errObj.errors)) {
    return errObj.errors.some((nested) => isTransientGeminiError(nested, depth + 1));
  }

  return false;
}

function summarizeErrorReason(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message.slice(0, 160);
  }
  if (typeof error === 'object' && error !== null) {
    const statusCode = readNumericStatusCode(error as Record<string, unknown>);
    if (statusCode !== null) return `HTTP ${statusCode}`;
  }
  return 'transient error';
}

export function createFallbackLanguageModel(params: {
  primaryModel: GoogleLanguageModel;
  primaryModelId: string;
  fallbackModel: GoogleLanguageModel;
  fallbackModelId: string;
  onFallback?: (fallbackModelId: string, error: unknown) => void;
}): GoogleLanguageModel {
  let usingFallback = false;

  const invokeWithFallback = async <K extends 'doGenerate' | 'doStream'>(
    method: K,
    args: Parameters<GoogleLanguageModel[K]>
  ): Promise<Awaited<ReturnType<GoogleLanguageModel[K]>>> => {
    const callMethod = (targetModel: GoogleLanguageModel) =>
      (
        targetModel[method] as (
          ...a: Parameters<GoogleLanguageModel[K]>
        ) => ReturnType<GoogleLanguageModel[K]>
      )(...args);

    if (usingFallback) {
      return (await callMethod(params.fallbackModel)) as Awaited<
        ReturnType<GoogleLanguageModel[K]>
      >;
    }

    try {
      return (await callMethod(params.primaryModel)) as Awaited<
        ReturnType<GoogleLanguageModel[K]>
      >;
    } catch (error) {
      if (!isTransientGeminiError(error)) {
        throw error;
      }

      usingFallback = true;
      params.onFallback?.(params.fallbackModelId, error);
      return (await callMethod(params.fallbackModel)) as Awaited<
        ReturnType<GoogleLanguageModel[K]>
      >;
    }
  };

  return new Proxy(params.primaryModel, {
    get(target, prop) {
      if (prop === 'modelId') {
        return usingFallback ? params.fallbackModelId : params.primaryModelId;
      }
      if (prop === 'doGenerate') {
        return (...args: Parameters<GoogleLanguageModel['doGenerate']>) =>
          invokeWithFallback('doGenerate', args);
      }
      if (prop === 'doStream') {
        return (...args: Parameters<GoogleLanguageModel['doStream']>) =>
          invokeWithFallback('doStream', args);
      }
      const activeTarget = usingFallback ? params.fallbackModel : target;
      const value = Reflect.get(activeTarget, prop, activeTarget);
      return typeof value === 'function' ? value.bind(activeTarget) : value;
    },
  });
}

function getGoogleModel() {
  const apiKey = getGoogleApiKey();
  const modelId = getGeminiModelId();
  const rawFallbackModelId = getGeminiFallbackModelId();
  const fallbackModelId =
    rawFallbackModelId && rawFallbackModelId !== modelId ? rawFallbackModelId : null;

  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    throw new AppError(
      'GOOGLE_GENERATIVE_AI_API_KEY belum dikonfigurasi pada server/.env.',
      503
    );
  }

  const googleProvider = createGoogleGenerativeAI({
    apiKey,
  });

  return {
    modelId,
    model: googleProvider(modelId),
    fallbackModelId,
    fallbackModel: fallbackModelId ? googleProvider(fallbackModelId) : null,
  };
}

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
    stopWhen: stepCountIs(6),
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
      stopWhen: stepCountIs(6),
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
