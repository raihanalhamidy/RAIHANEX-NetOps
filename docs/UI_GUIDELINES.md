# RAIHANEX NetOps — Standar Desain & Arsitektur UI NOC

Dokumen ini menjadi acuan baku untuk seluruh komponen, halaman, dan fitur baru pada frontend RAIHANEX NetOps (`/client`).

---

## 1. Palet Warna & Surface

Aplikasi menggunakan tema gelap (*dark-first*) berdensitas tinggi khas aplikasi operasional NOC ISP:

| Elemen | Token Tailwind | Keterangan |
| :--- | :--- | :--- |
| Canvas Utama | `bg-slate-950` | Latar belakang aplikasi penuh |
| Card / Panel | `bg-slate-900/70 border border-slate-800/80 rounded-xl` | Surface standar (`SurfaceCard`) |
| Divider Halus | `border-slate-800/60` | Pemisah baris tabel, header, dan footer |
| Aksen Utama | `sky-500` (`hover:bg-sky-400`) | Tombol aksi utama, indikator aktif, fokus |

### Warna Semantik Status

| Status | Warna | Penggunaan |
| :--- | :--- | :--- |
| Sehat / Live / Online | `emerald` | `ONLINE`, `OK`, `LUNAS`, koneksi `LIVE`, service sehat |
| Peringatan / Elevated | `amber` | `WARN`, RAM `70–84%`, `STUCK`, `BW FULL`, `DYING GASP`, mode simulasi |
| Kritis / Gangguan | `rose` | `LOS`, `HIGH RX` (`<= -27 dBm`), RAM `>= 85%` (`HANG`), `CRITICAL`, service mati |
| Isolir Billing | `violet` | `ISOLIR` (pembatasan profil billing) |
| Offline / Netral | `slate` | `OFFLINE`, status sekunder, histori selesai |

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
