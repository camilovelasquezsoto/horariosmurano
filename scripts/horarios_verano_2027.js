/**
 * HORARIO DE VERANO 2027 - MURANO PUERTO MONTT (Centro Deportivo Austral)
 * Notas: Break 13:30-17:30 | Minivóley 10:30-11:30 | Cancha 2 libre
 *
 * Uso:
 *   node scripts/horarios_verano_2027.js          → aplica directo a la BD de DATABASE_URL
 *   node scripts/horarios_verano_2027.js --sql    → imprime el SQL (para Supabase SQL Editor)
 */

const GYMS = [
    { id: 1, name: 'Cancha 1 - Centro Deportivo Austral' },
    { id: 2, name: 'Cancha 2 - Centro Deportivo Austral' },
    { id: 3, name: 'Cancha 3 - Centro Deportivo Austral' }
];
const GYM_ADDRESS = 'https://maps.app.goo.gl/LfqacjRLMdnHS1oi9';
const GYM_IMAGE = '/fotos_gym/fotogimnasio.png';

const DEFAULT_CAT_IMG = '/fotos_categorias/imagenpredeterminada.png';
const DEFAULT_PROF_IMG = '/profesores/fotopredeterminadaprofe.png';

const PROFES = {
    ana:       { name: 'Ana María Hernández Raipán',        img: DEFAULT_PROF_IMG },
    francisco: { name: 'Francisco Javier Beltran Gomez',    img: '/profesores/francisco.png' },
    francisca: { name: 'Francisca Consuelo Rubio Martínez', img: DEFAULT_PROF_IMG },
    vicente:   { name: 'Vicente Agustín Velásquez Soto',    img: DEFAULT_PROF_IMG },
    yeison:    { name: 'Yeison Matias Huenchur Alvarez',    img: DEFAULT_PROF_IMG },
    nicolas:   { name: 'Nicolás Angulo',                    img: DEFAULT_PROF_IMG },
    jorge:     { name: 'Jorge Nicolas Coronado Mancilla',   img: '/profesores/jorge.png' },
    moises:    { name: 'Moises Abraham Aguilera Gonzalez',  img: DEFAULT_PROF_IMG },
    sergio:    { name: 'Sergio Andres Velásquez Gonzalez',  img: '/profesores/sergio.png' }
};

// Escuela de Verano no tiene profesor definido aún (trainer = null → no aparece en "Profesores")
const CATEGORIES = [
    { name: 'Escuela de Verano', profe: null,        image_url: DEFAULT_CAT_IMG },
    { name: 'Minivoley',         profe: 'ana',       image_url: DEFAULT_CAT_IMG },
    { name: 'U12 G1 Damas',      profe: 'francisco', image_url: '/fotos_categorias/u12damas.png' },
    { name: 'U12 G2 Damas',      profe: 'francisca', image_url: '/fotos_categorias/u12damas.png' },
    { name: 'U14 G1 Damas',      profe: 'francisco', image_url: '/fotos_categorias/u14adamas.png' },
    { name: 'U14 G2 Damas',      profe: 'ana',       image_url: '/fotos_categorias/u14adamas.png' },
    { name: 'U14 Varones',       profe: 'yeison',    image_url: DEFAULT_CAT_IMG },
    { name: 'U16 G1 Damas',      profe: 'vicente',   image_url: '/fotos_categorias/u16adamas.png' },
    { name: 'U16 G2 Damas',      profe: 'nicolas',   image_url: '/fotos_categorias/u16bdamas.png' },
    { name: 'U16 Varones',       profe: 'jorge',     image_url: '/fotos_categorias/u16varones.png' },
    { name: 'U18 G1 Damas',      profe: 'vicente',   image_url: '/fotos_categorias/u18damas.png' },
    { name: 'U18 G2 Damas',      profe: 'sergio',    image_url: '/fotos_categorias/u18damas.png' },
    { name: 'U18 Varones',       profe: 'moises',    image_url: '/fotos_categorias/u18varones.png' },
    { name: 'TC Damas',          profe: 'sergio',    image_url: '/fotos_categorias/TCdamas.png' },
    { name: 'TC Varones',        profe: 'francisco', image_url: '/fotos_categorias/TCvarones.png' }
];

const B1 = ['09:00', '10:30'];
const B2 = ['10:30', '12:00'];
const B3 = ['12:00', '13:30'];
const B4 = ['17:30', '19:00'];
const B5 = ['19:00', '20:30'];
const B6 = ['20:30', '22:00'];
const MINI = ['10:30', '11:30'];

// [día, cancha, bloque, categoría]  ("Sin asignación" no se inserta)
const TRAININGS = [
    // LUNES
    ['Lunes', 1, B1, 'Escuela de Verano'],
    ['Lunes', 1, B2, 'U16 G1 Damas'],
    ['Lunes', 1, B3, 'U18 G1 Damas'],
    ['Lunes', 1, B4, 'U14 Varones'],
    ['Lunes', 1, B5, 'U18 Varones'],
    ['Lunes', 1, B6, 'TC Varones'],
    ['Lunes', 3, B1, 'Escuela de Verano'],
    ['Lunes', 3, MINI, 'Minivoley'],
    ['Lunes', 3, B3, 'U14 G2 Damas'],
    ['Lunes', 3, B4, 'U18 G2 Damas'],
    ['Lunes', 3, B6, 'TC Damas'],

    // MARTES
    ['Martes', 1, B1, 'U14 G2 Damas'],
    ['Martes', 1, B2, 'U14 G1 Damas'],
    ['Martes', 1, B3, 'U12 G2 Damas'],
    ['Martes', 1, B4, 'U16 G2 Damas'],
    ['Martes', 1, B5, 'U18 G1 Damas'],
    ['Martes', 1, B6, 'TC Varones'],
    ['Martes', 3, B1, 'U12 G1 Damas'],
    ['Martes', 3, MINI, 'Minivoley'],
    ['Martes', 3, B3, 'U16 G1 Damas'],
    ['Martes', 3, B5, 'U16 Varones'],

    // MIÉRCOLES
    ['Miércoles', 1, B1, 'Escuela de Verano'],
    ['Miércoles', 1, B3, 'U12 G1 Damas'],
    ['Miércoles', 1, B4, 'U14 Varones'],
    ['Miércoles', 1, B5, 'U18 G2 Damas'],
    ['Miércoles', 1, B6, 'TC Damas'],
    ['Miércoles', 3, B1, 'Escuela de Verano'],
    ['Miércoles', 3, B3, 'U12 G2 Damas'],
    ['Miércoles', 3, B5, 'U16 Varones'],
    ['Miércoles', 3, B6, 'U18 Varones'],

    // JUEVES
    ['Jueves', 1, B1, 'U14 G2 Damas'],
    ['Jueves', 1, B2, 'U16 G1 Damas'],
    ['Jueves', 1, B3, 'U18 G1 Damas'],
    ['Jueves', 1, B5, 'U18 Varones'],
    ['Jueves', 1, B6, 'TC Varones'],
    ['Jueves', 3, B1, 'U14 G1 Damas'],
    ['Jueves', 3, MINI, 'Minivoley'],
    ['Jueves', 3, B3, 'U16 G2 Damas'],
    ['Jueves', 3, B5, 'U14 Varones'],

    // VIERNES
    ['Viernes', 1, B1, 'Escuela de Verano'],
    ['Viernes', 1, B2, 'U14 G1 Damas'],
    ['Viernes', 1, B3, 'U12 G2 Damas'],
    ['Viernes', 1, B5, 'U16 Varones'],
    ['Viernes', 1, B6, 'TC Damas'],
    ['Viernes', 3, B1, 'Escuela de Verano'],
    ['Viernes', 3, B2, 'U16 G2 Damas'],
    ['Viernes', 3, B3, 'U12 G1 Damas'],
    ['Viernes', 3, B5, 'U18 G2 Damas']
];

function validate() {
    const names = new Set(CATEGORIES.map(c => c.name));
    const seen = new Set();
    for (const [day, gym, [start], cat] of TRAININGS) {
        if (!names.has(cat)) throw new Error(`Categoría desconocida: ${cat}`);
        const key = `${day}|${gym}|${start}`;
        if (seen.has(key)) throw new Error(`Bloque duplicado: ${key}`);
        seen.add(key);
    }
}

function q(v) {
    if (v === null || v === undefined) return 'NULL';
    return `'${String(v).replace(/'/g, "''")}'`;
}

function buildSql() {
    validate();
    const lines = [];
    lines.push('-- ==========================================================');
    lines.push('-- HORARIO DE VERANO 2027 - MURANO PUERTO MONTT (Centro Deportivo Austral)');
    lines.push(`-- ${CATEGORIES.length} categorías · ${TRAININGS.length} bloques · Break 13:30-17:30 · Cancha 2 libre`);
    lines.push('-- Pega y ejecuta este script completo en Supabase → SQL Editor → Run');
    lines.push('-- (Generado con: node scripts/horarios_verano_2027.js --sql)');
    lines.push('-- ==========================================================');
    lines.push('');
    lines.push('BEGIN;');
    lines.push('');
    lines.push('ALTER TABLE categories ADD COLUMN IF NOT EXISTS trainer_name VARCHAR(255);');
    lines.push('ALTER TABLE categories ADD COLUMN IF NOT EXISTS image_url VARCHAR(500);');
    lines.push('ALTER TABLE categories ADD COLUMN IF NOT EXISTS trainer_image_url VARCHAR(500);');
    lines.push('ALTER TABLE trainings ADD COLUMN IF NOT EXISTS end_time TIME;');
    lines.push('ALTER TABLE trainings ALTER COLUMN end_time DROP NOT NULL;');
    lines.push('');
    lines.push('-- 1. Canchas (la Cancha 2 se mantiene, pero queda libre esta temporada)');
    lines.push('INSERT INTO gyms (id, name, address, image_url) VALUES');
    lines.push(GYMS.map(g => `    (${g.id}, ${q(g.name)}, ${q(GYM_ADDRESS)}, ${q(GYM_IMAGE)})`).join(',\n'));
    lines.push('ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, address = EXCLUDED.address, image_url = EXCLUDED.image_url;');
    lines.push("SELECT setval(pg_get_serial_sequence('gyms', 'id'), COALESCE((SELECT MAX(id) FROM gyms), 1));");
    lines.push('');
    lines.push('-- 2. Limpiar horarios anteriores (los favoritos apuntan a bloques antiguos y se reinician)');
    lines.push('TRUNCATE TABLE favorites, trainings, categories RESTART IDENTITY CASCADE;');
    lines.push('');
    lines.push('-- 3. Categorías y profesores de verano');
    lines.push('INSERT INTO categories (name, trainer_name, image_url, trainer_image_url) VALUES');
    lines.push(CATEGORIES.map(c => {
        const p = c.profe ? PROFES[c.profe] : null;
        return `    (${q(c.name)}, ${q(p ? p.name : null)}, ${q(c.image_url)}, ${q(p ? p.img : null)})`;
    }).join(',\n') + ';');
    lines.push('');
    lines.push('-- 4. Bloques de entrenamiento');
    lines.push('INSERT INTO trainings (gym_id, category_id, day_of_week, start_time, end_time)');
    lines.push('SELECT v.gym_id, c.id, v.day_of_week, v.start_time::time, v.end_time::time');
    lines.push('FROM (VALUES');
    lines.push(TRAININGS.map(([day, gym, [start, end], cat]) =>
        `    (${gym}, ${q(cat)}, ${q(day)}, ${q(start)}, ${q(end)})`
    ).join(',\n'));
    lines.push(') AS v(gym_id, category_name, day_of_week, start_time, end_time)');
    lines.push('JOIN categories c ON c.name = v.category_name;');
    lines.push('');
    lines.push('COMMIT;');
    lines.push('');
    lines.push(`-- Verificación: debe mostrar ${CATEGORIES.length} categorías y ${TRAININGS.length} bloques`);
    lines.push('SELECT (SELECT COUNT(*) FROM categories) AS categorias, (SELECT COUNT(*) FROM trainings) AS bloques;');
    return lines.join('\n') + '\n';
}

async function applyToDb() {
    const pool = require('../src/config/db');
    try {
        await pool.query(buildSql());
        const r = await pool.query('SELECT (SELECT COUNT(*) FROM categories) AS c, (SELECT COUNT(*) FROM trainings) AS t');
        console.log(`✅ Horario de verano 2027 aplicado: ${r.rows[0].c} categorías y ${r.rows[0].t} bloques.`);
    } catch (err) {
        console.error('❌ Error aplicando horario de verano:', err.message);
        process.exitCode = 1;
    } finally {
        await pool.end();
    }
}

module.exports = { GYMS, CATEGORIES, PROFES, TRAININGS, buildSql };

if (require.main === module) {
    if (process.argv.includes('--sql')) {
        process.stdout.write(buildSql());
    } else {
        applyToDb();
    }
}
