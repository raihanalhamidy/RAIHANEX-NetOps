# RAIHANEX NetOps — Project Specification (Single Source of Truth)

## 1. Ringkasan Proyek & Arsitektur
**RAIHANEX NetOps** adalah platform operasi jaringan FTTH (Fiber-to-the-Home) berbasis AI Copilot dengan mekanisme **Human-in-the-Loop (HITL)** untuk memantau telemetri pelanggan, mendiagnosis gangguan secara otomatis, dan mengusulkan tindakan perbaikan yang aman dengan persetujuan admin.

### Tech Stack
- **Monorepo:**
  - `/client`: React + Vite + TypeScript + Tailwind CSS + shadcn/ui + TanStack Query + Recharts + Sonner
  - `/server`: Node.js + Express + TypeScript + Drizzle ORM + Zod + Vercel AI SDK (`ai` + `@ai-sdk/google` dengan model Gemini)
- **Database:** Supabase PostgreSQL (diakses via Drizzle ORM menggunakan `DATABASE_URL` Session Pooler port `5432`).
- **Network Layer:** **Adapter Pattern** (`NETWORK_MODE=SIMULATION | LIVE`). Secara default menggunakan mode `SIMULATION` yang membaca/memperbarui tabel `network_states` di PostgreSQL.

---

## 2. Peta Struktur Folder

```text
RAIHANEX-NetOps/
├── client/
│   ├── .env
│   ├── .env.example
│   └── src/
│       ├── pages/          # 5 halaman utama (Dashboard, AI Copilot, Pelanggan & Simulasi, Tiket Gangguan, Audit Log AI)
│       ├── components/     # Komponen UI reusable & shadcn/ui
│       ├── hooks/          # Custom hooks & TanStack Query hooks
│       ├── lib/            # API client, utils, formatter
│       └── types/          # Definisi tipe TypeScript frontend
├── server/
│   ├── .env
│   ├── .env.example
│   └── src/
│       ├── routes/         # Express route definitions
│       ├── controllers/    # Request/response handlers dengan validasi Zod
│       ├── services/       # Business logic layer
│       ├── adapters/       # Network adapter (SIMULATION & LIVE)
│       ├── ai/
│       │   └── tools/      # Vercel AI SDK tool definitions (Level 1 & Level 2)
│       └── db/
│           └── schema/     # Drizzle ORM PostgreSQL schemas
└── docs/
    └── SPEC.md             # Blueprint & referensi utama proyek
```

---

## 3. Ringkasan 8 Tabel Database

| Tabel | Deskripsi |
|---|---|
| `packages` | Master paket layanan internet FTTH (nama paket, `speed_mbps`, harga). |
| `customers` | Data pelanggan FTTH, alamat, ID layanan/PPPoE, paket aktif, dan `billing_status` (`paid`, `unpaid`, `isolated`). |
| `network_states` | State telemetri jaringan real-time/simulasi per pelanggan (`rx_power_dbm`, `optical_status`, `pppoe_status`, `ont_ram_usage_pct`, `current_traffic_mbps`, `uptime_seconds`, `ont_sn`). |
| `ai_action_requests` | Antrean usulan aksi dari AI Copilot (`kick_pppoe`, `reboot_ont`, `open_isolation`, `boost_bandwidth`, `create_ticket`) dengan status `pending`, `approved`, `rejected`, atau `executed`. |
| `tickets` | Tiket gangguan lapangan (prioritas, status, deskripsi, relasi pelanggan) untuk teknisi. |
| `ai_audit_logs` | Log audit lengkap setiap diagnosis AI, pemanggilan tool, dan keputusan approval/rejection admin. |
| `chat_sessions` | Riwayat sesi percakapan dengan AI Copilot. |
| `chat_messages` | Pesan-pesan dalam setiap `chat_session` (user, assistant, tool calls/results). |

---

## 4. Kontrak API Utama

Seluruh respons API menggunakan format JSON konsisten: `{ success: boolean, data?: T, error?: string }`.

- **Dashboard & Alerts**
  - `GET /api/dashboard/summary` — Ringkasan KPI jaringan, status pelanggan, dan metrik agregat.
  - `GET /api/alerts` — Daftar alert gangguan aktif berdasarkan threshold telemetri.
- **Pelanggan & Simulator**
  - `GET /api/customers` — Daftar pelanggan beserta state jaringan terkini.
  - `POST /api/customers` — Tambah pelanggan baru.
  - `PATCH /api/customers/:id` — Perbarui data pelanggan.
  - `PATCH /api/simulator/:customerId/scenario` — Terapkan skenario simulasi gangguan FTTH pada pelanggan.
- **AI Copilot Chat**
  - `POST /api/chat` — Endpoint streaming percakapan AI Copilot (Vercel AI SDK).
  - `GET /api/chat/sessions` — Daftar riwayat sesi chat.
- **Human-in-the-Loop Actions**
  - `GET /api/actions` — Daftar permintaan aksi AI (`pending` / riwayat).
  - `POST /api/actions/:id/approve` — Menyetujui dan mengeksekusi aksi melalui Network Adapter.
  - `POST /api/actions/:id/reject` — Menolak usulan aksi AI dan mencatat alasan ke audit log.
- **Tiket Gangguan**
  - `GET /api/tickets` — Daftar tiket gangguan.
  - `POST /api/tickets` — Buat tiket gangguan baru.
  - `PATCH /api/tickets/:id` — Perbarui status/prioritas tiket.
- **Audit Log**
  - `GET /api/audit-logs` — Riwayat aktivitas diagnosis, tool call, dan approval AI.

---

## 5. Desain AI Copilot (Human-in-the-Loop)

### Aturan Tool Execution
- **Level 1 — Read-Only Tools (Auto-execute):**
  - `check_customer_status`
  - `check_network_telemetry`
  - `list_active_alerts`
- **Level 2 — Write/Action Tools (Wajib Approval Admin):**
  - `propose_action` (`kick_pppoe`, `reboot_ont`, `open_isolation`, `boost_bandwidth`, `create_ticket`).
  - **Larangan keras:** AI tidak boleh mengeksekusi aksi pengubah state jaringan secara langsung. Setiap `propose_action` wajib memasukkan record berstatus `pending` ke `ai_action_requests` dan menunggu persetujuan admin.
- Setiap diagnosis, pemanggilan tool, dan keputusan admin dicatat ke `ai_audit_logs`.

### Skenario Simulator FTTH
1. `normal`: Rx power `-15` s/d `-26.9 dBm`, PPPoE online, RAM normal.
2. `isolated`: `billing_status = 'isolated' | 'unpaid'` -> masalah billing; usulkan `open_isolation` hanya jika pembayaran terkonfirmasi.
3. `pppoe_stuck`: `pppoe_status = 'stuck'` dengan `billing_status = 'paid'` -> usulkan `kick_pppoe`.
4. `ont_hang`: `ont_ram_usage_pct >= 90` dengan daya optik normal -> usulkan `reboot_ont`.
5. `high_attenuation`: `rx_power_dbm <= -27 dBm` -> masalah fisik; DILARANG mengusulkan `reboot_ont`, usulkan `create_ticket`.
6. `los`: `optical_status = 'los'` -> indikasi fiber cut/outage kritis -> usulkan `create_ticket` prioritas `critical`.
7. `dying_gasp`: `optical_status = 'dying_gasp'` -> indikasi listrik pelanggan padam -> sarankan konfirmasi listrik sebelum dispatch teknisi.
8. `bandwidth_full`: `current_traffic_mbps >= 95%` dari `speed_mbps` -> usulkan `boost_bandwidth` sementara atau saran upgrade paket.

---

## 6. Standar UI/UX Modern
- **Navigasi Sidebar (5 Halaman):**
  1. Dashboard
  2. AI Copilot
  3. Pelanggan & Simulasi
  4. Tiket Gangguan
  5. Audit Log AI
- **Tema:** Dark mode default (`slate-950` background, `slate-900` cards/surfaces, `slate-800` crisp borders).
- **Tipografi:**
  - `Inter` / `Geist` untuk teks UI.
  - Wajib `JetBrains Mono` (`font-mono tabular-nums`) untuk seluruh angka telemetri (`dBm`, `Mbps`, `uptime`, `SN ONT`).
- **Color Coding Status:**
  - `emerald-500` — Normal / Online
  - `amber-500` — Warning / Isolir / Bandwidth penuh
  - `rose-500` — Kritis / LOS / Redaman tinggi
  - `sky-500` — Aksi AI / Copilot
- **Feedback & Loading:** Wajib menggunakan skeleton loader untuk loading state dan toast notification (`sonner`) di pojok kanan atas.
- **Bahasa:** Bahasa Indonesia untuk seluruh label UI dan respons AI Copilot.
