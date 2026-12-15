const pool = require('../src/config/db');

const GYMS = [
    {
        id: 1,
        name: 'Cancha 1 - Centro Deportivo Austral',
        address: 'https://maps.app.goo.gl/LfqacjRLMdnHS1oi9',
        image_url: '/fotos_gym/fotogimnasio.png'
    },
    {
        id: 2,
        name: 'Cancha 2 - Centro Deportivo Austral',
        address: 'https://maps.app.goo.gl/LfqacjRLMdnHS1oi9',
        image_url: '/fotos_gym/fotogimnasio.png'
    },
    {
        id: 3,
        name: 'Cancha 3 - Centro Deportivo Austral',
        address: 'https://maps.app.goo.gl/LfqacjRLMdnHS1oi9',
        image_url: '/fotos_gym/fotogimnasio.png'
    }
];

const CATEGORIES = [
    { name: 'Minivoley',    trainer_name: 'Ana María Hernández Raipán',        image_url: '/fotos_categorias/imagenpredeterminada.png', trainer_image_url: '/profesores/fotopredeterminadaprofe.png' },
    { name: 'U12 G1 Damas', trainer_name: 'Francisco Javier Beltran Gomez',    image_url: '/fotos_categorias/u12damas.png',             trainer_image_url: '/profesores/francisco.png' },
    { name: 'U12 G2 Damas', trainer_name: 'Francisca Consuelo Rubio Martínez', image_url: '/fotos_categorias/u12damas.png',             trainer_image_url: '/profesores/fotopredeterminadaprofe.png' },
    { name: 'U14 G1 Damas', trainer_name: 'Vicente Agustín Velásquez Soto',    image_url: '/fotos_categorias/u14adamas.png',            trainer_image_url: '/profesores/fotopredeterminadaprofe.png' },
    { name: 'U14 G2 Damas', trainer_name: 'Ana María Hernández Raipán',        image_url: '/fotos_categorias/u14adamas.png',            trainer_image_url: '/profesores/fotopredeterminadaprofe.png' },
    { name: 'U14 Varones',  trainer_name: 'Yeison Matias Guenchur Alvarez',    image_url: '/fotos_categorias/imagenpredeterminada.png', trainer_image_url: '/profesores/fotopredeterminadaprofe.png' },
    { name: 'U16 G1 Damas', trainer_name: 'Vicente Agustín Velásquez Soto',    image_url: '/fotos_categorias/u16adamas.png',            trainer_image_url: '/profesores/fotopredeterminadaprofe.png' },
    { name: 'U16 G2 Damas', trainer_name: 'Moises Abraham Aguilera Gonzalez',  image_url: '/fotos_categorias/u16bdamas.png',            trainer_image_url: '/profesores/fotopredeterminadaprofe.png' },
    { name: 'U16 Varones',  trainer_name: 'Jorge Nicolas Coronado Mancilla',   image_url: '/fotos_categorias/u16varones.png',           trainer_image_url: '/profesores/jorge.png' },
    { name: 'U18 Damas',    trainer_name: 'Francisco Javier Beltran Gomez',    image_url: '/fotos_categorias/u18damas.png',             trainer_image_url: '/profesores/francisco.png' },
    { name: 'U18 Varones',  trainer_name: 'Jorge Nicolas Coronado Mancilla',   image_url: '/fotos_categorias/u18varones.png',           trainer_image_url: '/profesores/jorge.png' },
    { name: 'TC Damas',     trainer_name: 'Sergio Andres Velásquez Gonzalez',  image_url: '/fotos_categorias/TCdamas.png',              trainer_image_url: '/profesores/sergio.png' },
    { name: 'TC Varones',   trainer_name: 'Francisco Javier Beltran Gomez',    image_url: '/fotos_categorias/TCvarones.png',            trainer_image_url: '/profesores/francisco.png' },
    { name: 'Master Damas', trainer_name: 'Gadiel Sodi Medina Fuentes',        image_url: '/fotos_categorias/imagenpredeterminada.png', trainer_image_url: '/profesores/fotopredeterminadaprofe.png' }
];

// [categoria, dia, inicio, fin, numero_cancha]
const TRAININGS = [
    ['Minivoley',    'Lunes',     '18:00', '19:00', 3],
    ['Minivoley',    'Jueves',    '18:00', '19:00', 3],
    ['Minivoley',    'Viernes',   '16:30', '17:30', 2],

    ['U12 G1 Damas', 'Martes',    '17:30', '19:00', 2],
    ['U12 G1 Damas', 'Miércoles', '17:30', '19:00', 2],
    ['U12 G1 Damas', 'Viernes',   '17:30', '19:00', 2],

    ['U12 G2 Damas', 'Lunes',     '17:30', '19:00', 2],
    ['U12 G2 Damas', 'Jueves',    '17:30', '19:00', 2],
    ['U12 G2 Damas', 'Viernes',   '16:00', '17:30', 1],

    ['U14 G1 Damas', 'Lunes',     '17:30', '19:00', 1],
    ['U14 G1 Damas', 'Jueves',    '17:30', '19:00', 1],
    ['U14 G1 Damas', 'Viernes',   '17:30', '19:00', 1],

    ['U14 G2 Damas', 'Lunes',     '19:00', '20:30', 2],
    ['U14 G2 Damas', 'Miércoles', '17:30', '19:00', 1],
    ['U14 G2 Damas', 'Viernes',   '19:00', '20:30', 1],

    ['U14 Varones',  'Martes',    '17:30', '19:00', 3],
    ['U14 Varones',  'Miércoles', '19:00', '20:30', 3],
    ['U14 Varones',  'Viernes',   '17:30', '19:00', 3],

    ['U16 G1 Damas', 'Lunes',     '19:00', '20:30', 1],
    ['U16 G1 Damas', 'Martes',    '19:00', '20:30', 1],
    ['U16 G1 Damas', 'Jueves',    '19:00', '20:30', 1],

    ['U16 G2 Damas', 'Martes',    '17:30', '19:00', 1],
    ['U16 G2 Damas', 'Miércoles', '19:00', '20:30', 2],
    ['U16 G2 Damas', 'Viernes',   '19:00', '20:30', 2],

    ['U16 Varones',  'Lunes',     '19:00', '20:30', 3],
    ['U16 Varones',  'Martes',    '19:00', '20:30', 3],
    ['U16 Varones',  'Jueves',    '19:00', '20:30', 3],

    ['U18 Damas',    'Martes',    '20:30', '22:00', 1],
    ['U18 Damas',    'Miércoles', '19:00', '20:30', 1],
    ['U18 Damas',    'Jueves',    '20:30', '22:00', 1],

    ['U18 Varones',  'Martes',    '20:30', '22:00', 3],
    ['U18 Varones',  'Jueves',    '20:30', '22:00', 3],
    ['U18 Varones',  'Viernes',   '19:00', '20:30', 3],

    ['TC Damas',     'Lunes',     '20:30', '22:00', 1],
    ['TC Damas',     'Miércoles', '20:30', '22:00', 1],
    ['TC Damas',     'Viernes',   '20:30', '22:00', 1],

    ['TC Varones',   'Lunes',     '20:30', '22:00', 3],
    ['TC Varones',   'Miércoles', '20:30', '22:00', 3],
    ['TC Varones',   'Viernes',   '20:30', '22:00', 3],

    ['Master Damas', 'Martes',    '20:30', '22:00', 2],
    ['Master Damas', 'Jueves',    '20:30', '22:00', 2]
];

async function run() {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        await client.query(`
            ALTER TABLE categories ADD COLUMN IF NOT EXISTS trainer_name VARCHAR(255);
            ALTER TABLE categories ADD COLUMN IF NOT EXISTS image_url VARCHAR(500);
            ALTER TABLE categories ADD COLUMN IF NOT EXISTS trainer_image_url VARCHAR(500);
            ALTER TABLE trainings ADD COLUMN IF NOT EXISTS end_time TIME;
            ALTER TABLE trainings ALTER COLUMN end_time DROP NOT NULL;
        `);

        // 1. Asegurar Canchas 1, 2, 3
        for (const g of GYMS) {
            const exists = await client.query('SELECT id FROM gyms WHERE id = $1', [g.id]);
            if (exists.rows.length > 0) {
                await client.query(
                    'UPDATE gyms SET name = $1, address = $2, image_url = $3 WHERE id = $4',
                    [g.name, g.address, g.image_url, g.id]
                );
            } else {
                await client.query(
                    'INSERT INTO gyms (id, name, address, image_url) VALUES ($1, $2, $3, $4)',
                    [g.id, g.name, g.address, g.image_url]
                );
            }
        }
        await client.query(`SELECT setval(pg_get_serial_sequence('gyms', 'id'), COALESCE((SELECT MAX(id) FROM gyms), 1));`);

        // 2. Reemplazar categorías y entrenamientos con la programación oficial actualizada
        await client.query('TRUNCATE TABLE favorites, trainings, categories RESTART IDENTITY CASCADE');

        const catIdByName = new Map();
        for (const c of CATEGORIES) {
            const res = await client.query(
                `INSERT INTO categories (name, trainer_name, image_url, trainer_image_url)
                 VALUES ($1, $2, $3, $4) RETURNING id`,
                [c.name, c.trainer_name, c.image_url, c.trainer_image_url]
            );
            catIdByName.set(c.name, res.rows[0].id);
        }

        for (const [catName, day, start, end, gymId] of TRAININGS) {
            const catId = catIdByName.get(catName);
            await client.query(
                `INSERT INTO trainings (gym_id, category_id, day_of_week, start_time, end_time)
                 VALUES ($1, $2, $3, $4, $5)`,
                [gymId, catId, day, start, end]
            );
        }

        await client.query('COMMIT');
        console.log(`✅ Horarios actualizados correctamente: ${CATEGORIES.length} categorías y ${TRAININGS.length} bloques de entrenamiento.`);
    } catch (err) {
        await client.query('ROLLBACK');
        console.error('❌ Error actualizando horarios:', err.message);
        process.exitCode = 1;
    } finally {
        client.release();
        await pool.end();
    }
}

run();
