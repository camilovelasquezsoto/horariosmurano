/**
 * CONTROLADOR DE ENTRENAMIENTOS Y FAVORITOS
 *
 * Gestiona la programación de clases (horarios) y la funcionalidad de
 * marcar entrenamientos como favoritos para los usuarios.
 */

const pool = require('../config/db');

function setPublicCache(res) {
    res.set('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
}

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

// Columnas comunes de un entrenamiento. end_time es opcional (bases antiguas pueden no tenerla).
const BASE_COLUMNS = `
    t.id, t.gym_id, t.category_id, t.day_of_week,
    TO_CHAR(t.start_time, 'HH24:MI') AS start_time,
    c.name AS category_name, c.trainer_name,
    g.name AS gym_name`;
const END_COLUMN = `, TO_CHAR(t.end_time, 'HH24:MI') AS end_time`;

/**
 * Ejecuta una consulta de entrenamientos incluyendo end_time; si la columna
 * aún no existe en la base de datos (error 42703), reintenta sin ella.
 */
async function queryTrainings(fromWhere, params = [], orderBy = 'ORDER BY t.start_time ASC, g.name ASC') {
    try {
        const r = await pool.query(`SELECT ${BASE_COLUMNS}${END_COLUMN} ${fromWhere} ${orderBy}`, params);
        return r.rows;
    } catch (err) {
        if (err && err.code === '42703') {
            const r = await pool.query(`SELECT ${BASE_COLUMNS} ${fromWhere} ${orderBy}`, params);
            return r.rows.map(row => ({ ...row, end_time: null }));
        }
        throw err;
    }
}

const FROM_TRAININGS = `
    FROM trainings t
    JOIN categories c ON t.category_id = c.id
    JOIN gyms g ON t.gym_id = g.id`;

// --- ENTRENAMIENTOS ---

exports.createTraining = async (req, res) => {
    try {
        const { gym_id, category_id, day_of_week, start_time, end_time } = req.body;
        if (!gym_id || !category_id || !day_of_week || !TIME_REGEX.test(String(start_time || ''))) {
            return res.status(400).json({ error: 'Datos de entrenamiento incompletos o inválidos.' });
        }
        const validEnd = TIME_REGEX.test(String(end_time || '')) ? end_time : null;
        try {
            await pool.query(
                'INSERT INTO trainings (gym_id, category_id, day_of_week, start_time, end_time) VALUES ($1, $2, $3, $4, $5)',
                [gym_id, category_id, day_of_week, start_time, validEnd]
            );
        } catch (err) {
            if (err && err.code === '42703') {
                await pool.query(
                    'INSERT INTO trainings (gym_id, category_id, day_of_week, start_time) VALUES ($1, $2, $3, $4)',
                    [gym_id, category_id, day_of_week, start_time]
                );
            } else {
                throw err;
            }
        }
        res.status(201).send('Entrenamiento creado');
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

exports.deleteTraining = async (req, res) => {
    try {
        await pool.query('DELETE FROM trainings WHERE id = $1', [req.params.id]);
        res.status(200).send('Eliminado');
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

exports.getAllTrainings = async (req, res) => {
    try {
        const rows = await queryTrainings(FROM_TRAININGS);
        setPublicCache(res);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

exports.getTrainingsByGym = async (req, res) => {
    try {
        const rows = await queryTrainings(`${FROM_TRAININGS} WHERE t.gym_id = $1`, [req.params.id]);
        setPublicCache(res);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

exports.getTrainingsByCategory = async (req, res) => {
    try {
        const rows = await queryTrainings(`${FROM_TRAININGS} WHERE t.category_id = $1`, [req.params.id]);
        setPublicCache(res);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

exports.getTrainingsByTrainer = async (req, res) => {
    try {
        const rows = await queryTrainings(
            `${FROM_TRAININGS} WHERE c.trainer_name = $1`,
            [decodeURIComponent(req.params.name)]
        );
        setPublicCache(res);
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// --- FAVORITOS ---

exports.toggleFavorite = async (req, res) => {
    const userId = String(req.user.user_id);
    const { training_id } = req.body;
    try {
        const check = await pool.query('SELECT id FROM favorites WHERE user_id = $1 AND training_id = $2', [userId, training_id]);
        if (check.rows.length > 0) {
            await pool.query('DELETE FROM favorites WHERE id = $1', [check.rows[0].id]);
            res.json({ action: 'removed' });
        } else {
            await pool.query('INSERT INTO favorites (user_id, training_id) VALUES ($1, $2)', [userId, training_id]);
            res.json({ action: 'added' });
        }
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

exports.saveCategoryFavorites = async (req, res) => {
    const userId = String(req.user.user_id);
    const { category_id } = req.body;
    if (!category_id) {
        return res.status(400).json({ error: 'category_id es obligatorio' });
    }
    try {
        const result = await pool.query(
            `INSERT INTO favorites (user_id, training_id)
             SELECT $1, t.id
             FROM trainings t
             WHERE t.category_id = $2
               AND NOT EXISTS (
                   SELECT 1 FROM favorites f WHERE f.user_id = $1 AND f.training_id = t.id
               )
             RETURNING training_id`,
            [userId, category_id]
        );
        res.json({ added: result.rowCount });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

exports.getFavoritesByUser = async (req, res) => {
    const userId = String(req.user.user_id);
    try {
        const rows = await queryTrainings(
            `FROM favorites f
             JOIN trainings t ON f.training_id = t.id
             JOIN gyms g ON t.gym_id = g.id
             JOIN categories c ON t.category_id = c.id
             WHERE f.user_id = $1`,
            [userId]
        );
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};
