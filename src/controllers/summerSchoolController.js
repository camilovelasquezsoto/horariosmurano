/**
 * CONTROLADOR DE ESCUELA DE VERANO - MURANO VOLEY PUERTO MONTT
 *
 * Gestiona las inscripciones públicas al ciclo de Escuela de Verano ($35.000 / 2 semanas),
 * almacenamiento de foto del comprobante de pago, revisión por administradores y
 * exportación de la planilla oficial en formato Excel (.xlsx).
 */

const crypto = require('crypto');
const xlsx = require('xlsx');
const pool = require('../config/db');
const { getSigningSecret } = require('../middleware/auth');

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

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function signReceiptToken(id) {
    return crypto
        .createHmac('sha256', getSigningSecret())
        .update(`summer-receipt:${String(id)}`)
        .digest('base64url');
}

function verifyReceiptToken(id, token) {
    if (!token || typeof token !== 'string') return false;
    const expected = signReceiptToken(id);
    const a = Buffer.from(token);
    const b = Buffer.from(expected);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function getRequestBaseUrl(req) {
    const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
    const host = String(req.headers['x-forwarded-host'] || req.get('host') || '').split(',')[0].trim();
    if (!host) return '';
    return `${proto}://${host}`;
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
 * GET /api/summer-school/registrations/:id/receipt/view?token=... (Enlace firmado desde Excel)
 */
exports.viewReceiptPublic = async (req, res) => {
    const id = req.params.id;
    const token = req.query.token;

    if (!verifyReceiptToken(id, token)) {
        return res.status(403).send('<!doctype html><html lang="es"><body style="font-family:system-ui;padding:32px;text-align:center;"><h2>Enlace inválido o no autorizado</h2><p>Vuelve a descargar la planilla Excel desde el panel de administración.</p></body></html>');
    }

    try {
        await ensureSummerSchoolSchema();
        const result = await pool.query(
            `SELECT id, full_name, rut, amount, status, receipt_filename, receipt_mime, receipt_data,
                    TO_CHAR(created_at AT TIME ZONE 'America/Santiago', 'YYYY-MM-DD HH24:MI') AS created_local
             FROM summer_school_registrations WHERE id = $1`,
            [id]
        );
        if (result.rows.length === 0) {
            return res.status(404).send('<!doctype html><html lang="es"><body style="font-family:system-ui;padding:32px;text-align:center;"><h2>Comprobante no encontrado</h2></body></html>');
        }

        const r = result.rows[0];
        const safeFilename = escapeHtml(r.receipt_filename || `comprobante_${r.id}.jpg`);
        const safeDataUrl = isValidImageDataUrl(r.receipt_data) ? r.receipt_data : '';
        const amountStr = `$${(Number(r.amount) || CYCLE_AMOUNT).toLocaleString('es-CL')}`;

        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(`<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Comprobante #${escapeHtml(r.id)} · ${escapeHtml(r.full_name)}</title>
<style>
  body { margin:0; font-family:system-ui,-apple-system,sans-serif; background:#0f172a; color:#f8fafc; min-height:100vh; display:flex; justify-content:center; padding:24px 16px; box-sizing:border-box; }
  .card { width:100%; max-width:760px; background:#1e293b; border-radius:16px; overflow:hidden; box-shadow:0 20px 50px rgba(0,0,0,.45); align-self:flex-start; }
  .head { padding:18px 22px; background:#0b1220; display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; border-bottom:1px solid rgba(255,255,255,.08); }
  .head h1 { margin:0; font-size:18px; }
  .meta { padding:14px 22px; display:flex; gap:14px; flex-wrap:wrap; font-size:13px; color:#cbd5e1; border-bottom:1px solid rgba(255,255,255,.08); }
  .pill { background:rgba(255,255,255,.08); padding:4px 10px; border-radius:999px; }
  .btn { display:inline-block; background:#f59e0b; color:#111827; font-weight:700; text-decoration:none; padding:9px 14px; border-radius:10px; font-size:13px; }
  .body { padding:20px; text-align:center; background:#0b1220; }
  .body img { max-width:100%; max-height:78vh; border-radius:10px; box-shadow:0 8px 24px rgba(0,0,0,.4); }
</style>
</head>
<body>
  <div class="card">
    <div class="head">
      <h1>Comprobante #${escapeHtml(r.id)} · ${escapeHtml(r.full_name)}</h1>
      ${safeDataUrl ? `<a class="btn" href="${safeDataUrl}" download="${safeFilename}">Descargar foto</a>` : ''}
    </div>
    <div class="meta">
      <span class="pill">RUT: <strong>${escapeHtml(r.rut)}</strong></span>
      <span class="pill">Monto: <strong>${escapeHtml(amountStr)}</strong></span>
      <span class="pill">Estado: <strong>${escapeHtml(r.status)}</strong></span>
      <span class="pill">Fecha: <strong>${escapeHtml(r.created_local || '')}</strong></span>
    </div>
    <div class="body">
      ${safeDataUrl ? `<img src="${safeDataUrl}" alt="Comprobante de pago de ${escapeHtml(r.full_name)}">` : '<p>Sin imagen de comprobante disponible.</p>'}
    </div>
  </div>
</body>
</html>`);
    } catch (err) {
        console.error('Error mostrando comprobante público:', err.message);
        res.status(500).send('<!doctype html><html lang="es"><body style="font-family:system-ui;padding:32px;text-align:center;"><h2>Error al cargar comprobante</h2></body></html>');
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

        const baseUrl = getRequestBaseUrl(req);
        const receiptUrls = [];

        const sheetRows = result.rows.map(r => {
            const token = signReceiptToken(r.id);
            const receiptUrl = baseUrl
                ? `${baseUrl}/api/summer-school/registrations/${r.id}/receipt/view?token=${token}`
                : '';
            receiptUrls.push({ url: receiptUrl, name: r.full_name });

            return {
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
                'Comprobante de Pago': receiptUrl ? 'Ver comprobante' : (r.receipt_filename || 'Adjunto'),
                'Notas': r.notes || '',
                'Fecha Inscripción': r.created_local || ''
            };
        });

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
            'Comprobante de Pago': '',
            'Notas': '',
            'Fecha Inscripción': ''
        }]);

        // Agregar hipervínculo clickeable en la columna L ("Comprobante de Pago")
        receiptUrls.forEach((item, idx) => {
            if (!item.url) return;
            const cellAddr = xlsx.utils.encode_cell({ r: idx + 1, c: 11 });
            if (ws[cellAddr]) {
                ws[cellAddr].l = {
                    Target: item.url,
                    Tooltip: `Abrir comprobante de ${item.name}`
                };
            }
        });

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
