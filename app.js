/**
 * SERVIDOR PRINCIPAL - MURANO VOLEY
 * 
 * Este archivo inicializa el servidor Express, configura los middlewares
 * globales y conecta las rutas de la API. También permite la exportación
 * como una función serverless para despliegues en Netlify o Vercel.
 */

const path = require('path');
const express = require('express');
const serverless = require('serverless-http');
const cors = require('cors');
require('dotenv').config();

// Inicialización de la App
const app = express();

/**
 * MIDDLEWARES
 * - CORS: Permite peticiones desde el frontend.
 * - JSON: Permite leer cuerpos de peticiones en formato JSON.
 */
app.use(cors());
app.use(express.json({ limit: '6mb' }));
app.use(express.static('public'));

// Enlaces directos a Escuela de Verano
app.get(['/verano', '/escuela-de-verano'], (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

/**
 * RUTAS
 * Usamos una configuración flexible para que funcione tanto localmente (/api)
 * como en Netlify Functions (donde el prefijo puede variar).
 */
const pool = require('./src/config/db');
const apiRoutes = require('./src/routes/api');

// Endpoint de salud con diagnóstico de Base de Datos
const healthCheck = async (req, res) => {
    try {
        const dbRes = await pool.query('SELECT NOW()');
        res.json({ 
            status: 'OK', 
            message: 'Servidor y Base de Datos funcionando correctamente',
            db_time: dbRes.rows[0].now,
            timestamp: new Date().toISOString()
        });
    } catch (err) {
        res.status(500).json({
            status: 'ERROR',
            message: 'Servidor OK, pero falló la conexión a PostgreSQL',
            error: err.message
        });
    }
};

app.get('/api/health', healthCheck);
app.get('/health', healthCheck);

// Montamos las rutas. El comodín en serverless puede variar, así que cubrimos ambos.
// Algunos entornos quitan el /api, otros lo mantienen.
app.use('/api', apiRoutes);
app.use('/', apiRoutes);
app.use('/.netlify/functions/api', apiRoutes);

/**
 * MIDDLEWARE DE MANEJO DE ERRORES GLOBAL
 * Captura cualquier error no manejado en las rutas y evita que el servidor se caiga.
 */
app.use((err, req, res, next) => {
    console.error('❌ Error detectado:', err.stack);
    res.status(err.status || 500).json({
        error: 'Algo salió mal en el servidor',
        message: process.env.NODE_ENV === 'development' ? err.message : 'Error interno'
    });
});

/**
 * EXPORTACIÓN Y ARRANQUE
 * - En servidor tradicional (Oracle VPS / local / PM2): inicia app.listen aunque NODE_ENV=production
 * - En Serverless (Netlify / Vercel / AWS Lambda): exporta el handler sin abrir puerto
 */
const isServerless = Boolean(
    process.env.NETLIFY ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.VERCEL
);

if (!isServerless && require.main === module) {
    const PORT = process.env.PORT || 3000;
    app.listen(PORT, '0.0.0.0', () => {
        console.log(`🚀 Servidor corriendo en http://0.0.0.0:${PORT}`);
    });
}

const BINARY_MIME_TYPES = [
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-excel',
    'application/octet-stream',
    'application/pdf',
    'application/zip',
    'image/*'
];

module.exports = app;
module.exports.BINARY_MIME_TYPES = BINARY_MIME_TYPES;
module.exports.handler = serverless(app, { binary: BINARY_MIME_TYPES });
