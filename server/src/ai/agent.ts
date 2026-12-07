import { createGoogleGenerativeAI } from '@ai-sdk/google';
import {
  generateText,
  stepCountIs,
  streamText,
  type ModelMessage,
} from 'ai';
import { getGeminiModelId, getGoogleApiKey } from '../utils/env.js';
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

function getGoogleModel() {
  const apiKey = getGoogleApiKey();
  const modelId = getGeminiModelId();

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
  const { model, modelId } = getGoogleModel();
  const tools = createNetopsTools(params.sessionId);

  const result = streamText({
    model,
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
          model: modelId,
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
  const { model, modelId } = getGoogleModel();
  const tools = createNetopsTools(params.sessionId);

  const result = await generateText({
    model,
    system: NETOPS_SYSTEM_PROMPT,
    messages: params.messages,
    tools,
    stopWhen: stepCountIs(6),
  });

  const toolInvocations = extractToolInvocationsFromSteps(result.steps);

  await recordAuditLog({
    customerId: null,
    sessionId: params.sessionId,
    eventType: 'diagnosis',
    summary: `AI Copilot menyelesaikan analisis (${toolInvocations.length} tool dipanggil).`,
    details: {
      model: modelId,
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
