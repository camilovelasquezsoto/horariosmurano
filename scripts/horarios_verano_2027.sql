-- ==========================================================
-- HORARIO DE VERANO 2027 - MURANO PUERTO MONTT (Centro Deportivo Austral)
-- 15 categorías · 48 bloques · Break 13:30-17:30 · Cancha 2 libre
-- Pega y ejecuta este script completo en Supabase → SQL Editor → Run
-- (Generado con: node scripts/horarios_verano_2027.js --sql)
-- ==========================================================

BEGIN;

ALTER TABLE categories ADD COLUMN IF NOT EXISTS trainer_name VARCHAR(255);
ALTER TABLE categories ADD COLUMN IF NOT EXISTS image_url VARCHAR(500);
ALTER TABLE categories ADD COLUMN IF NOT EXISTS trainer_image_url VARCHAR(500);
ALTER TABLE trainings ADD COLUMN IF NOT EXISTS end_time TIME;
ALTER TABLE trainings ALTER COLUMN end_time DROP NOT NULL;

-- 1. Canchas (la Cancha 2 se mantiene, pero queda libre esta temporada)
INSERT INTO gyms (id, name, address, image_url) VALUES
    (1, 'Cancha 1 - Centro Deportivo Austral', 'https://maps.app.goo.gl/LfqacjRLMdnHS1oi9', '/fotos_gym/fotogimnasio.png'),
    (2, 'Cancha 2 - Centro Deportivo Austral', 'https://maps.app.goo.gl/LfqacjRLMdnHS1oi9', '/fotos_gym/fotogimnasio.png'),
    (3, 'Cancha 3 - Centro Deportivo Austral', 'https://maps.app.goo.gl/LfqacjRLMdnHS1oi9', '/fotos_gym/fotogimnasio.png')
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, address = EXCLUDED.address, image_url = EXCLUDED.image_url;
SELECT setval(pg_get_serial_sequence('gyms', 'id'), COALESCE((SELECT MAX(id) FROM gyms), 1));

-- 2. Limpiar horarios anteriores (los favoritos apuntan a bloques antiguos y se reinician)
TRUNCATE TABLE favorites, trainings, categories RESTART IDENTITY CASCADE;

-- 3. Categorías y profesores de verano
INSERT INTO categories (name, trainer_name, image_url, trainer_image_url) VALUES
    ('Escuela de Verano', NULL, '/fotos_categorias/imagenpredeterminada.png', NULL),
    ('Minivoley', 'Ana María Hernández Raipán', '/fotos_categorias/imagenpredeterminada.png', '/profesores/fotopredeterminadaprofe.png'),
    ('U12 G1 Damas', 'Francisco Javier Beltran Gomez', '/fotos_categorias/u12damas.png', '/profesores/francisco.png'),
    ('U12 G2 Damas', 'Francisca Consuelo Rubio Martínez', '/fotos_categorias/u12damas.png', '/profesores/fotopredeterminadaprofe.png'),
    ('U14 G1 Damas', 'Francisco Javier Beltran Gomez', '/fotos_categorias/u14adamas.png', '/profesores/francisco.png'),
    ('U14 G2 Damas', 'Ana María Hernández Raipán', '/fotos_categorias/u14adamas.png', '/profesores/fotopredeterminadaprofe.png'),
    ('U14 Varones', 'Yeison Matias Huenchur Alvarez', '/fotos_categorias/imagenpredeterminada.png', '/profesores/fotopredeterminadaprofe.png'),
    ('U16 G1 Damas', 'Vicente Agustín Velásquez Soto', '/fotos_categorias/u16adamas.png', '/profesores/fotopredeterminadaprofe.png'),
    ('U16 G2 Damas', 'Nicolás Angulo', '/fotos_categorias/u16bdamas.png', '/profesores/fotopredeterminadaprofe.png'),
    ('U16 Varones', 'Jorge Nicolas Coronado Mancilla', '/fotos_categorias/u16varones.png', '/profesores/jorge.png'),
    ('U18 G1 Damas', 'Vicente Agustín Velásquez Soto', '/fotos_categorias/u18damas.png', '/profesores/fotopredeterminadaprofe.png'),
    ('U18 G2 Damas', 'Sergio Andres Velásquez Gonzalez', '/fotos_categorias/u18damas.png', '/profesores/sergio.png'),
    ('U18 Varones', 'Moises Abraham Aguilera Gonzalez', '/fotos_categorias/u18varones.png', '/profesores/fotopredeterminadaprofe.png'),
    ('TC Damas', 'Sergio Andres Velásquez Gonzalez', '/fotos_categorias/TCdamas.png', '/profesores/sergio.png'),
    ('TC Varones', 'Francisco Javier Beltran Gomez', '/fotos_categorias/TCvarones.png', '/profesores/francisco.png');

-- 4. Bloques de entrenamiento
INSERT INTO trainings (gym_id, category_id, day_of_week, start_time, end_time)
SELECT v.gym_id, c.id, v.day_of_week, v.start_time::time, v.end_time::time
FROM (VALUES
    (1, 'Escuela de Verano', 'Lunes', '09:00', '10:30'),
    (1, 'U16 G1 Damas', 'Lunes', '10:30', '12:00'),
    (1, 'U18 G1 Damas', 'Lunes', '12:00', '13:30'),
    (1, 'U14 Varones', 'Lunes', '17:30', '19:00'),
    (1, 'U18 Varones', 'Lunes', '19:00', '20:30'),
    (1, 'TC Varones', 'Lunes', '20:30', '22:00'),
    (3, 'Escuela de Verano', 'Lunes', '09:00', '10:30'),
    (3, 'Minivoley', 'Lunes', '10:30', '11:30'),
    (3, 'U14 G2 Damas', 'Lunes', '12:00', '13:30'),
    (3, 'U18 G2 Damas', 'Lunes', '17:30', '19:00'),
    (3, 'TC Damas', 'Lunes', '20:30', '22:00'),
    (1, 'U14 G2 Damas', 'Martes', '09:00', '10:30'),
    (1, 'U14 G1 Damas', 'Martes', '10:30', '12:00'),
    (1, 'U12 G2 Damas', 'Martes', '12:00', '13:30'),
    (1, 'U16 G2 Damas', 'Martes', '17:30', '19:00'),
    (1, 'U18 G1 Damas', 'Martes', '19:00', '20:30'),
    (1, 'TC Varones', 'Martes', '20:30', '22:00'),
    (3, 'U12 G1 Damas', 'Martes', '09:00', '10:30'),
    (3, 'Minivoley', 'Martes', '10:30', '11:30'),
    (3, 'U16 G1 Damas', 'Martes', '12:00', '13:30'),
    (3, 'U16 Varones', 'Martes', '19:00', '20:30'),
    (1, 'Escuela de Verano', 'Miércoles', '09:00', '10:30'),
    (1, 'U12 G1 Damas', 'Miércoles', '12:00', '13:30'),
    (1, 'U14 Varones', 'Miércoles', '17:30', '19:00'),
    (1, 'U18 G2 Damas', 'Miércoles', '19:00', '20:30'),
    (1, 'TC Damas', 'Miércoles', '20:30', '22:00'),
    (3, 'Escuela de Verano', 'Miércoles', '09:00', '10:30'),
    (3, 'U12 G2 Damas', 'Miércoles', '12:00', '13:30'),
    (3, 'U16 Varones', 'Miércoles', '19:00', '20:30'),
    (3, 'U18 Varones', 'Miércoles', '20:30', '22:00'),
    (1, 'U14 G2 Damas', 'Jueves', '09:00', '10:30'),
    (1, 'U16 G1 Damas', 'Jueves', '10:30', '12:00'),
    (1, 'U18 G1 Damas', 'Jueves', '12:00', '13:30'),
    (1, 'U18 Varones', 'Jueves', '19:00', '20:30'),
    (1, 'TC Varones', 'Jueves', '20:30', '22:00'),
    (3, 'U14 G1 Damas', 'Jueves', '09:00', '10:30'),
    (3, 'Minivoley', 'Jueves', '10:30', '11:30'),
    (3, 'U16 G2 Damas', 'Jueves', '12:00', '13:30'),
    (3, 'U14 Varones', 'Jueves', '19:00', '20:30'),
    (1, 'Escuela de Verano', 'Viernes', '09:00', '10:30'),
    (1, 'U14 G1 Damas', 'Viernes', '10:30', '12:00'),
    (1, 'U12 G2 Damas', 'Viernes', '12:00', '13:30'),
    (1, 'U16 Varones', 'Viernes', '19:00', '20:30'),
    (1, 'TC Damas', 'Viernes', '20:30', '22:00'),
    (3, 'Escuela de Verano', 'Viernes', '09:00', '10:30'),
    (3, 'U16 G2 Damas', 'Viernes', '10:30', '12:00'),
    (3, 'U12 G1 Damas', 'Viernes', '12:00', '13:30'),
    (3, 'U18 G2 Damas', 'Viernes', '19:00', '20:30')
) AS v(gym_id, category_name, day_of_week, start_time, end_time)
JOIN categories c ON c.name = v.category_name;

COMMIT;

-- Verificación: debe mostrar 15 categorías y 48 bloques
SELECT (SELECT COUNT(*) FROM categories) AS categorias, (SELECT COUNT(*) FROM trainings) AS bloques;
