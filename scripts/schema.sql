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

-- 2. TABLAS DEL MÓDULO DE FINANZAS Y PLAN DE GASTOS
CREATE TABLE IF NOT EXISTS finance_months (
    id SERIAL PRIMARY KEY,
    period VARCHAR(20) UNIQUE NOT NULL,
    players_normal INTEGER NOT NULL DEFAULT 0,
    fee_normal NUMERIC(12, 2) NOT NULL DEFAULT 50000,
    players_tc INTEGER NOT NULL DEFAULT 0,
    fee_tc NUMERIC(12, 2) NOT NULL DEFAULT 35000,
    players_mini INTEGER NOT NULL DEFAULT 0,
    fee_mini NUMERIC(12, 2) NOT NULL DEFAULT 36000,
    players_becados INTEGER NOT NULL DEFAULT 0,
    matriculas_count INTEGER NOT NULL DEFAULT 0,
    fee_matricula NUMERIC(12, 2) NOT NULL DEFAULT 20000,
    trainer_session_rate NUMERIC(12, 2) NOT NULL DEFAULT 20800,
    assistant_session_rate NUMERIC(12, 2) NOT NULL DEFAULT 10000,
    trainer_replacement_rate NUMERIC(12, 2) NOT NULL DEFAULT 20800,
    assistant_replacement_rate NUMERIC(12, 2) NOT NULL DEFAULT 15000,
    tournament_day_rate NUMERIC(12, 2) NOT NULL DEFAULT 20000,
    tax_rate NUMERIC(6, 4) NOT NULL DEFAULT 0.145,
    notes TEXT,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS finance_salaries (
    id SERIAL PRIMARY KEY,
    period VARCHAR(20) NOT NULL,
    staff_name VARCHAR(150) NOT NULL,
    role_type VARCHAR(50) NOT NULL DEFAULT 'ENTRENADOR',
    role_label VARCHAR(120),
    categories_desc VARCHAR(150),
    categories_count NUMERIC(5, 1) DEFAULT 1,
    base_salary NUMERIC(12, 2) NOT NULL DEFAULT 0,
    replacements_count INTEGER NOT NULL DEFAULT 0,
    absences_count INTEGER NOT NULL DEFAULT 0,
    tournament_days INTEGER NOT NULL DEFAULT 0,
    bonus NUMERIC(12, 2) NOT NULL DEFAULT 0,
    extra_discount NUMERIC(12, 2) NOT NULL DEFAULT 0,
    apply_tax BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS finance_expenses (
    id SERIAL PRIMARY KEY,
    period VARCHAR(20) NOT NULL,
    name VARCHAR(200) NOT NULL,
    category VARCHAR(100) NOT NULL DEFAULT 'INFRAESTRUCTURA',
    amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
    is_recurring BOOLEAN NOT NULL DEFAULT TRUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS finance_extras (
    id SERIAL PRIMARY KEY,
    period VARCHAR(20) NOT NULL,
    movement_type VARCHAR(20) NOT NULL,
    description VARCHAR(255) NOT NULL,
    category VARCHAR(100) DEFAULT 'GENERAL',
    amount NUMERIC(12, 2) NOT NULL,
    movement_date DATE DEFAULT CURRENT_DATE,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. TABLA DE INSCRIPCIONES ESCUELA DE VERANO
CREATE TABLE IF NOT EXISTS summer_school_registrations (
    id SERIAL PRIMARY KEY,
    full_name VARCHAR(200) NOT NULL,
    rut VARCHAR(40) NOT NULL,
    birth_date DATE NOT NULL,
    phone VARCHAR(50) NOT NULL,
    email VARCHAR(255) NOT NULL,
    guardian_phone VARCHAR(50),
    guardian_email VARCHAR(255),
    amount NUMERIC(12, 2) NOT NULL DEFAULT 35000,
    receipt_filename VARCHAR(255),
    receipt_mime VARCHAR(100),
    receipt_data TEXT NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'PENDIENTE',
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. ÍNDICES DE RENDIMIENTO
CREATE INDEX IF NOT EXISTS idx_finance_months_period ON finance_months(period);
CREATE INDEX IF NOT EXISTS idx_finance_salaries_period ON finance_salaries(period);
CREATE INDEX IF NOT EXISTS idx_finance_expenses_period ON finance_expenses(period);
CREATE INDEX IF NOT EXISTS idx_finance_extras_period ON finance_extras(period);
CREATE INDEX IF NOT EXISTS idx_finance_extras_type ON finance_extras(movement_type);
CREATE INDEX IF NOT EXISTS idx_summer_reg_status ON summer_school_registrations(status);
CREATE INDEX IF NOT EXISTS idx_summer_reg_created ON summer_school_registrations(created_at DESC);
