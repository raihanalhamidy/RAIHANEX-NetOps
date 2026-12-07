---
trigger: always_on
---

# RAIHANEX NetOps — Workspace Rules

## Architecture & Tech Stack
- Monorepo structure: `/client` (React + Vite + TypeScript + Tailwind CSS + shadcn/ui + TanStack Query + Recharts + Sonner) and `/server` (Node.js + Express + TypeScript + Drizzle ORM + Zod + Vercel AI SDK).
- Database: Supabase PostgreSQL, accessed via Drizzle ORM (`DATABASE_URL`). ALWAYS use the **`supabase-netops`** MCP server (NEVER `supabase`, which points to a different project) when inspecting or migrating schema in this workspace.
- AI Engine: Vercel AI SDK (`ai` + `@ai-sdk/google` using Gemini model) with strict Zod schemas for tool calling.
- Network Layer: Implement Adapter Pattern (`NETWORK_MODE=SIMULATION | LIVE`). Default to `SIMULATION` reading/updating `network_states` table in PostgreSQL.

## FTTH Domain & Diagnostic Thresholds
- **Normal Optical Power:** `-15 dBm` to `-26.9 dBm`.
- **High Attenuation (Physical Issue):** `rx_power_dbm <= -27 dBm` -> DO NOT propose `reboot_ont`; propose `create_ticket` for field technician.
- **LOS (`optical_status = 'los'`):** Indicates fiber cut/critical outage -> propose `create_ticket` with `critical` priority.
- **Dying Gasp (`optical_status = 'dying_gasp'`):** Indicates customer power outage -> advise admin to confirm electricity with customer before dispatching a technician.
- **ONT Hang:** `ont_ram_usage_pct >= 90` while optical power is normal -> propose `reboot_ont`.
- **PPPoE Stuck:** `pppoe_status = 'stuck'` with `billing_status = 'paid'` -> propose `kick_pppoe`.
- **Isolated:** `billing_status = 'isolated'` or `'unpaid'` -> inform admin it is a billing issue; propose `open_isolation` only if payment is confirmed.
- **Bandwidth Full:** `current_traffic_mbps >= 95%` of package `speed_mbps` -> propose `boost_bandwidth` temporarily or suggest package upgrade.

## Human-in-the-Loop (HITL) AI Rules
- **Level 1 (Read-Only Tools — Auto-execute):** `check_customer_status`, `check_network_telemetry`, `list_active_alerts`.
- **Level 2 (Write/Action Tools — Require Admin Approval):** `propose_action` (types: `kick_pppoe`, `reboot_ont`, `open_isolation`, `boost_bandwidth`, `create_ticket`). NEVER execute state-changing network actions directly from an LLM tool call; always insert a `pending` record into `ai_action_requests` and wait for admin approval via API.
- Log every AI diagnosis, tool call, and approval decision into `ai_audit_logs`.

## Coding Standards & Security
- Strict TypeScript across `/client` and `/server`; avoid `any`.
- Modularitas & Ukuran File: wajib modular per domain, jaga ukuran file tetap ramping (pecah menjadi sub-modul jika >300–350 baris untuk logic/UI), serta pisahkan UI–hook–config.
- Error Handling: gunakan `AppError` (atau turunannya) dengan HTTP status code, error code terstruktur, dan pesan yang jelas tanpa over-engineering.
- Validate all Express API inputs with Zod and return consistent JSON responses (`{ success: boolean, data?: T, error?: string }`).
- NEVER hardcode credentials, `DATABASE_URL`, or AI API keys; always load from `.env` and keep `.env.example` updated.
- Run `npm run typecheck` or `npx tsc --noEmit` to verify there are no TypeScript errors after major edits.

## UI/UX Standards
- Dark mode by default (`slate-950` background, `slate-900` cards/surfaces, crisp border `slate-800`, accent colors for status badges).
- Keep interfaces clean and uncluttered—avoid verbose instructional paragraphs or redundant helper text.
- Use top-right toast notifications (`sonner`) for all action feedback.
- Use Indonesian language for UI labels and AI Copilot responses.

## Workflow & Git Discipline
- Strict Scope: dilarang ubah file di luar tugas yang diminta.
- Wajib cek `git diff --stat`, `typecheck`, dan `build` sebelum commit.
- Kerja di branch terpisah (`fix/...` atau `feat/...`), jangan langsung commit ke `main`.
- Untuk perubahan besar (>3 file), tampilkan daftar file yang akan diubah dulu sebelum edit.
