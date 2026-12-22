/**
 * CONTROLADOR DE FINANZAS Y PLAN DE GASTOS - MURANO VOLEY PUERTO MONTT
 *
 * Gestiona el presupuesto mensual y la proyección del resto del año:
 * - Ingresos por jugadores (Mensualidad Normal, TC, Mini Voley, Becados y Matrículas)
 * - Nómina y cálculo de sueldos (entrenadores, ayudantes, PF y staff)
 * - Gastos específicos del club (infraestructura, créditos, insumos, torneos, operación)
 * - Ingresos y egresos extra con descripción
 * - Proyección y aplicación del plan de gastos para el resto del año
 */

const pool = require('../config/db');

const PERIOD_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

const DEFAULT_MONTH_CONFIG = {
    players_normal: 113,
    fee_normal: 50000,
    players_tc: 35,
    fee_tc: 35000,
    players_mini: 20,
    fee_mini: 36000,
    players_becados: 10,
    matriculas_count: 0,
    fee_matricula: 20000,
    trainer_session_rate: 20800,
    assistant_session_rate: 10000,
    trainer_replacement_rate: 20800,
    assistant_replacement_rate: 15000,
    tournament_day_rate: 20000,
    tax_rate: 0.145,
    notes: ''
};

// Basado en hoja Noviembre 26 de sueldos murano.xlsx
const DEFAULT_SALARIES = [
    { staff_name: 'Sergio Velásquez', role_type: 'ENTRENADOR', role_label: 'Director Técnico', categories_desc: 'TC Damas / Dirección', categories_count: 1, base_salary: 550000, apply_tax: false },
    { staff_name: 'Francisco Beltrán', role_type: 'ENTRENADOR', role_label: 'Entrenador', categories_desc: '3 categorías', categories_count: 3, base_salary: 750000, apply_tax: false },
    { staff_name: 'Jorge Coronado', role_type: 'ENTRENADOR', role_label: 'Entrenador', categories_desc: '2 categorías', categories_count: 2, base_salary: 500000, apply_tax: false },
    { staff_name: 'Vicente Velásquez', role_type: 'ENTRENADOR', role_label: 'Entrenador', categories_desc: '2 categorías', categories_count: 2, base_salary: 500000, apply_tax: false },
    { staff_name: 'Moisés Aguilera', role_type: 'ENTRENADOR', role_label: 'Entrenador', categories_desc: '1 categoría', categories_count: 1, base_salary: 250000, apply_tax: false },
    { staff_name: 'Zurda', role_type: 'ENTRENADOR', role_label: 'Entrenador', categories_desc: 'Mini Voley + 1 categoría', categories_count: 2, base_salary: 430000, apply_tax: false },
    { staff_name: 'Gadiel', role_type: 'ENTRENADOR', role_label: 'Entrenador', categories_desc: 'Máster', categories_count: 1, base_salary: 180000, apply_tax: false },
    { staff_name: 'Francisca Rubio', role_type: 'ENTRENADOR', role_label: 'Entrenador', categories_desc: '1 categoría', categories_count: 1, base_salary: 250000, apply_tax: false },
    { staff_name: 'Yeison Guenchur', role_type: 'ENTRENADOR', role_label: 'Entrenador', categories_desc: '1 categoría', categories_count: 1, base_salary: 250000, apply_tax: false },
    { staff_name: 'Alejandro Mikin', role_type: 'PF', role_label: 'Preparador Físico', categories_desc: '3 categorías', categories_count: 3, base_salary: 382000, apply_tax: false },
    { staff_name: 'Matías Barrientos', role_type: 'AYUDANTE', role_label: 'Ayudante', categories_desc: 'Apoyo técnico', categories_count: 1, base_salary: 200000, apply_tax: false },
    { staff_name: 'Camilo Velásquez', role_type: 'AYUDANTE', role_label: 'Ayudante', categories_desc: 'Apoyo técnico', categories_count: 1, base_salary: 200000, apply_tax: false },
    { staff_name: 'Lorena Soto', role_type: 'STAFF', role_label: 'Staff / Gestión', categories_desc: 'Administración', categories_count: 1, base_salary: 200000, apply_tax: false },
    { staff_name: 'Valentina González', role_type: 'STAFF', role_label: 'Finanzas', categories_desc: 'Gestión financiera', categories_count: 1, base_salary: 120000, apply_tax: false }
];

// Basado en Plan de Gastos Club Murano 2026.xlsx
const DEFAULT_CLUB_EXPENSES = [
    { name: 'Arriendo Centro Deportivo Austral', category: 'INFRAESTRUCTURA', amount: 5500000, is_recurring: true, notes: 'Arriendo mensual de canchas' },
    { name: 'Crédito Tata Soto', category: 'CREDITOS', amount: 298000, is_recurring: true, notes: 'Cuota mensual crédito' },
    { name: 'Insumos y Balones', category: 'INSUMOS', amount: 250000, is_recurring: true, notes: 'Prorrateo mensual implementación deportiva' }
];

let schemaReadyPromise = null;

async function ensureFinanceSchema() {
    if (!schemaReadyPromise) {
        schemaReadyPromise = (async () => {
            await pool.query(`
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

                CREATE INDEX IF NOT EXISTS idx_finance_months_period ON finance_months(period);
                CREATE INDEX IF NOT EXISTS idx_finance_salaries_period ON finance_salaries(period);
                CREATE INDEX IF NOT EXISTS idx_finance_expenses_period ON finance_expenses(period);
                CREATE INDEX IF NOT EXISTS idx_finance_extras_period ON finance_extras(period);
            `);
        })().catch(err => {
            schemaReadyPromise = null;
            throw err;
        });
    }
    return schemaReadyPromise;
}

function isValidPeriod(period) {
    return typeof period === 'string' && PERIOD_REGEX.test(period);
}

function toNum(val, fallback = 0) {
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
}

function toInt(val, fallback = 0) {
    const n = parseInt(val, 10);
    return Number.isFinite(n) ? n : fallback;
}

function normalizeMonthConfig(raw = {}, period = '') {
    return {
        period: period || raw.period,
        players_normal: Math.max(0, toInt(raw.players_normal, DEFAULT_MONTH_CONFIG.players_normal)),
        fee_normal: Math.max(0, toNum(raw.fee_normal, DEFAULT_MONTH_CONFIG.fee_normal)),
        players_tc: Math.max(0, toInt(raw.players_tc, DEFAULT_MONTH_CONFIG.players_tc)),
        fee_tc: Math.max(0, toNum(raw.fee_tc, DEFAULT_MONTH_CONFIG.fee_tc)),
        players_mini: Math.max(0, toInt(raw.players_mini, DEFAULT_MONTH_CONFIG.players_mini)),
        fee_mini: Math.max(0, toNum(raw.fee_mini, DEFAULT_MONTH_CONFIG.fee_mini)),
        players_becados: Math.max(0, toInt(raw.players_becados, DEFAULT_MONTH_CONFIG.players_becados)),
        matriculas_count: Math.max(0, toInt(raw.matriculas_count, DEFAULT_MONTH_CONFIG.matriculas_count)),
        fee_matricula: Math.max(0, toNum(raw.fee_matricula, DEFAULT_MONTH_CONFIG.fee_matricula)),
        trainer_session_rate: Math.max(0, toNum(raw.trainer_session_rate, DEFAULT_MONTH_CONFIG.trainer_session_rate)),
        assistant_session_rate: Math.max(0, toNum(raw.assistant_session_rate, DEFAULT_MONTH_CONFIG.assistant_session_rate)),
        trainer_replacement_rate: Math.max(0, toNum(raw.trainer_replacement_rate, DEFAULT_MONTH_CONFIG.trainer_replacement_rate)),
        assistant_replacement_rate: Math.max(0, toNum(raw.assistant_replacement_rate, DEFAULT_MONTH_CONFIG.assistant_replacement_rate)),
        tournament_day_rate: Math.max(0, toNum(raw.tournament_day_rate, DEFAULT_MONTH_CONFIG.tournament_day_rate)),
        tax_rate: Math.min(0.5, Math.max(0, toNum(raw.tax_rate, DEFAULT_MONTH_CONFIG.tax_rate))),
        notes: raw.notes || ''
    };
}

function computeSalaryRow(row, config) {
    const isTrainer = row.role_type === 'ENTRENADOR';
    const replacementRate = isTrainer ? config.trainer_replacement_rate : config.assistant_replacement_rate;
    const absenceRate = isTrainer ? config.trainer_session_rate : config.assistant_session_rate;

    const baseSalary = Math.max(0, toNum(row.base_salary, 0));
    const replacementsCount = Math.max(0, toInt(row.replacements_count, 0));
    const absencesCount = Math.max(0, toInt(row.absences_count, 0));
    const tournamentDays = Math.max(0, toInt(row.tournament_days, 0));
    const bonus = Math.max(0, toNum(row.bonus, 0));
    const extraDiscount = Math.max(0, toNum(row.extra_discount, 0));
    const applyTax = Boolean(row.apply_tax);
    const isActive = row.is_active !== false;

    const replacementsAmount = Math.round(replacementsCount * replacementRate);
    const absencesDiscount = Math.round(absencesCount * absenceRate);
    const tournamentsAmount = Math.round(tournamentDays * config.tournament_day_rate);

    const liquidToPay = Math.max(
        0,
        Math.round(baseSalary + replacementsAmount + tournamentsAmount + bonus - absencesDiscount - extraDiscount)
    );

    const divisor = Math.max(0.1, 1 - config.tax_rate);
    const grossAmount = applyTax ? Math.round(liquidToPay / divisor) : liquidToPay;
    const taxAmount = Math.max(0, grossAmount - liquidToPay);

    return {
        ...row,
        categories_count: toNum(row.categories_count, 1),
        base_salary: baseSalary,
        replacements_count: replacementsCount,
        absences_count: absencesCount,
        tournament_days: tournamentDays,
        bonus,
        extra_discount: extraDiscount,
        apply_tax: applyTax,
        is_active: isActive,
        replacements_amount: replacementsAmount,
        absences_discount: absencesDiscount,
        tournaments_amount: tournamentsAmount,
        liquid_to_pay: liquidToPay,
        tax_amount: taxAmount,
        club_cost: grossAmount
    };
}

function computeMonthSnapshot(rawConfig, rawSalaries = [], rawExpenses = [], rawExtras = []) {
    const config = normalizeMonthConfig(rawConfig, rawConfig.period);

    const incomeNormal = Math.round(config.players_normal * config.fee_normal);
    const incomeTc = Math.round(config.players_tc * config.fee_tc);
    const incomeMini = Math.round(config.players_mini * config.fee_mini);
    const incomeMatriculas = Math.round(config.matriculas_count * config.fee_matricula);

    const totalPayingPlayers = config.players_normal + config.players_tc + config.players_mini;
    const totalPlayers = totalPayingPlayers + config.players_becados;
    const monthlyTuitionIncome = incomeNormal + incomeTc + incomeMini + incomeMatriculas;

    const salaries = rawSalaries.map(s => computeSalaryRow(s, config));
    const activeSalaries = salaries.filter(s => s.is_active);
    const salariesLiquidTotal = activeSalaries.reduce((acc, s) => acc + s.liquid_to_pay, 0);
    const salariesTaxTotal = activeSalaries.reduce((acc, s) => acc + s.tax_amount, 0);
    const salariesClubCostTotal = activeSalaries.reduce((acc, s) => acc + s.club_cost, 0);

    const expenses = rawExpenses.map(e => ({
        ...e,
        amount: Math.max(0, toNum(e.amount, 0)),
        is_recurring: e.is_recurring !== false,
        is_active: e.is_active !== false
    }));
    const activeExpenses = expenses.filter(e => e.is_active);
    const clubExpensesTotal = activeExpenses.reduce((acc, e) => acc + e.amount, 0);

    const expensesByCategory = activeExpenses.reduce((acc, e) => {
        const cat = e.category || 'OTROS';
        acc[cat] = (acc[cat] || 0) + e.amount;
        return acc;
    }, {});

    const extras = rawExtras.map(x => ({
        ...x,
        amount: Math.max(0, toNum(x.amount, 0))
    }));
    const extraIncomeTotal = extras
        .filter(x => x.movement_type === 'INGRESO')
        .reduce((acc, x) => acc + x.amount, 0);
    const extraExpenseTotal = extras
        .filter(x => x.movement_type === 'EGRESO')
        .reduce((acc, x) => acc + x.amount, 0);

    const totalIncome = monthlyTuitionIncome + extraIncomeTotal;
    const totalExpenses = salariesClubCostTotal + clubExpensesTotal + extraExpenseTotal;
    const netBalance = totalIncome - totalExpenses;

    return {
        period: config.period,
        config,
        salaries,
        expenses,
        extras,
        summary: {
            players: {
                normal: config.players_normal,
                tc: config.players_tc,
                mini: config.players_mini,
                becados: config.players_becados,
                matriculas: config.matriculas_count,
                paying: totalPayingPlayers,
                total: totalPlayers
            },
            income: {
                normal: incomeNormal,
                tc: incomeTc,
                mini: incomeMini,
                matriculas: incomeMatriculas,
                tuition_total: monthlyTuitionIncome,
                extras_total: extraIncomeTotal,
                total: totalIncome
            },
            expenses: {
                salaries_liquid: salariesLiquidTotal,
                salaries_tax: salariesTaxTotal,
                salaries_total: salariesClubCostTotal,
                active_staff_count: activeSalaries.length,
                club_expenses_total: clubExpensesTotal,
                by_category: expensesByCategory,
                extras_total: extraExpenseTotal,
                total: totalExpenses
            },
            net_balance: netBalance
        }
    };
}

async function getTemplateData(client, excludePeriod = null) {
    const latestRes = await client.query(
        excludePeriod
            ? 'SELECT * FROM finance_months WHERE period != $1 ORDER BY period DESC LIMIT 1'
            : 'SELECT * FROM finance_months ORDER BY period DESC LIMIT 1',
        excludePeriod ? [excludePeriod] : []
    );

    if (latestRes.rows.length > 0) {
        const ref = latestRes.rows[0];
        const [salRes, expRes] = await Promise.all([
            client.query('SELECT * FROM finance_salaries WHERE period = $1 AND is_active = TRUE ORDER BY id ASC', [ref.period]),
            client.query('SELECT * FROM finance_expenses WHERE period = $1 AND is_recurring = TRUE AND is_active = TRUE ORDER BY id ASC', [ref.period])
        ]);

        return {
            config: normalizeMonthConfig(ref),
            salaries: salRes.rows.map(s => ({
                staff_name: s.staff_name,
                role_type: s.role_type,
                role_label: s.role_label,
                categories_desc: s.categories_desc,
                categories_count: s.categories_count,
                base_salary: toNum(s.base_salary, 0),
                replacements_count: 0,
                absences_count: 0,
                tournament_days: 0,
                bonus: 0,
                extra_discount: 0,
                apply_tax: Boolean(s.apply_tax),
                is_active: true,
                notes: s.notes || ''
            })),
            expenses: expRes.rows.map(e => ({
                name: e.name,
                category: e.category,
                amount: toNum(e.amount, 0),
                is_recurring: true,
                is_active: true,
                notes: e.notes || ''
            }))
        };
    }

    return {
        config: { ...DEFAULT_MONTH_CONFIG },
        salaries: DEFAULT_SALARIES.map(s => ({
            ...s,
            replacements_count: 0,
            absences_count: 0,
            tournament_days: 0,
            bonus: 0,
            extra_discount: 0,
            is_active: true,
            notes: ''
        })),
        expenses: DEFAULT_CLUB_EXPENSES.map(e => ({ ...e, is_active: true }))
    };
}

async function insertMonthFromTemplate(client, period, template) {
    const c = normalizeMonthConfig(template.config, period);
    const monthInsert = await client.query(
        `INSERT INTO finance_months (
            period, players_normal, fee_normal, players_tc, fee_tc, players_mini, fee_mini,
            players_becados, matriculas_count, fee_matricula,
            trainer_session_rate, assistant_session_rate,
            trainer_replacement_rate, assistant_replacement_rate,
            tournament_day_rate, tax_rate, notes
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
        ON CONFLICT (period) DO NOTHING
        RETURNING *`,
        [
            period, c.players_normal, c.fee_normal, c.players_tc, c.fee_tc, c.players_mini, c.fee_mini,
            c.players_becados, c.matriculas_count, c.fee_matricula,
            c.trainer_session_rate, c.assistant_session_rate,
            c.trainer_replacement_rate, c.assistant_replacement_rate,
            c.tournament_day_rate, c.tax_rate, c.notes
        ]
    );

    if (monthInsert.rows.length > 0) {
        if (template.salaries && template.salaries.length > 0) {
            const salValues = [];
            const salPlaceholders = template.salaries.map((s, idx) => {
                const offset = idx * 15;
                salValues.push(
                    period, s.staff_name, s.role_type || 'ENTRENADOR', s.role_label || '', s.categories_desc || '',
                    toNum(s.categories_count, 1), toNum(s.base_salary, 0),
                    toInt(s.replacements_count, 0), toInt(s.absences_count, 0), toInt(s.tournament_days, 0),
                    toNum(s.bonus, 0), toNum(s.extra_discount, 0), Boolean(s.apply_tax), s.is_active !== false, s.notes || ''
                );
                return `(${Array.from({ length: 15 }, (_, k) => `$${offset + k + 1}`).join(',')})`;
            }).join(',');

            await client.query(
                `INSERT INTO finance_salaries (
                    period, staff_name, role_type, role_label, categories_desc, categories_count,
                    base_salary, replacements_count, absences_count, tournament_days,
                    bonus, extra_discount, apply_tax, is_active, notes
                ) VALUES ${salPlaceholders}`,
                salValues
            );
        }

        if (template.expenses && template.expenses.length > 0) {
            const expValues = [];
            const expPlaceholders = template.expenses.map((e, idx) => {
                const offset = idx * 7;
                expValues.push(
                    period, e.name, e.category || 'INFRAESTRUCTURA', toNum(e.amount, 0),
                    e.is_recurring !== false, e.is_active !== false, e.notes || ''
                );
                return `(${Array.from({ length: 7 }, (_, k) => `$${offset + k + 1}`).join(',')})`;
            }).join(',');

            await client.query(
                `INSERT INTO finance_expenses (period, name, category, amount, is_recurring, is_active, notes)
                 VALUES ${expPlaceholders}`,
                expValues
            );
        }
    }
}

async function fetchFullMonth(client, period) {
    const [mRes, sRes, eRes, xRes] = await Promise.all([
        client.query('SELECT * FROM finance_months WHERE period = $1', [period]),
        client.query('SELECT * FROM finance_salaries WHERE period = $1 ORDER BY role_type ASC, id ASC', [period]),
        client.query('SELECT * FROM finance_expenses WHERE period = $1 ORDER BY category ASC, id ASC', [period]),
        client.query('SELECT *, TO_CHAR(movement_date, \'YYYY-MM-DD\') as movement_date_iso FROM finance_extras WHERE period = $1 ORDER BY movement_date DESC, id DESC', [period])
    ]);

    if (mRes.rows.length === 0) return null;

    const extras = xRes.rows.map(r => ({
        ...r,
        movement_date: r.movement_date_iso || r.movement_date
    }));

    return computeMonthSnapshot(mRes.rows[0], sRes.rows, eRes.rows, extras);
}

/**
 * GET /api/finance/month/:period
 * Obtiene (o inicializa desde plantilla) el presupuesto completo de un mes.
 */
exports.getMonthFinance = async (req, res) => {
    const { period } = req.params;
    if (!isValidPeriod(period)) {
        return res.status(400).json({ error: 'Formato de período inválido. Usa YYYY-MM.' });
    }

    try {
        await ensureFinanceSchema();
        const client = await pool.connect();
        try {
            let snapshot = await fetchFullMonth(client, period);
            if (!snapshot) {
                await client.query('BEGIN');
                const template = await getTemplateData(client, period);
                await insertMonthFromTemplate(client, period, template);
                await client.query('COMMIT');
                snapshot = await fetchFullMonth(client, period);
            }
            res.json(snapshot);
        } catch (err) {
            await client.query('ROLLBACK').catch(() => {});
            throw err;
        } finally {
            client.release();
        }
    } catch (err) {
        console.error('Error en getMonthFinance:', err.message);
        res.status(500).json({ error: 'Error al cargar finanzas del mes', details: err.message });
    }
};

/**
 * PUT /api/finance/month/:period
 * Actualiza cantidades de jugadores, valores de mensualidad y parámetros de sueldo del mes.
 */
exports.updateMonthConfig = async (req, res) => {
    const { period } = req.params;
    if (!isValidPeriod(period)) {
        return res.status(400).json({ error: 'Formato de período inválido. Usa YYYY-MM.' });
    }

    try {
        await ensureFinanceSchema();
        const existingRes = await pool.query('SELECT * FROM finance_months WHERE period = $1', [period]);
        if (existingRes.rows.length === 0) {
            const client = await pool.connect();
            try {
                await client.query('BEGIN');
                const template = await getTemplateData(client, period);
                await insertMonthFromTemplate(client, period, template);
                await client.query('COMMIT');
            } catch (err) {
                await client.query('ROLLBACK').catch(() => {});
                throw err;
            } finally {
                client.release();
            }
        }

        const currentRes = await pool.query('SELECT * FROM finance_months WHERE period = $1', [period]);
        const merged = normalizeMonthConfig({ ...currentRes.rows[0], ...req.body }, period);

        await pool.query(
            `UPDATE finance_months SET
                players_normal = $2,
                fee_normal = $3,
                players_tc = $4,
                fee_tc = $5,
                players_mini = $6,
                fee_mini = $7,
                players_becados = $8,
                matriculas_count = $9,
                fee_matricula = $10,
                trainer_session_rate = $11,
                assistant_session_rate = $12,
                trainer_replacement_rate = $13,
                assistant_replacement_rate = $14,
                tournament_day_rate = $15,
                tax_rate = $16,
                notes = $17,
                updated_at = CURRENT_TIMESTAMP
            WHERE period = $1`,
            [
                period, merged.players_normal, merged.fee_normal, merged.players_tc, merged.fee_tc,
                merged.players_mini, merged.fee_mini, merged.players_becados, merged.matriculas_count, merged.fee_matricula,
                merged.trainer_session_rate, merged.assistant_session_rate,
                merged.trainer_replacement_rate, merged.assistant_replacement_rate,
                merged.tournament_day_rate, merged.tax_rate, merged.notes
            ]
        );

        const snapshot = await fetchFullMonth(pool, period);
        res.json(snapshot);
    } catch (err) {
        console.error('Error en updateMonthConfig:', err.message);
        res.status(500).json({ error: 'Error al actualizar configuración del mes' });
    }
};

/**
 * POST /api/finance/month/:period/salaries
 */
exports.createSalary = async (req, res) => {
    const { period } = req.params;
    if (!isValidPeriod(period)) {
        return res.status(400).json({ error: 'Período inválido.' });
    }

    const {
        staff_name, role_type, role_label, categories_desc, categories_count,
        base_salary, replacements_count, absences_count, tournament_days,
        bonus, extra_discount, apply_tax, is_active, notes
    } = req.body;

    if (!staff_name || !String(staff_name).trim()) {
        return res.status(400).json({ error: 'El nombre es obligatorio.' });
    }

    try {
        await ensureFinanceSchema();
        await pool.query(
            `INSERT INTO finance_salaries (
                period, staff_name, role_type, role_label, categories_desc, categories_count,
                base_salary, replacements_count, absences_count, tournament_days,
                bonus, extra_discount, apply_tax, is_active, notes
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
            [
                period,
                String(staff_name).trim(),
                role_type || 'ENTRENADOR',
                (role_label || '').trim(),
                (categories_desc || '').trim(),
                toNum(categories_count, 1),
                Math.max(0, toNum(base_salary, 0)),
                Math.max(0, toInt(replacements_count, 0)),
                Math.max(0, toInt(absences_count, 0)),
                Math.max(0, toInt(tournament_days, 0)),
                Math.max(0, toNum(bonus, 0)),
                Math.max(0, toNum(extra_discount, 0)),
                Boolean(apply_tax),
                is_active !== false,
                notes || ''
            ]
        );

        const snapshot = await fetchFullMonth(pool, period);
        res.status(201).json(snapshot);
    } catch (err) {
        console.error('Error en createSalary:', err.message);
        res.status(500).json({ error: 'Error al agregar sueldo' });
    }
};

/**
 * PUT /api/finance/salaries/:id
 */
exports.updateSalary = async (req, res) => {
    const { id } = req.params;
    try {
        await ensureFinanceSchema();
        const existingRes = await pool.query('SELECT * FROM finance_salaries WHERE id = $1', [id]);
        if (existingRes.rows.length === 0) {
            return res.status(404).json({ error: 'Registro de sueldo no encontrado' });
        }
        const cur = existingRes.rows[0];
        const b = req.body;

        await pool.query(
            `UPDATE finance_salaries SET
                staff_name = $2,
                role_type = $3,
                role_label = $4,
                categories_desc = $5,
                categories_count = $6,
                base_salary = $7,
                replacements_count = $8,
                absences_count = $9,
                tournament_days = $10,
                bonus = $11,
                extra_discount = $12,
                apply_tax = $13,
                is_active = $14,
                notes = $15
            WHERE id = $1`,
            [
                id,
                b.staff_name !== undefined ? String(b.staff_name).trim() : cur.staff_name,
                b.role_type !== undefined ? b.role_type : cur.role_type,
                b.role_label !== undefined ? String(b.role_label).trim() : cur.role_label,
                b.categories_desc !== undefined ? String(b.categories_desc).trim() : cur.categories_desc,
                b.categories_count !== undefined ? toNum(b.categories_count, 1) : cur.categories_count,
                b.base_salary !== undefined ? Math.max(0, toNum(b.base_salary, 0)) : cur.base_salary,
                b.replacements_count !== undefined ? Math.max(0, toInt(b.replacements_count, 0)) : cur.replacements_count,
                b.absences_count !== undefined ? Math.max(0, toInt(b.absences_count, 0)) : cur.absences_count,
                b.tournament_days !== undefined ? Math.max(0, toInt(b.tournament_days, 0)) : cur.tournament_days,
                b.bonus !== undefined ? Math.max(0, toNum(b.bonus, 0)) : cur.bonus,
                b.extra_discount !== undefined ? Math.max(0, toNum(b.extra_discount, 0)) : cur.extra_discount,
                b.apply_tax !== undefined ? Boolean(b.apply_tax) : cur.apply_tax,
                b.is_active !== undefined ? Boolean(b.is_active) : cur.is_active,
                b.notes !== undefined ? String(b.notes) : cur.notes
            ]
        );

        const snapshot = await fetchFullMonth(pool, cur.period);
        res.json(snapshot);
    } catch (err) {
        console.error('Error en updateSalary:', err.message);
        res.status(500).json({ error: 'Error al actualizar sueldo' });
    }
};

/**
 * DELETE /api/finance/salaries/:id
 */
exports.deleteSalary = async (req, res) => {
    const { id } = req.params;
    try {
        await ensureFinanceSchema();
        const delRes = await pool.query('DELETE FROM finance_salaries WHERE id = $1 RETURNING period', [id]);
        if (delRes.rows.length === 0) {
            return res.status(404).json({ error: 'Registro de sueldo no encontrado' });
        }
        const snapshot = await fetchFullMonth(pool, delRes.rows[0].period);
        res.json(snapshot);
    } catch (err) {
        console.error('Error en deleteSalary:', err.message);
        res.status(500).json({ error: 'Error al eliminar sueldo' });
    }
};

/**
 * POST /api/finance/month/:period/expenses
 */
exports.createExpense = async (req, res) => {
    const { period } = req.params;
    if (!isValidPeriod(period)) {
        return res.status(400).json({ error: 'Período inválido.' });
    }
    const { name, category, amount, is_recurring, is_active, notes } = req.body;
    if (!name || !String(name).trim()) {
        return res.status(400).json({ error: 'El nombre del gasto es obligatorio.' });
    }

    try {
        await ensureFinanceSchema();
        await pool.query(
            `INSERT INTO finance_expenses (period, name, category, amount, is_recurring, is_active, notes)
             VALUES ($1,$2,$3,$4,$5,$6,$7)`,
            [
                period,
                String(name).trim(),
                category || 'OPERACION',
                Math.max(0, toNum(amount, 0)),
                is_recurring !== false,
                is_active !== false,
                notes || ''
            ]
        );

        const snapshot = await fetchFullMonth(pool, period);
        res.status(201).json(snapshot);
    } catch (err) {
        console.error('Error en createExpense:', err.message);
        res.status(500).json({ error: 'Error al crear gasto' });
    }
};

/**
 * PUT /api/finance/expenses/:id
 */
exports.updateExpense = async (req, res) => {
    const { id } = req.params;
    try {
        await ensureFinanceSchema();
        const existingRes = await pool.query('SELECT * FROM finance_expenses WHERE id = $1', [id]);
        if (existingRes.rows.length === 0) {
            return res.status(404).json({ error: 'Gasto no encontrado' });
        }
        const cur = existingRes.rows[0];
        const b = req.body;

        await pool.query(
            `UPDATE finance_expenses SET
                name = $2,
                category = $3,
                amount = $4,
                is_recurring = $5,
                is_active = $6,
                notes = $7
            WHERE id = $1`,
            [
                id,
                b.name !== undefined ? String(b.name).trim() : cur.name,
                b.category !== undefined ? b.category : cur.category,
                b.amount !== undefined ? Math.max(0, toNum(b.amount, 0)) : cur.amount,
                b.is_recurring !== undefined ? Boolean(b.is_recurring) : cur.is_recurring,
                b.is_active !== undefined ? Boolean(b.is_active) : cur.is_active,
                b.notes !== undefined ? String(b.notes) : cur.notes
            ]
        );

        const snapshot = await fetchFullMonth(pool, cur.period);
        res.json(snapshot);
    } catch (err) {
        console.error('Error en updateExpense:', err.message);
        res.status(500).json({ error: 'Error al actualizar gasto' });
    }
};

/**
 * DELETE /api/finance/expenses/:id
 */
exports.deleteExpense = async (req, res) => {
    const { id } = req.params;
    try {
        await ensureFinanceSchema();
        const delRes = await pool.query('DELETE FROM finance_expenses WHERE id = $1 RETURNING period', [id]);
        if (delRes.rows.length === 0) {
            return res.status(404).json({ error: 'Gasto no encontrado' });
        }
        const snapshot = await fetchFullMonth(pool, delRes.rows[0].period);
        res.json(snapshot);
    } catch (err) {
        console.error('Error en deleteExpense:', err.message);
        res.status(500).json({ error: 'Error al eliminar gasto' });
    }
};

/**
 * POST /api/finance/month/:period/extras
 * Agrega un ingreso o egreso extra con su descripción.
 */
exports.createExtra = async (req, res) => {
    const { period } = req.params;
    if (!isValidPeriod(period)) {
        return res.status(400).json({ error: 'Período inválido.' });
    }

    const { movement_type, description, category, amount, movement_date, notes } = req.body;
    const type = String(movement_type || '').toUpperCase();
    if (type !== 'INGRESO' && type !== 'EGRESO') {
        return res.status(400).json({ error: 'Tipo inválido. Debe ser INGRESO o EGRESO.' });
    }
    if (!description || !String(description).trim()) {
        return res.status(400).json({ error: 'La descripción es obligatoria.' });
    }

    const parsedAmount = Math.max(0, toNum(amount, 0));
    if (parsedAmount <= 0) {
        return res.status(400).json({ error: 'El monto debe ser mayor a 0.' });
    }

    const validDate = movement_date && /^\d{4}-\d{2}-\d{2}$/.test(movement_date)
        ? movement_date
        : `${period}-01`;

    try {
        await ensureFinanceSchema();
        await pool.query(
            `INSERT INTO finance_extras (period, movement_type, description, category, amount, movement_date, notes)
             VALUES ($1,$2,$3,$4,$5,$6,$7)`,
            [period, type, String(description).trim(), (category || 'GENERAL').trim(), parsedAmount, validDate, notes || '']
        );

        const snapshot = await fetchFullMonth(pool, period);
        res.status(201).json(snapshot);
    } catch (err) {
        console.error('Error en createExtra:', err.message);
        res.status(500).json({ error: 'Error al guardar movimiento extra' });
    }
};

/**
 * PUT /api/finance/extras/:id
 */
exports.updateExtra = async (req, res) => {
    const { id } = req.params;
    try {
        await ensureFinanceSchema();
        const existingRes = await pool.query('SELECT * FROM finance_extras WHERE id = $1', [id]);
        if (existingRes.rows.length === 0) {
            return res.status(404).json({ error: 'Movimiento extra no encontrado' });
        }
        const cur = existingRes.rows[0];
        const b = req.body;

        const nextType = b.movement_type ? String(b.movement_type).toUpperCase() : cur.movement_type;
        if (nextType !== 'INGRESO' && nextType !== 'EGRESO') {
            return res.status(400).json({ error: 'Tipo inválido.' });
        }

        await pool.query(
            `UPDATE finance_extras SET
                movement_type = $2,
                description = $3,
                category = $4,
                amount = $5,
                movement_date = $6,
                notes = $7
            WHERE id = $1`,
            [
                id,
                nextType,
                b.description !== undefined ? String(b.description).trim() : cur.description,
                b.category !== undefined ? String(b.category).trim() : cur.category,
                b.amount !== undefined ? Math.max(0, toNum(b.amount, 0)) : cur.amount,
                b.movement_date && /^\d{4}-\d{2}-\d{2}$/.test(b.movement_date) ? b.movement_date : cur.movement_date,
                b.notes !== undefined ? String(b.notes) : cur.notes
            ]
        );

        const snapshot = await fetchFullMonth(pool, cur.period);
        res.json(snapshot);
    } catch (err) {
        console.error('Error en updateExtra:', err.message);
        res.status(500).json({ error: 'Error al actualizar movimiento extra' });
    }
};

/**
 * DELETE /api/finance/extras/:id
 */
exports.deleteExtra = async (req, res) => {
    const { id } = req.params;
    try {
        await ensureFinanceSchema();
        const delRes = await pool.query('DELETE FROM finance_extras WHERE id = $1 RETURNING period', [id]);
        if (delRes.rows.length === 0) {
            return res.status(404).json({ error: 'Movimiento extra no encontrado' });
        }
        const snapshot = await fetchFullMonth(pool, delRes.rows[0].period);
        res.json(snapshot);
    } catch (err) {
        console.error('Error en deleteExtra:', err.message);
        res.status(500).json({ error: 'Error al eliminar movimiento extra' });
    }
};

/**
 * GET /api/finance/year-plan?year=2026&startMonth=1
 * Genera la proyección mes a mes hasta diciembre del año solicitado.
 */
exports.getYearPlan = async (req, res) => {
    const now = new Date();
    const year = Math.min(2100, Math.max(2020, toInt(req.query.year, now.getFullYear())));
    const startMonth = Math.min(12, Math.max(1, toInt(req.query.startMonth, 1)));

    try {
        await ensureFinanceSchema();
        const [monthsRes, salRes, expRes, extRes] = await Promise.all([
            pool.query('SELECT * FROM finance_months WHERE period LIKE $1 ORDER BY period ASC', [`${year}-%`]),
            pool.query('SELECT * FROM finance_salaries WHERE period LIKE $1 ORDER BY id ASC', [`${year}-%`]),
            pool.query('SELECT * FROM finance_expenses WHERE period LIKE $1 ORDER BY id ASC', [`${year}-%`]),
            pool.query('SELECT * FROM finance_extras WHERE period LIKE $1 ORDER BY id ASC', [`${year}-%`])
        ]);

        const fallbackTemplate = await getTemplateData(pool);

        const monthsByPeriod = new Map(monthsRes.rows.map(r => [r.period, r]));
        const salariesByPeriod = new Map();
        const expensesByPeriod = new Map();
        const extrasByPeriod = new Map();

        for (const s of salRes.rows) {
            if (!salariesByPeriod.has(s.period)) salariesByPeriod.set(s.period, []);
            salariesByPeriod.get(s.period).push(s);
        }
        for (const e of expRes.rows) {
            if (!expensesByPeriod.has(e.period)) expensesByPeriod.set(e.period, []);
            expensesByPeriod.get(e.period).push(e);
        }
        for (const x of extRes.rows) {
            if (!extrasByPeriod.has(x.period)) extrasByPeriod.set(x.period, []);
            extrasByPeriod.get(x.period).push(x);
        }

        let lastSeenTemplate = fallbackTemplate;
        const allMonths = [];

        for (let m = 1; m <= 12; m++) {
            const p = `${year}-${String(m).padStart(2, '0')}`;
            const savedMonth = monthsByPeriod.get(p);
            const extras = extrasByPeriod.get(p) || [];

            let snapshot;
            if (savedMonth) {
                const salaries = salariesByPeriod.get(p) || [];
                const expenses = expensesByPeriod.get(p) || [];
                snapshot = computeMonthSnapshot(savedMonth, salaries, expenses, extras);
                lastSeenTemplate = {
                    config: snapshot.config,
                    salaries: snapshot.salaries.filter(s => s.is_active).map(s => ({
                        ...s,
                        replacements_count: 0,
                        absences_count: 0,
                        tournament_days: 0,
                        bonus: 0,
                        extra_discount: 0
                    })),
                    expenses: snapshot.expenses.filter(e => e.is_recurring && e.is_active)
                };
            } else {
                snapshot = computeMonthSnapshot(
                    { ...lastSeenTemplate.config, period: p },
                    lastSeenTemplate.salaries,
                    lastSeenTemplate.expenses,
                    extras
                );
            }

            if (m >= startMonth) {
                allMonths.push({
                    month: m,
                    period: p,
                    configured: Boolean(savedMonth),
                    ...snapshot.summary
                });
            }
        }

        let cumulative = 0;
        const monthsWithCumulative = allMonths.map(item => {
            cumulative += item.net_balance;
            return {
                ...item,
                cumulative_balance: cumulative
            };
        });

        const totals = monthsWithCumulative.reduce((acc, item) => {
            acc.tuition_income += item.income.tuition_total;
            acc.extras_income += item.income.extras_total;
            acc.total_income += item.income.total;
            acc.salaries_expense += item.expenses.salaries_total;
            acc.club_expenses += item.expenses.club_expenses_total;
            acc.extras_expense += item.expenses.extras_total;
            acc.total_expenses += item.expenses.total;
            acc.net_balance += item.net_balance;
            return acc;
        }, {
            tuition_income: 0,
            extras_income: 0,
            total_income: 0,
            salaries_expense: 0,
            club_expenses: 0,
            extras_expense: 0,
            total_expenses: 0,
            net_balance: 0
        });

        res.json({
            year,
            startMonth,
            months: monthsWithCumulative,
            totals
        });
    } catch (err) {
        console.error('Error en getYearPlan:', err.message);
        res.status(500).json({ error: 'Error al generar plan anual' });
    }
};

/**
 * POST /api/finance/year-plan/apply
 * Aplica la configuración base (jugadores, sueldos base y gastos recurrentes)
 * desde un mes origen hacia el resto del año, preservando los extras de cada mes.
 */
exports.applyToRestOfYear = async (req, res) => {
    const { sourcePeriod, targetYear, fromMonth, overwriteExisting = true } = req.body;
    if (!isValidPeriod(sourcePeriod)) {
        return res.status(400).json({ error: 'Período origen inválido.' });
    }

    const [srcYearStr, srcMonthStr] = sourcePeriod.split('-');
    const year = Math.min(2100, Math.max(2020, toInt(targetYear, parseInt(srcYearStr, 10))));
    const defaultStart = year === parseInt(srcYearStr, 10) ? Math.min(12, parseInt(srcMonthStr, 10) + 1) : 1;
    const startM = Math.min(12, Math.max(1, toInt(fromMonth, defaultStart)));

    try {
        await ensureFinanceSchema();
        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            const srcSnap = await fetchFullMonth(client, sourcePeriod);
            if (!srcSnap) {
                await client.query('ROLLBACK');
                return res.status(404).json({ error: 'No existe el mes de origen.' });
            }

            const baseSalaries = srcSnap.salaries.filter(s => s.is_active).map(s => ({
                staff_name: s.staff_name,
                role_type: s.role_type,
                role_label: s.role_label,
                categories_desc: s.categories_desc,
                categories_count: s.categories_count,
                base_salary: s.base_salary,
                replacements_count: 0,
                absences_count: 0,
                tournament_days: 0,
                bonus: 0,
                extra_discount: 0,
                apply_tax: s.apply_tax,
                is_active: true,
                notes: s.notes || ''
            }));

            const recurringExpenses = srcSnap.expenses.filter(e => e.is_recurring && e.is_active);

            let updatedCount = 0;
            for (let m = startM; m <= 12; m++) {
                const targetPeriod = `${year}-${String(m).padStart(2, '0')}`;
                if (targetPeriod === sourcePeriod) continue;

                const existsRes = await client.query('SELECT id FROM finance_months WHERE period = $1', [targetPeriod]);
                if (existsRes.rows.length > 0 && !overwriteExisting) {
                    continue;
                }

                if (existsRes.rows.length > 0) {
                    await client.query('DELETE FROM finance_salaries WHERE period = $1', [targetPeriod]);
                    await client.query('DELETE FROM finance_expenses WHERE period = $1 AND is_recurring = TRUE', [targetPeriod]);
                    await client.query('DELETE FROM finance_months WHERE period = $1', [targetPeriod]);
                }

                await insertMonthFromTemplate(client, targetPeriod, {
                    config: srcSnap.config,
                    salaries: baseSalaries,
                    expenses: recurringExpenses
                });
                updatedCount++;
            }

            await client.query('COMMIT');
            res.json({
                message: `Plan aplicado a ${updatedCount} mes(es) del año ${year}.`,
                updatedCount
            });
        } catch (err) {
            await client.query('ROLLBACK').catch(() => {});
            throw err;
        } finally {
            client.release();
        }
    } catch (err) {
        console.error('Error en applyToRestOfYear:', err.message);
        res.status(500).json({ error: 'Error al aplicar el plan al resto del año' });
    }
};

module.exports._internals = {
    computeSalaryRow,
    computeMonthSnapshot,
    normalizeMonthConfig,
    isValidPeriod
};
