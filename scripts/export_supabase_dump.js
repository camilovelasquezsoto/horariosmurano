const fs = require('fs');
const pool = require('../src/config/db');

function sqlEscape(val) {
    if (val === null || val === undefined) return 'NULL';
    if (typeof val === 'number') return val;
    if (typeof val === 'boolean') return val ? 'TRUE' : 'FALSE';
    if (val instanceof Date) return `'${val.toISOString()}'`;
    if (typeof val === 'object') return `'${JSON.stringify(val).replace(/'/g, "''")}'`;
    const s = val.toString().replace(/'/g, "''");
    return `'${s}'`;
}

async function exportDump() {
    console.log('📦 Generando script de migración para Supabase...');

    const schemaPath = require('path').join(__dirname, 'schema.sql');
    let sql = fs.readFileSync(schemaPath, 'utf8') + '\n-- 3. DATOS INICIALES Y REGISTROS\n';

    const tables = [
        'gyms',
        'categories',
        'trainings',
        'users',
        'favorites',
        'finance_months',
        'finance_salaries',
        'finance_expenses',
        'finance_extras',
        'summer_school_registrations'
    ];

    for (const table of tables) {
        console.log(`Exportando tabla ${table}...`);
        let rowsRes;
        try {
            rowsRes = await pool.query(`SELECT * FROM ${table} ORDER BY id ASC`);
        } catch (err) {
            console.warn(`⚠️ Omitiendo tabla ${table}: ${err.message}`);
            continue;
        }
        const rows = rowsRes.rows;

        if (rows.length === 0) continue;

        sql += `\n-- Datos de ${table} (${rows.length} registros)\n`;
        const cols = Object.keys(rows[0]);
        const colList = cols.map(c => `"${c}"`).join(', ');

        for (const row of rows) {
            const vals = cols.map(c => sqlEscape(row[c])).join(', ');
            sql += `INSERT INTO ${table} (${colList}) VALUES (${vals}) ON CONFLICT (id) DO NOTHING;\n`;
        }

        // Reset sequence
        sql += `SELECT setval(pg_get_serial_sequence('${table}', 'id'), COALESCE((SELECT MAX(id) FROM ${table}), 1));\n`;
    }

    const outputPath = './supabase_schema_and_data.sql';
    fs.writeFileSync(outputPath, sql, 'utf8');
    const stats = fs.statSync(outputPath);
    console.log(`\n🎉 Archivo de migración generado exitosamente en: ${outputPath} (${(stats.size / 1024).toFixed(2)} KB)`);
    process.exit(0);
}

exportDump().catch(err => {
    console.error('Error generando dump:', err);
    process.exit(1);
});
