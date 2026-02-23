-- ============================================================
-- RestaurantOS — Supabase Schema
-- Run this in: Supabase Dashboard → SQL Editor → New Query
-- ============================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─── Enums ────────────────────────────────────────────────────────────────────
CREATE TYPE plan_type AS ENUM ('FREE', 'STARTER', 'PROFESSIONAL', 'ENTERPRISE');
CREATE TYPE reservation_status AS ENUM ('PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED');
CREATE TYPE subscription_status AS ENUM ('ACTIVE', 'INACTIVE', 'CANCELLED', 'PAST_DUE');

-- ─── Restaurants ──────────────────────────────────────────────────────────────
-- Note: auth is handled by Supabase Auth (auth.users)
-- Each restaurant row is linked to a Supabase auth user via id
CREATE TABLE restaurants (
  id                       UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  auth_user_id             UUID UNIQUE NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name                     TEXT NOT NULL,
  email                    TEXT UNIQUE NOT NULL,
  whatsapp_phone_number_id TEXT UNIQUE NOT NULL,
  access_token             TEXT NOT NULL,
  plan_type                plan_type NOT NULL DEFAULT 'FREE',
  is_active                BOOLEAN NOT NULL DEFAULT TRUE,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Menus ────────────────────────────────────────────────────────────────────
CREATE TABLE menus (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  date          DATE NOT NULL,
  items         JSONB NOT NULL DEFAULT '[]',  -- [{name, description, price, category}]
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (restaurant_id, date)
);

-- ─── Reservations ─────────────────────────────────────────────────────────────
CREATE TABLE reservations (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  customer_name TEXT NOT NULL,
  phone         TEXT NOT NULL,
  date          DATE NOT NULL,
  time          TEXT NOT NULL,
  party_size    INTEGER NOT NULL CHECK (party_size > 0),
  status        reservation_status NOT NULL DEFAULT 'PENDING',
  notes         TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Conversation States ──────────────────────────────────────────────────────
CREATE TABLE conversation_states (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  phone         TEXT NOT NULL,
  state         TEXT NOT NULL DEFAULT 'IDLE',
  temp_data     JSONB DEFAULT '{}',
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (restaurant_id, phone)
);

-- ─── Subscriptions ────────────────────────────────────────────────────────────
CREATE TABLE subscriptions (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  restaurant_id UUID UNIQUE NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  plan_type     plan_type NOT NULL DEFAULT 'FREE',
  status        subscription_status NOT NULL DEFAULT 'ACTIVE',
  start_date    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  end_date      TIMESTAMPTZ,
  razorpay_id   TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ─── Auto-update updated_at ───────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER restaurants_updated_at    BEFORE UPDATE ON restaurants          FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER menus_updated_at          BEFORE UPDATE ON menus                FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER reservations_updated_at   BEFORE UPDATE ON reservations         FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER conv_states_updated_at    BEFORE UPDATE ON conversation_states  FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER subscriptions_updated_at  BEFORE UPDATE ON subscriptions        FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ─── Indexes ──────────────────────────────────────────────────────────────────
CREATE INDEX idx_menus_restaurant_date         ON menus (restaurant_id, date);
CREATE INDEX idx_reservations_restaurant_date  ON reservations (restaurant_id, date);
CREATE INDEX idx_reservations_status           ON reservations (restaurant_id, status);
CREATE INDEX idx_conv_states_restaurant_phone  ON conversation_states (restaurant_id, phone);

-- ─── Row Level Security (RLS) ─────────────────────────────────────────────────
ALTER TABLE restaurants         ENABLE ROW LEVEL SECURITY;
ALTER TABLE menus               ENABLE ROW LEVEL SECURITY;
ALTER TABLE reservations        ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversation_states ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions       ENABLE ROW LEVEL SECURITY;

-- Restaurants: owner can read/write their own row
CREATE POLICY "restaurant_owner_all" ON restaurants
  FOR ALL USING (auth.uid() = auth_user_id);

-- Menus: restaurant owner only
CREATE POLICY "menu_owner_all" ON menus
  FOR ALL USING (
    restaurant_id IN (SELECT id FROM restaurants WHERE auth_user_id = auth.uid())
  );

-- Reservations: restaurant owner only
CREATE POLICY "reservation_owner_all" ON reservations
  FOR ALL USING (
    restaurant_id IN (SELECT id FROM restaurants WHERE auth_user_id = auth.uid())
  );

-- Conversation states: service role only (webhook uses service key)
CREATE POLICY "conv_state_service_only" ON conversation_states
  FOR ALL USING (auth.role() = 'service_role');

-- Subscriptions: restaurant owner read only
CREATE POLICY "subscription_owner_read" ON subscriptions
  FOR SELECT USING (
    restaurant_id IN (SELECT id FROM restaurants WHERE auth_user_id = auth.uid())
  );
CREATE POLICY "subscription_service_write" ON subscriptions
  FOR ALL USING (auth.role() = 'service_role');

-- ─── Helper: create restaurant + subscription after signup ────────────────────
-- Call this from your backend after Supabase Auth signup
-- (or use a Supabase Edge Function trigger on auth.users insert)
