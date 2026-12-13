-- ============================================================================
-- RAIHANEX NetOps — Initial Supabase PostgreSQL Schema & Seed Data
-- ============================================================================

-- 1. Tabel packages
CREATE TABLE IF NOT EXISTS packages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    speed_mbps INTEGER NOT NULL CHECK (speed_mbps > 0),
    price INTEGER NOT NULL CHECK (price >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Tabel customers
CREATE TABLE IF NOT EXISTS customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    address TEXT NOT NULL,
    package_id UUID NOT NULL REFERENCES packages(id) ON DELETE RESTRICT,
    pppoe_username TEXT NOT NULL UNIQUE,
    ont_sn TEXT NOT NULL UNIQUE,
    billing_status TEXT NOT NULL DEFAULT 'paid'
        CHECK (billing_status IN ('paid', 'unpaid', 'isolated')),
    billing_due_day INTEGER NOT NULL DEFAULT 10
        CHECK (billing_due_day BETWEEN 1 AND 28),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_customers_package_id ON customers(package_id);
CREATE INDEX IF NOT EXISTS idx_customers_billing_status ON customers(billing_status);

-- 3. Tabel network_states
CREATE TABLE IF NOT EXISTS network_states (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL UNIQUE REFERENCES customers(id) ON DELETE CASCADE,
    pppoe_status TEXT NOT NULL DEFAULT 'online'
        CHECK (pppoe_status IN ('online', 'offline', 'stuck')),
    optical_status TEXT NOT NULL DEFAULT 'online'
        CHECK (optical_status IN ('online', 'los', 'dying_gasp')),
    rx_power_dbm NUMERIC(5,2),
    ont_ram_usage_pct INTEGER NOT NULL DEFAULT 35
        CHECK (ont_ram_usage_pct >= 0 AND ont_ram_usage_pct <= 100),
    current_traffic_mbps NUMERIC(6,2) NOT NULL DEFAULT 0
        CHECK (current_traffic_mbps >= 0),
    uptime_seconds INTEGER NOT NULL DEFAULT 0
        CHECK (uptime_seconds >= 0),
    scenario_tag TEXT NOT NULL DEFAULT 'normal'
        CHECK (scenario_tag IN (
            'normal',
            'isolated',
            'pppoe_stuck',
            'ont_hang',
            'high_attenuation',
            'los',
            'dying_gasp',
            'bandwidth_full',
            'offline'
        )),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_network_states_scenario_tag ON network_states(scenario_tag);
CREATE INDEX IF NOT EXISTS idx_network_states_optical_status ON network_states(optical_status);
CREATE INDEX IF NOT EXISTS idx_network_states_pppoe_status ON network_states(pppoe_status);

-- 4. Tabel chat_sessions
CREATE TABLE IF NOT EXISTS chat_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chat_sessions_updated_at ON chat_sessions(updated_at DESC);

-- 5. Tabel chat_messages
CREATE TABLE IF NOT EXISTS chat_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'tool')),
    content TEXT NOT NULL DEFAULT '',
    tool_invocations JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_session_created
    ON chat_messages(session_id, created_at ASC);

-- 6. Tabel ai_action_requests
CREATE TABLE IF NOT EXISTS ai_action_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    session_id UUID REFERENCES chat_sessions(id) ON DELETE SET NULL,
    action_type TEXT NOT NULL CHECK (
        action_type IN (
            'kick_pppoe',
            'reboot_ont',
            'open_isolation',
            'boost_bandwidth',
            'create_ticket',
            'isolate_customer',
            'extend_due_date',
            'create_single_invoice',
            'pay_invoice'
        )
    ),
    reason TEXT NOT NULL,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'approved', 'rejected', 'executed', 'failed')),
    decided_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_action_requests_status_created
    ON ai_action_requests(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_action_requests_customer_id
    ON ai_action_requests(customer_id);

-- 7. Tabel tickets
CREATE TABLE IF NOT EXISTS tickets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    priority TEXT NOT NULL DEFAULT 'medium'
        CHECK (priority IN ('low', 'medium', 'high', 'critical')),
    status TEXT NOT NULL DEFAULT 'open'
        CHECK (status IN ('open', 'in_progress', 'resolved')),
    created_by TEXT NOT NULL DEFAULT 'admin'
        CHECK (created_by IN ('ai', 'admin')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tickets_status_priority ON tickets(status, priority);
CREATE INDEX IF NOT EXISTS idx_tickets_status_created ON tickets(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tickets_customer_id ON tickets(customer_id);

-- 8. Tabel ai_audit_logs
CREATE TABLE IF NOT EXISTS ai_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
    session_id UUID REFERENCES chat_sessions(id) ON DELETE SET NULL,
    event_type TEXT NOT NULL CHECK (
        event_type IN (
            'tool_call',
            'diagnosis',
            'action_approved',
            'action_rejected',
            'action_executed'
        )
    ),
    summary TEXT NOT NULL,
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_audit_logs_created_at ON ai_audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_audit_logs_customer_id ON ai_audit_logs(customer_id);
CREATE INDEX IF NOT EXISTS idx_ai_audit_logs_event_type ON ai_audit_logs(event_type);

-- 9. Tabel users (Auth & RBAC)
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'operator'
        CHECK (role IN ('admin', 'operator')),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

-- 10. Tabel billing_packages (Mapping Paket & Harga Bulanan)
CREATE TABLE IF NOT EXISTS billing_packages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    mikrotik_profile TEXT NOT NULL UNIQUE,
    speed_mbps INTEGER NOT NULL CHECK (speed_mbps > 0),
    monthly_price INTEGER NOT NULL CHECK (monthly_price >= 0),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 11. Tabel invoices (Tagihan Bulanan Pelanggan)
CREATE TABLE IF NOT EXISTS invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_number TEXT NOT NULL UNIQUE,
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    package_name TEXT NOT NULL,
    billing_period TEXT NOT NULL,
    amount INTEGER NOT NULL CHECK (amount >= 0),
    original_due_date DATE NOT NULL,
    due_date DATE NOT NULL,
    extension_days INTEGER NOT NULL DEFAULT 0 CHECK (extension_days >= 0),
    extension_note TEXT,
    status TEXT NOT NULL DEFAULT 'unpaid'
        CHECK (status IN ('unpaid', 'paid', 'overdue', 'void')),
    paid_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_invoices_status_due_date ON invoices(status, due_date);
CREATE UNIQUE INDEX IF NOT EXISTS idx_invoices_customer_period
    ON invoices(customer_id, billing_period)
    WHERE status <> 'void';

-- 12. Tabel payments (Catatan Pembayaran Invoice)
CREATE TABLE IF NOT EXISTS payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    amount INTEGER NOT NULL CHECK (amount >= 0),
    method TEXT NOT NULL CHECK (method IN ('cash', 'transfer', 'qris', 'other')),
    reference TEXT,
    note TEXT,
    recorded_by TEXT NOT NULL,
    paid_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payments_invoice_id ON payments(invoice_id);

-- 13. Tabel billing_settings (Pengaturan Global Billing & Scheduler)
CREATE TABLE IF NOT EXISTS billing_settings (
    id TEXT PRIMARY KEY DEFAULT 'default' CHECK (id = 'default'),
    auto_generate_enabled BOOLEAN NOT NULL DEFAULT false,
    auto_generate_day INTEGER NOT NULL DEFAULT 1 CHECK (auto_generate_day BETWEEN 1 AND 28),
    last_auto_generated_period TEXT,
    auto_isolate_enabled BOOLEAN NOT NULL DEFAULT true,
    auto_isolate_interval_minutes INTEGER NOT NULL DEFAULT 15 CHECK (auto_isolate_interval_minutes BETWEEN 1 AND 1440),
    updated_by TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- Seed Data Awal (Bahasa Indonesia)
-- ============================================================================

-- Seed 3 Paket Internet
INSERT INTO packages (name, speed_mbps, price)
VALUES
    ('Home 15 Mbps', 15, 150000),
    ('Home 30 Mbps', 30, 250000),
    ('Bisnis 50 Mbps', 50, 400000)
ON CONFLICT (name) DO NOTHING;

-- Seed Billing Packages secara idempoten dari paket yang ada (kecuali 'isolir')
INSERT INTO billing_packages (name, mikrotik_profile, speed_mbps, monthly_price, is_active)
SELECT p.name, p.name, p.speed_mbps, p.price, true
FROM packages p
WHERE LOWER(p.name) <> 'isolir'
ON CONFLICT DO NOTHING;

-- Seed Billing Settings Singleton secara idempoten
INSERT INTO billing_settings (id, auto_generate_enabled, auto_generate_day)
VALUES ('default', false, 1)
ON CONFLICT (id) DO NOTHING;

-- Seed 14 Pelanggan + Network States
WITH customer_seed (
    full_name, phone, address, package_name, pppoe_username, ont_sn, billing_status,
    pppoe_status, optical_status, rx_power_dbm, ont_ram_usage_pct, current_traffic_mbps, uptime_seconds, scenario_tag
) AS (
    VALUES
        -- 6 Pelanggan Normal
        ('Budi Santoso', '081234560001', 'Jl. Melati No. 12, Bekasi Timur', 'Home 15 Mbps', 'budi.santoso@raihanex.net', 'HWTC8A4F1001', 'paid',
         'online', 'online', -18.80, 34, 5.40, 864200, 'normal'),
        ('Siti Aminah', '081234560002', 'Jl. Kenanga Blok B4, Depok', 'Home 15 Mbps', 'siti.aminah@raihanex.net', 'ZTEGC91B2002', 'paid',
         'online', 'online', -19.50, 41, 7.80, 1296400, 'normal'),
        ('Ahmad Fauzi', '081234560003', 'Jl. Merdeka No. 45, Jakarta Selatan', 'Home 30 Mbps', 'ahmad.fauzi@raihanex.net', 'HWTC8A4F1003', 'paid',
         'online', 'online', -20.20, 38, 14.20, 604800, 'normal'),
        ('Dewi Lestari', '081234560004', 'Perum Taman Asri C7, Tangerang', 'Home 30 Mbps', 'dewi.lestari@raihanex.net', 'ZTEGC91B2004', 'paid',
         'online', 'online', -21.10, 49, 18.60, 432150, 'normal'),
        ('Rizky Pratama', '081234560005', 'Ruko Grand Niaga No. 8, Jakarta Barat', 'Bisnis 50 Mbps', 'rizky.pratama@raihanex.net', 'HWTC8A4F1005', 'paid',
         'online', 'online', -18.60, 45, 26.50, 1728900, 'normal'),
        ('Nadia Kusuma', '081234560006', 'Jl. Sudirman Kav. 21, Bogor', 'Bisnis 50 Mbps', 'nadia.kusuma@raihanex.net', 'ZTEGC91B2006', 'paid',
         'online', 'online', -21.80, 52, 32.10, 950400, 'normal'),

        -- 2 Pelanggan Isolated (1 unpaid, 1 isolated)
        ('Hendra Wijaya', '081234560007', 'Jl. Anggrek No. 9, Bekasi Barat', 'Home 15 Mbps', 'hendra.wijaya@raihanex.net', 'HWTC8A4F1007', 'unpaid',
         'online', 'online', -20.10, 39, 0.25, 518400, 'isolated'),
        ('Rina Marlina', '081234560008', 'Jl. Cempaka Raya No. 33, Depok', 'Home 30 Mbps', 'rina.marlina@raihanex.net', 'ZTEGC91B2008', 'isolated',
         'offline', 'online', -20.40, 35, 0.00, 0, 'isolated'),

        -- 1 Pelanggan PPPoE Stuck
        ('Dimas Saputra', '081234560009', 'Jl. Flamboyan No. 19, Tangerang Selatan', 'Home 30 Mbps', 'dimas.saputra@raihanex.net', 'HWTC8A4F1009', 'paid',
         'stuck', 'online', -21.20, 46, 0.00, 362100, 'pppoe_stuck'),

        -- 1 Pelanggan ONT Hang (RAM 95%)
        ('Eko Prasetyo', '081234560010', 'Jl. Dahlia No. 5, Jakarta Timur', 'Home 15 Mbps', 'eko.prasetyo@raihanex.net', 'ZTEGC91B2010', 'paid',
         'online', 'online', -20.50, 95, 1.10, 2592000, 'ont_hang'),

        -- 1 Pelanggan High Attenuation (-29.40 dBm)
        ('Fitri Handayani', '081234560011', 'Jl. Mawar No. 77, Cibubur', 'Home 30 Mbps', 'fitri.handayani@raihanex.net', 'HWTC8A4F1011', 'paid',
         'online', 'online', -29.40, 43, 2.80, 14200, 'high_attenuation'),

        -- 1 Pelanggan LOS
        ('Agus Salim', '081234560012', 'Komp. Perkantoran Blok A2, Jakarta Pusat', 'Bisnis 50 Mbps', 'agus.salim@raihanex.net', 'ZTEGC91B2012', 'paid',
         'offline', 'los', -40.00, 28, 0.00, 0, 'los'),

        -- 1 Pelanggan Dying Gasp
        ('Taufik Hidayat', '081234560013', 'Jl. Kamboja No. 14, Bekasi Selatan', 'Home 15 Mbps', 'taufik.hidayat@raihanex.net', 'HWTC8A4F1013', 'paid',
         'offline', 'dying_gasp', NULL::NUMERIC(5,2), 0, 0.00, 0, 'dying_gasp'),

        -- 1 Pelanggan Bandwidth Full (100% dari speed_mbps paket Home 30 Mbps = 30.00 Mbps)
        ('Wahyu Nugroho', '081234560014', 'Jl. Bougenville No. 28, Jakarta Utara', 'Home 30 Mbps', 'wahyu.nugroho@raihanex.net', 'ZTEGC91B2014', 'paid',
         'online', 'online', -19.80, 68, 30.00, 345600, 'bandwidth_full')
),
inserted_customers AS (
    INSERT INTO customers (full_name, phone, address, package_id, pppoe_username, ont_sn, billing_status)
    SELECT
        cs.full_name,
        cs.phone,
        cs.address,
        p.id,
        cs.pppoe_username,
        cs.ont_sn,
        cs.billing_status
    FROM customer_seed cs
    JOIN packages p ON p.name = cs.package_name
    ON CONFLICT (pppoe_username) DO NOTHING
    RETURNING id, pppoe_username
)
INSERT INTO network_states (
    customer_id,
    pppoe_status,
    optical_status,
    rx_power_dbm,
    ont_ram_usage_pct,
    current_traffic_mbps,
    uptime_seconds,
    scenario_tag
)
SELECT
    ic.id,
    cs.pppoe_status,
    cs.optical_status,
    cs.rx_power_dbm,
    cs.ont_ram_usage_pct,
    cs.current_traffic_mbps,
    cs.uptime_seconds,
    cs.scenario_tag
FROM customer_seed cs
JOIN inserted_customers ic ON ic.pppoe_username = cs.pppoe_username
ON CONFLICT (customer_id) DO NOTHING;

-- Seed 1 Contoh Tiket Berstatus 'resolved'
INSERT INTO tickets (customer_id, title, description, priority, status, created_by)
SELECT
    c.id,
    'Perbaikan Konektor SC/APC Longgar di ODP-JKT-04',
    'Redaman optik pelanggan sempat terukur -28.60 dBm. Teknisi lapangan telah melakukan pembersihan konektor dan re-splicing pigtail di ODP-JKT-04 hingga daya optik kembali normal (-20.20 dBm).',
    'medium',
    'resolved',
    'ai'
FROM customers c
WHERE c.pppoe_username = 'ahmad.fauzi@raihanex.net'
  AND NOT EXISTS (
      SELECT 1 FROM tickets t
      WHERE t.customer_id = c.id
        AND t.title = 'Perbaikan Konektor SC/APC Longgar di ODP-JKT-04'
  );

-- Seed 1 Contoh Audit Log AI
INSERT INTO ai_audit_logs (customer_id, session_id, event_type, summary, details)
SELECT
    c.id,
    NULL,
    'diagnosis',
    'AI Copilot mendeteksi redaman tinggi (-28.60 dBm) pada Ahmad Fauzi dan mengusulkan pembuatan tiket teknisi lapangan.',
    jsonb_build_object(
        'pppoe_username', c.pppoe_username,
        'rx_power_dbm', -28.60,
        'threshold_dbm', -27.0,
        'recommended_action', 'create_ticket',
        'status', 'resolved'
    )
FROM customers c
WHERE c.pppoe_username = 'ahmad.fauzi@raihanex.net'
  AND NOT EXISTS (
      SELECT 1 FROM ai_audit_logs l
      WHERE l.customer_id = c.id
        AND l.event_type = 'diagnosis'
  );
