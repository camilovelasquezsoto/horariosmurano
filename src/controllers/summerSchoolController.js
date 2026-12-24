/**
 * CONTROLADOR DE ESCUELA DE VERANO - MURANO VOLEY PUERTO MONTT
 *
 * Gestiona las inscripciones públicas al ciclo de Escuela de Verano ($35.000 / 2 semanas),
 * almacenamiento de foto del comprobante de pago, revisión por administradores y
 * exportación de la planilla oficial en formato Excel (.xlsx).
 */

const xlsx = require('xlsx');
const pool = require('../config/db');

const CYCLE_AMOUNT = 35000;
const VALID_STATUSES = new Set(['PENDIENTE', 'APROBADA', 'RECHAZADA']);
const ALLOWED_IMAGE_PREFIXES = ['data:image/jpeg;base64,', 'data:image/jpg;base64,', 'data:image/png;base64,', 'data:image/webp;base64,'];
const MAX_RECEIPT_CHARS = 5 * 1024 * 1024; // ~3.7 MB binario

let schemaReadyPromise = null;

async function ensureSummerSchoolSchema() {
    if (!schemaReadyPromise) {
        schemaReadyPromise = pool.query(`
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
            CREATE INDEX IF NOT EXISTS idx_summer_reg_status ON summer_school_registrations(status);
            CREATE INDEX IF NOT EXISTS idx_summer_reg_created ON summer_school_registrations(created_at DESC);
        `).catch(err => {
            schemaReadyPromise = null;
            throw err;
        });
    }
    return schemaReadyPromise;
}

function cleanRut(rut) {
    return String(rut || '').trim().toUpperCase().replace(/[^0-9K]/g, '');
}

function formatRut(rut) {
    const clean = cleanRut(rut);
    if (clean.length < 2) return clean;
    const dv = clean.slice(-1);
    const body = clean.slice(0, -1);
    let out = '';
    for (let i = body.length - 1, c = 0; i >= 0; i--, c++) {
        if (c > 0 && c % 3 === 0) out = '.' + out;
        out = body[i] + out;
    }
    return `${out}-${dv}`;
}

function computeAge(birthDateStr) {
    if (!birthDateStr) return '';
    const d = new Date(`${String(birthDateStr).slice(0, 10)}T00:00:00`);
    if (Number.isNaN(d.getTime())) return '';
    const today = new Date();
    let age = today.getFullYear() - d.getFullYear();
    const m = today.getMonth() - d.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < d.getDate())) age--;
    return age;
}

function isValidImageDataUrl(dataUrl) {
    if (typeof dataUrl !== 'string' || dataUrl.length > MAX_RECEIPT_CHARS) return false;
    const lower = dataUrl.slice(0, 40).toLowerCase();
    return ALLOWED_IMAGE_PREFIXES.some(prefix => lower.startsWith(prefix));
}

/**
 * POST /api/summer-school/register (Pública)
 */
exports.register = async (req, res) => {
    const {
        full_name,
        rut,
        birth_date,
        phone,
        email,
        guardian_phone,
        guardian_email,
        receipt_filename,
        receipt_mime,
        receipt_data
    } = req.body || {};

    const cleanName = String(full_name || '').trim();
    const formattedRut = formatRut(rut);
    const cleanBirth = String(birth_date || '').trim();
    const cleanPhone = String(phone || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanGuardianPhone = String(guardian_phone || '').trim();
    const cleanGuardianEmail = String(guardian_email || '').trim().toLowerCase();

    if (!cleanName || cleanRut(rut).length < 7) {
        return res.status(400).json({ error: 'Ingresa tu nombre completo y un RUT válido.' });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanBirth)) {
        return res.status(400).json({ error: 'Ingresa una fecha de nacimiento válida.' });
    }
    if (!cleanPhone || !cleanEmail.includes('@')) {
        return res.status(400).json({ error: 'Ingresa un teléfono y correo electrónico válidos.' });
    }

    const age = computeAge(cleanBirth);
    if (typeof age === 'number' && age < 18 && (!cleanGuardianPhone || !cleanGuardianEmail.includes('@'))) {
        return res.status(400).json({
            error: 'Para participantes menores de 18 años, el teléfono y correo del apoderado son obligatorios.'
        });
    }

    if (!isValidImageDataUrl(receipt_data)) {
        return res.status(400).json({
            error: 'Debes subir una foto válida del comprobante de pago (JPG, PNG o WebP).'
        });
    }

    try {
        await ensureSummerSchoolSchema();
        const result = await pool.query(
            `INSERT INTO summer_school_registrations (
                full_name, rut, birth_date, phone, email,
                guardian_phone, guardian_email, amount,
                receipt_filename, receipt_mime, receipt_data, status
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'PENDIENTE')
            RETURNING id, full_name, rut, TO_CHAR(birth_date, 'YYYY-MM-DD') AS birth_date,
                      phone, email, guardian_phone, guardian_email, amount, status, created_at`,
            [
                cleanName,
                formattedRut,
                cleanBirth,
                cleanPhone,
                cleanEmail,
                cleanGuardianPhone || null,
                cleanGuardianEmail || null,
                CYCLE_AMOUNT,
                String(receipt_filename || 'comprobante.jpg').slice(0, 250),
                String(receipt_mime || 'image/jpeg').slice(0, 90),
                receipt_data
            ]
        );

        res.status(201).json({
            message: 'Inscripción registrada exitosamente',
            registration: result.rows[0]
        });
    } catch (err) {
        console.error('Error en registro Escuela de Verano:', err.message);
        res.status(500).json({ error: 'No se pudo guardar la inscripción.' });
    }
};

/**
 * GET /api/summer-school/registrations (Admin)
 */
exports.getRegistrations = async (req, res) => {
    try {
        await ensureSummerSchoolSchema();
        const result = await pool.query(`
            SELECT id, full_name, rut,
                   TO_CHAR(birth_date, 'YYYY-MM-DD') AS birth_date,
                   phone, email, guardian_phone, guardian_email,
                   amount, receipt_filename, status, notes, created_at
            FROM summer_school_registrations
            ORDER BY created_at DESC, id DESC
        `);

        const rows = result.rows.map(r => ({
            ...r,
            amount: Number(r.amount) || CYCLE_AMOUNT,
            age: computeAge(r.birth_date)
        }));

        res.json({ total: rows.length, registrations: rows });
    } catch (err) {
        console.error('Error listando inscripciones:', err.message);
        res.status(500).json({ error: 'Error al cargar inscripciones' });
    }
};

/**
 * GET /api/summer-school/registrations/:id/receipt (Admin)
 */
exports.getReceipt = async (req, res) => {
    try {
        await ensureSummerSchoolSchema();
        const result = await pool.query(
            `SELECT id, full_name, receipt_filename, receipt_mime, receipt_data
             FROM summer_school_registrations WHERE id = $1`,
            [req.params.id]
        );
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Inscripción no encontrada' });
        }
        res.json(result.rows[0]);
    } catch (err) {
        console.error('Error obteniendo comprobante:', err.message);
        res.status(500).json({ error: 'Error al cargar comprobante' });
    }
};

/**
 * PUT /api/summer-school/registrations/:id (Admin)
 */
exports.updateRegistration = async (req, res) => {
    const { status, notes } = req.body || {};
    if (status && !VALID_STATUSES.has(String(status).toUpperCase())) {
        return res.status(400).json({ error: 'Estado inválido.' });
    }

    try {
        await ensureSummerSchoolSchema();
        const curRes = await pool.query('SELECT * FROM summer_school_registrations WHERE id = $1', [req.params.id]);
        if (curRes.rows.length === 0) {
            return res.status(404).json({ error: 'Inscripción no encontrada' });
        }
        const cur = curRes.rows[0];
        const nextStatus = status ? String(status).toUpperCase() : cur.status;
        const nextNotes = notes !== undefined ? String(notes) : cur.notes;

        const upd = await pool.query(
            `UPDATE summer_school_registrations
             SET status = $2, notes = $3
             WHERE id = $1
             RETURNING id, full_name, rut, TO_CHAR(birth_date, 'YYYY-MM-DD') AS birth_date,
                       phone, email, guardian_phone, guardian_email, amount, status, notes, created_at`,
            [req.params.id, nextStatus, nextNotes]
        );
        res.json(upd.rows[0]);
    } catch (err) {
        console.error('Error actualizando inscripción:', err.message);
        res.status(500).json({ error: 'Error al actualizar inscripción' });
    }
};

/**
 * DELETE /api/summer-school/registrations/:id (Admin)
 */
exports.deleteRegistration = async (req, res) => {
    try {
        await ensureSummerSchoolSchema();
        const del = await pool.query('DELETE FROM summer_school_registrations WHERE id = $1 RETURNING id', [req.params.id]);
        if (del.rows.length === 0) {
            return res.status(404).json({ error: 'Inscripción no encontrada' });
        }
        res.json({ deleted: true, id: del.rows[0].id });
    } catch (err) {
        console.error('Error eliminando inscripción:', err.message);
        res.status(500).json({ error: 'Error al eliminar inscripción' });
    }
};

/**
 * GET /api/summer-school/export (Admin) -> Descarga planilla .xlsx
 */
exports.exportExcel = async (req, res) => {
    try {
        await ensureSummerSchoolSchema();
        const result = await pool.query(`
            SELECT id, full_name, rut,
                   TO_CHAR(birth_date, 'YYYY-MM-DD') AS birth_date,
                   phone, email, guardian_phone, guardian_email,
                   amount, receipt_filename, status, notes,
                   TO_CHAR(created_at AT TIME ZONE 'America/Santiago', 'YYYY-MM-DD HH24:MI') AS created_local
            FROM summer_school_registrations
            ORDER BY created_at DESC, id DESC
        `);

        const sheetRows = result.rows.map(r => ({
            'N°': r.id,
            'Nombre Completo': r.full_name,
            'RUT': r.rut,
            'Fecha Nacimiento': r.birth_date,
            'Edad': computeAge(r.birth_date),
            'Teléfono Jugador': r.phone,
            'Correo Jugador': r.email,
            'Teléfono Apoderado': r.guardian_phone || '',
            'Correo Apoderado': r.guardian_email || '',
            'Valor Ciclo ($)': Number(r.amount) || CYCLE_AMOUNT,
            'Estado': r.status,
            'Archivo Comprobante': r.receipt_filename || 'Adjunto',
            'Notas': r.notes || '',
            'Fecha Inscripción': r.created_local || ''
        }));

        const wb = xlsx.utils.book_new();
        const ws = xlsx.utils.json_to_sheet(sheetRows.length > 0 ? sheetRows : [{
            'N°': '',
            'Nombre Completo': 'Sin inscripciones registradas aún',
            'RUT': '',
            'Fecha Nacimiento': '',
            'Edad': '',
            'Teléfono Jugador': '',
            'Correo Jugador': '',
            'Teléfono Apoderado': '',
            'Correo Apoderado': '',
            'Valor Ciclo ($)': '',
            'Estado': '',
            'Archivo Comprobante': '',
            'Notas': '',
            'Fecha Inscripción': ''
        }]);

        ws['!cols'] = [
            { wch: 6 },  // N°
            { wch: 28 }, // Nombre
            { wch: 15 }, // RUT
            { wch: 16 }, // Fecha Nac
            { wch: 7 },  // Edad
            { wch: 18 }, // Tel
            { wch: 28 }, // Correo
            { wch: 18 }, // Tel Apoderado
            { wch: 28 }, // Correo Apoderado
            { wch: 15 }, // Valor
            { wch: 13 }, // Estado
            { wch: 24 }, // Comprobante
            { wch: 24 }, // Notas
            { wch: 18 }  // Fecha Inscripcion
        ];

        xlsx.utils.book_append_sheet(wb, ws, 'Escuela de Verano');
        const buffer = Buffer.from(xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' }));

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', 'attachment; filename="Escuela_Verano_Murano_2027.xlsx"');
        res.setHeader('Content-Length', buffer.length);
        res.setHeader('Cache-Control', 'no-store');
        res.status(200).send(buffer);
    } catch (err) {
        console.error('Error exportando Excel Escuela de Verano:', err.message);
        res.status(500).json({ error: 'No se pudo generar la planilla Excel' });
    }
};

module.exports._internals = {
    computeAge,
    formatRut,
    isValidImageDataUrl,
    CYCLE_AMOUNT
};
