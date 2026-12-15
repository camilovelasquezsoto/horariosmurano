-- ==========================================================
-- ESQUEMA COMPLETO E IDEMPOTENTE - MURANO VOLEY PUERTO MONTT
-- Compatible con PostgreSQL local (Oracle Cloud VPS) y Cloud
-- ==========================================================

-- 1. TABLAS PRINCIPALES
CREATE TABLE IF NOT EXISTS gyms (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    address VARCHAR(255),
    courts_count INTEGER DEFAULT 1,
    image_url VARCHAR(500),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    trainer_name VARCHAR(255),
    image_url VARCHAR(500),
    trainer_image_url VARCHAR(500),
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE categories ADD COLUMN IF NOT EXISTS trainer_name VARCHAR(255);
ALTER TABLE categories ADD COLUMN IF NOT EXISTS image_url VARCHAR(500);
ALTER TABLE categories ADD COLUMN IF NOT EXISTS trainer_image_url VARCHAR(500);
ALTER TABLE categories ADD COLUMN IF NOT EXISTS description TEXT;

CREATE TABLE IF NOT EXISTS trainings (
    id SERIAL PRIMARY KEY,
    gym_id INTEGER REFERENCES gyms(id) ON DELETE CASCADE,
    category_id INTEGER REFERENCES categories(id) ON DELETE CASCADE,
    court_number INTEGER DEFAULT 1,
    day_of_week VARCHAR(50) NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME,
    trainer VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE trainings ALTER COLUMN end_time DROP NOT NULL;

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE,
    password_hash VARCHAR(255),
    username VARCHAR(100) UNIQUE,
    role VARCHAR(50) DEFAULT 'user',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS email VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255);

CREATE TABLE IF NOT EXISTS favorites (
    id SERIAL PRIMARY KEY,
    user_id VARCHAR(100) NOT NULL,
    training_id INTEGER REFERENCES trainings(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS athletes (
    id SERIAL PRIMARY KEY,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    category VARCHAR(100) NOT NULL,
    fee_type VARCHAR(50) DEFAULT 'REGULAR',
    monthly_fee NUMERIC(10, 2) DEFAULT 50000,
    status VARCHAR(50) DEFAULT 'ACTIVO',
    notes TEXT,
    phone VARCHAR(50),
    apoderado_phone VARCHAR(50),
    agrupacion VARCHAR(255),
    email VARCHAR(255),
    rut VARCHAR(50),
    join_date DATE DEFAULT '2026-01-01',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE athletes ADD COLUMN IF NOT EXISTS phone VARCHAR(50);
ALTER TABLE athletes ADD COLUMN IF NOT EXISTS apoderado_phone VARCHAR(50);
ALTER TABLE athletes ADD COLUMN IF NOT EXISTS agrupacion VARCHAR(255);
ALTER TABLE athletes ADD COLUMN IF NOT EXISTS email VARCHAR(255);
ALTER TABLE athletes ADD COLUMN IF NOT EXISTS rut VARCHAR(50);
ALTER TABLE athletes ADD COLUMN IF NOT EXISTS join_date DATE DEFAULT '2026-01-01';

CREATE TABLE IF NOT EXISTS athlete_payer_ruts (
    id SERIAL PRIMARY KEY,
    athlete_id INTEGER REFERENCES athletes(id) ON DELETE CASCADE,
    payer_rut VARCHAR(50) NOT NULL,
    payer_name VARCHAR(255),
    relationship VARCHAR(50) DEFAULT 'Apoderado',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS bank_movements (
    id SERIAL PRIMARY KEY,
    date DATE,
    period VARCHAR(50),
    transfer_type VARCHAR(100) DEFAULT 'TRANSFERENCIA',
    account_dest VARCHAR(100),
    payer_rut VARCHAR(50),
    payer_name VARCHAR(255),
    bank_origin VARCHAR(100),
    account_origin VARCHAR(100),
    amount NUMERIC(12, 2) NOT NULL,
    concept TEXT,
    category_concept VARCHAR(100) DEFAULT 'MENSUALIDAD',
    athlete_id INTEGER REFERENCES athletes(id) ON DELETE SET NULL,
    status VARCHAR(50) DEFAULT 'PENDIENTE',
    notes TEXT,
    raw_data JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE bank_movements ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP;

CREATE TABLE IF NOT EXISTS club_expenses (
    id SERIAL PRIMARY KEY,
    date DATE NOT NULL,
    period VARCHAR(50) NOT NULL,
    category VARCHAR(100) NOT NULL,
    beneficiary VARCHAR(255) NOT NULL,
    amount NUMERIC(12, 2) NOT NULL,
    payment_method VARCHAR(50) DEFAULT 'TRANSFERENCIA',
    receipt_number VARCHAR(100),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS payment_audit_logs (
    id SERIAL PRIMARY KEY,
    movement_id INTEGER,
    action VARCHAR(50),
    athlete_id INTEGER REFERENCES athletes(id) ON DELETE SET NULL,
    athlete_name VARCHAR(255),
    payer_rut VARCHAR(50),
    payer_name VARCHAR(255),
    amount NUMERIC(12, 2),
    concept_before VARCHAR(100),
    concept_after VARCHAR(100),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. ÍNDICES DE RENDIMIENTO
CREATE INDEX IF NOT EXISTS idx_movements_period ON bank_movements(period);
CREATE INDEX IF NOT EXISTS idx_movements_status ON bank_movements(status);
CREATE INDEX IF NOT EXISTS idx_movements_athlete ON bank_movements(athlete_id);
CREATE INDEX IF NOT EXISTS idx_movements_concept ON bank_movements(category_concept);
CREATE INDEX IF NOT EXISTS idx_movements_rut ON bank_movements(payer_rut);
CREATE INDEX IF NOT EXISTS idx_payer_ruts_rut ON athlete_payer_ruts(payer_rut);
CREATE INDEX IF NOT EXISTS idx_payer_ruts_athlete ON athlete_payer_ruts(athlete_id);
CREATE INDEX IF NOT EXISTS idx_athletes_category ON athletes(category);
CREATE INDEX IF NOT EXISTS idx_athletes_agrupacion ON athletes(agrupacion);
CREATE INDEX IF NOT EXISTS idx_expenses_period ON club_expenses(period);
