/**
 * NETLIFY FUNCTION ENTRY POINT
 * 
 * Este archivo sirve como el puente entre Netlify Functions y nuestra
 * aplicación modular de Express. Importa la App configurada en la raíz
 * y la exporta como un handler compatible con Netlify.
 */

const serverless = require('serverless-http');
const app = require('../../app');

// Exportamos el handler serverless con soporte para respuestas binarias (.xlsx, imágenes, etc.)
module.exports.handler = serverless(app, {
    binary: app.BINARY_MIME_TYPES
});
