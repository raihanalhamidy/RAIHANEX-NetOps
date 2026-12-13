# RAIHANEX NetOps — Standar Desain & Arsitektur UI NOC

Dokumen ini menjadi acuan baku untuk seluruh komponen, halaman, dan fitur baru pada frontend RAIHANEX NetOps (`/client`).

---

## 1. Palet Warna & Surface (Obsidian Crimson Glass)

Aplikasi menggunakan tema gelap (*dark-first*) **Obsidian Crimson Glass** berdensitas tinggi dengan arsitektur permukaan 3 lapis:

| Lapisan | Token / Utilitas | Penggunaan |
| :--- | :--- | :--- |
| **Canvas** | `bg-canvas` (`#090709`) | Latar penuh `body` dengan maks. 2 ambient glow merah gelap statis (`background-attachment: fixed`). |
| **Smoked Glass** | `.glass-panel`, `.glass-panel-strong` | Permukaan semi-transparan (`backdrop-filter: blur(14px)` / `18px`, border `rgba(255, 255, 255, 0.08)`). Khusus sidebar (`AppShell`), modal/drawer (`Dialog`), kartu KPI/highlight (`SurfaceCard variant="glass"`), dan chat composer. **Dilarang *nested blur*.** Mendukung fallback solid otomatis pada `prefers-reduced-transparency: reduce`. |
| **Data Solid** | `.surface-solid`, `bg-surface` (`#120e11`) | Permukaan obsidian pekat tanpa blur (`rgba(18, 14, 17, 0.94)`). **Wajib** untuk tabel padat, grafik, daftar log, dan ruang baca chat agar rendering tetap 60 FPS. |

### Pemisahan Brand Accent vs Warna Semantik Status

- **Brand Accent (Deep Crimson):** `bg-accent` (`#c81e2b`), `hover:bg-accent-hover` (`#dc2626`), teks/ikon `text-accent-soft` (`#f87171`), dan ring fokus `outline-accent-soft`. Khusus kontrol interaktif: CTA utama, navigasi aktif, dan badge pending.

| Status | Warna | Penggunaan |
| :--- | :--- | :--- |
| Sehat / Live / Online | `emerald` | `ONLINE`, `OK`, `LUNAS`, koneksi `LIVE`, service sehat |
| Peringatan / Elevated | `amber` | `WARN`, RAM `70–84%`, `STUCK`, `BW FULL`, `DYING GASP`, mode simulasi |
| Kritis / Gangguan | `rose` | `LOS`, `HIGH RX` (`<= -27 dBm`), RAM `>= 85%` (`HANG`), `CRITICAL`, service mati (translucent tint `rose-500/12`–`15`, terpisah dari CTA solid crimson) |
| Isolir Billing | `violet` | `ISOLIR` (pembatasan profil billing) |
| Offline / Netral | `zinc` / `slate` | `OFFLINE`, status sekunder, histori selesai |

---

## 2. Tipografi & Penataan Angka

- **Data Teknis Wajib Monospace:** Seluruh nilai IP address, SN ONT, Rx Power (`dBm`), penggunaan RAM (`%`), throughput (`Mbps`), uptime, timestamp, latensi (`ms`), dan ID tiket/aksi **WAJIB** memakai kelas `font-mono tabular-nums` agar kolom sejajar saat nilai berubah.
- **Kepadatan Informasi:** Hindari ruang kosong berlebih dan font deskripsi terlalu besar di dalam tabel atau kartu status.

---

## 3. Copywriting "Teksless", Anti-Badge-Bloat & Lokalisasi

- **Teksless Standar NOC:** Utamakan angka, ikon, dan label pendek di atas paragraf instruksi; dilarang mengulang informasi yang sudah jelas di badge/metrik.
- **Anti-Badge-Bloat:**
  - Maksimal **1 status pill** per baris tabel.
  - Dilarang membungkus metadata biasa (paket, metode bayar, tanggal) menjadi badge.
  - Dilarang memasang badge dekoratif di header.
  - Label tombol maksimal **1–2 kata** (aksi tabel gunakan ikon + tooltip).
- **Kamus `locales` (ID/EN Ready):** Seluruh teks UI wajib lewat kamus `locales` (tanpa hardcode string UI) dengan default istilah Indo-Teknis NOC:
  - Status Perangkat/Sesi: `ONLINE`, `OFFLINE`, `LOS`, `HIGH RX`, `HANG`, `OK`, `WARN`, `STUCK`, `BW FULL`.
  - Billing: `Tagihan`, `LUNAS`, `BELUM BAYAR`, `TELAT`, `ISOLIR`, `BATAL`.

---

## 4. Standar Tabel Operasional

- **Anti-Horizontal Scroll pada Desktop (`>= 1280px`):** Kolom tabel harus dirancang ringkas (gabungkan informasi sekunder di sub-baris sel) agar tidak memicu horizontal scroll pada resolusi desktop standar.
- **Padding Compact:** Gunakan `px-3 py-2.5` pada sel tabel untuk menampilkan lebih banyak baris pelanggan tanpa melelahkan mata.
- **Aksi Baris Berbasis Ikon:** Tombol aksi pada baris tabel menggunakan `IconActionButton` (`h-8 w-8`) dengan tooltip saat hover/fokus, bukan tombol teks panjang.

---

## 5. Arsitektur Folder Frontend (`client/src/`)

| Direktori | Tanggung Jawab |
| :--- | :--- |
| `client/src/config/` | Konstanta domain, threshold FTTH, formatter, dan mapping warna/label (*single source of truth*). |
| `client/src/components/ui/` | Komponen antarmuka generik (`SurfaceCard`, `PageHeader`, `IconActionButton`, `EmptyState`, `Button`, `Badge`, `Dialog`, `Input`, `Select`). |
| `client/src/components/noc/` | Komponen visual khusus operasional ISP/FTTH (`RxPowerBadge`, `RamUsageBar`, `StatusPill`, `LiveSyncPill`, `InfraHealthStrip`). |
| `client/src/hooks/` | Custom hooks React Query untuk polling, status infrastruktur, dan abstraksi data agar komponen halaman tetap tipis. |
| `client/src/pages/` | Komposisi halaman yang merakit hooks dan komponen UI/NOC tanpa duplikasi logika threshold. |

**Aturan Modularitas:** Jaga ukuran setiap komponen kecil dan terfokus (`<= 250` baris). Ekstrak sub-panel, drawer, atau kartu kompleks menjadi file terpisah.
