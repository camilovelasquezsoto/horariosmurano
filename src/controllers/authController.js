/**
 * CONTROLADOR DE AUTENTICACIÓN
 * 
 * Este archivo gestiona el registro e inicio de sesión de usuarios.
 * Utiliza bcrypt para el hashing de contraseñas, garantizando la seguridad
 * de las credenciales en la base de datos.
 */

const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const { signToken } = require('../middleware/auth');

function getExpectedAdminKey() {
    const envKey = process.env.ADMIN_KEY;
    if (envKey && envKey !== 'Murano2025') {
        return envKey;
    }
    return 'Vimaca1970';
}

/**
 * Registra un nuevo usuario.
 * Si marca "¿Eres administrador?", valida la clave de administración (Vimaca1970).
 */
exports.register = async (req, res) => {
    const { email, password, isAdmin, adminKey } = req.body;
    const cleanEmail = String(email || '').trim().toLowerCase();

    if (!cleanEmail || !password) {
        return res.status(400).json({ error: 'Debes ingresar correo y contraseña.' });
    }

    let role = 'user';
    if (isAdmin) {
        if (String(adminKey || '') !== getExpectedAdminKey()) {
            return res.status(403).json({ error: 'Clave de administración incorrecta.' });
        }
        role = 'admin';
    }

    try {
        const hash = await bcrypt.hash(password, 10);
        const result = await pool.query(
            'INSERT INTO users (email, password_hash, role) VALUES ($1, $2, $3) RETURNING id, role, email',
            [cleanEmail, hash, role]
        );
        res.status(201).json(result.rows[0]);
    } catch (err) {
        console.error('Error en registro:', err.message);
        res.status(400).json({ error: 'No se pudo registrar el usuario. El correo podría ya estar en uso.' });
    }
};

/**
 * Inicia sesión de un usuario existente.
 * Para cuentas de administrador exige marcar "¿Eres administrador?" y validar la clave de administración.
 */
exports.login = async (req, res) => {
    const { email, password, isAdmin, adminKey } = req.body;
    const cleanEmail = String(email || '').trim().toLowerCase();

    if (!cleanEmail || !password) {
        return res.status(400).json({ error: 'Debes ingresar correo y contraseña.' });
    }

    try {
        const result = await pool.query('SELECT * FROM users WHERE LOWER(email) = LOWER($1)', [cleanEmail]);

        if (result.rows.length === 0) {
            return res.status(401).json({ error: 'Usuario no encontrado' });
        }

        const user = result.rows[0];
        const valid = await bcrypt.compare(password, user.password_hash);
        if (!valid) {
            return res.status(401).json({ error: 'Contraseña incorrecta' });
        }

        if (user.role === 'admin') {
            if (!isAdmin) {
                return res.status(403).json({
                    error: 'Esta cuenta es de administrador. Marca la casilla "¿Eres administrador?" e ingresa la clave de administración.'
                });
            }
            if (String(adminKey || '') !== getExpectedAdminKey()) {
                return res.status(403).json({ error: 'Clave de administración incorrecta.' });
            }
        } else if (isAdmin) {
            return res.status(403).json({ error: 'Esta cuenta no tiene permisos de administrador.' });
        }

        const token = signToken({ user_id: user.id, role: user.role, email: user.email });

        res.json({
            user_id: user.id,
            role: user.role,
            email: user.email,
            token
        });
    } catch (err) {
        console.error('Error en login:', err.message);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
};
