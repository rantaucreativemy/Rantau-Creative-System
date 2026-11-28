CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), name VARCHAR(120) NOT NULL,
 email VARCHAR(255) NOT NULL UNIQUE, password_hash TEXT NOT NULL,
 role VARCHAR(20) NOT NULL DEFAULT 'owner', active BOOLEAN NOT NULL DEFAULT TRUE,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS customers (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), name VARCHAR(120) NOT NULL,
 email VARCHAR(255) NOT NULL, phone VARCHAR(40) DEFAULT '', company VARCHAR(120) DEFAULT '',
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS customers_email_lower_uq ON customers (LOWER(email));
CREATE TABLE IF NOT EXISTS orders (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), order_number VARCHAR(40) NOT NULL UNIQUE,
 customer_id UUID REFERENCES customers(id), customer_name VARCHAR(120) NOT NULL,
 customer_email VARCHAR(255) NOT NULL, customer_phone VARCHAR(40) DEFAULT '', company VARCHAR(120) DEFAULT '',
 service_type VARCHAR(120) NOT NULL, description TEXT NOT NULL,
 quantity INTEGER NOT NULL DEFAULT 1, requested_deadline DATE,
 status VARCHAR(30) NOT NULL DEFAULT 'new', payment_status VARCHAR(30) NOT NULL DEFAULT 'unpaid',
 quoted_amount NUMERIC(12,2), final_amount NUMERIC(12,2), admin_notes TEXT DEFAULT '',
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS order_events (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
 actor_user_id UUID REFERENCES users(id), event_type VARCHAR(60) NOT NULL, message TEXT NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS payment_records (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
 method VARCHAR(80), expected_amount NUMERIC(12,2), claimed_amount NUMERIC(12,2),
 transaction_reference VARCHAR(160), receipt_email VARCHAR(255),
 status VARCHAR(30) NOT NULL DEFAULT 'receipt_emailed', verified_by UUID REFERENCES users(id),
 verified_at TIMESTAMPTZ, admin_note TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS audit_logs (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id UUID REFERENCES users(id),
 action VARCHAR(80) NOT NULL, entity_type VARCHAR(60), entity_id UUID,
 details JSONB, ip_address VARCHAR(80), created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
