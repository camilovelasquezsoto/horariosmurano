-- ==========================================================
-- ACTUALIZACIÓN OFICIAL DE HORARIOS - CENTRO DEPORTIVO AUSTRAL
-- Club Deportivo Murano Voley Puerto Montt (14 Categorías · 41 Bloques)
-- Puedes pegar y ejecutar este script directo en Supabase SQL Editor
-- ==========================================================

BEGIN;

ALTER TABLE categories ADD COLUMN IF NOT EXISTS trainer_name VARCHAR(255);
ALTER TABLE categories ADD COLUMN IF NOT EXISTS image_url VARCHAR(500);
ALTER TABLE categories ADD COLUMN IF NOT EXISTS trainer_image_url VARCHAR(500);
ALTER TABLE trainings ADD COLUMN IF NOT EXISTS end_time TIME;
ALTER TABLE trainings ALTER COLUMN end_time DROP NOT NULL;

-- 1. Canchas 1, 2 y 3
INSERT INTO gyms (id, name, address, image_url) VALUES
    (1, 'Cancha 1 - Centro Deportivo Austral', 'https://maps.app.goo.gl/LfqacjRLMdnHS1oi9', '/fotos_gym/fotogimnasio.png'),
    (2, 'Cancha 2 - Centro Deportivo Austral', 'https://maps.app.goo.gl/LfqacjRLMdnHS1oi9', '/fotos_gym/fotogimnasio.png'),
    (3, 'Cancha 3 - Centro Deportivo Austral', 'https://maps.app.goo.gl/LfqacjRLMdnHS1oi9', '/fotos_gym/fotogimnasio.png')
ON CONFLICT (id) DO UPDATE SET
    name = EXCLUDED.name,
    address = EXCLUDED.address,
    image_url = EXCLUDED.image_url;

SELECT setval(pg_get_serial_sequence('gyms', 'id'), COALESCE((SELECT MAX(id) FROM gyms), 1));

-- 2. Limpiar horarios y categorías anteriores
TRUNCATE TABLE favorites, trainings, categories RESTART IDENTITY CASCADE;

-- 3. Insertar las 14 categorías y sus profesores
INSERT INTO categories (id, name, trainer_name, image_url, trainer_image_url) VALUES
    (1,  'Minivoley',    'Ana María Hernández Raipán',        '/fotos_categorias/imagenpredeterminada.png', '/profesores/fotopredeterminadaprofe.png'),
    (2,  'U12 G1 Damas', 'Francisco Javier Beltran Gomez',    '/fotos_categorias/u12damas.png',             '/profesores/francisco.png'),
    (3,  'U12 G2 Damas', 'Francisca Consuelo Rubio Martínez', '/fotos_categorias/u12damas.png',             '/profesores/fotopredeterminadaprofe.png'),
    (4,  'U14 G1 Damas', 'Vicente Agustín Velásquez Soto',    '/fotos_categorias/u14adamas.png',            '/profesores/fotopredeterminadaprofe.png'),
    (5,  'U14 G2 Damas', 'Ana María Hernández Raipán',        '/fotos_categorias/u14adamas.png',            '/profesores/fotopredeterminadaprofe.png'),
    (6,  'U14 Varones',  'Yeison Matias Guenchur Alvarez',    '/fotos_categorias/imagenpredeterminada.png', '/profesores/fotopredeterminadaprofe.png'),
    (7,  'U16 G1 Damas', 'Vicente Agustín Velásquez Soto',    '/fotos_categorias/u16adamas.png',            '/profesores/fotopredeterminadaprofe.png'),
    (8,  'U16 G2 Damas', 'Moises Abraham Aguilera Gonzalez',  '/fotos_categorias/u16bdamas.png',            '/profesores/fotopredeterminadaprofe.png'),
    (9,  'U16 Varones',  'Jorge Nicolas Coronado Mancilla',   '/fotos_categorias/u16varones.png',           '/profesores/jorge.png'),
    (10, 'U18 Damas',    'Francisco Javier Beltran Gomez',    '/fotos_categorias/u18damas.png',             '/profesores/francisco.png'),
    (11, 'U18 Varones',  'Jorge Nicolas Coronado Mancilla',   '/fotos_categorias/u18varones.png',           '/profesores/jorge.png'),
    (12, 'TC Damas',     'Sergio Andres Velásquez Gonzalez',  '/fotos_categorias/TCdamas.png',              '/profesores/sergio.png'),
    (13, 'TC Varones',   'Francisco Javier Beltran Gomez',    '/fotos_categorias/TCvarones.png',            '/profesores/francisco.png'),
    (14, 'Master Damas', 'Gadiel Sodi Medina Fuentes',        '/fotos_categorias/imagenpredeterminada.png', '/profesores/fotopredeterminadaprofe.png');

SELECT setval(pg_get_serial_sequence('categories', 'id'), COALESCE((SELECT MAX(id) FROM categories), 1));

-- 4. Insertar los 41 bloques de entrenamiento
INSERT INTO trainings (gym_id, category_id, day_of_week, start_time, end_time) VALUES
    -- 1. Minivoley
    (3, 1, 'Lunes',     '18:00', '19:00'),
    (3, 1, 'Jueves',    '18:00', '19:00'),
    (2, 1, 'Viernes',   '16:30', '17:30'),
    -- 2. U12 G1 Damas
    (2, 2, 'Martes',    '17:30', '19:00'),
    (2, 2, 'Miércoles', '17:30', '19:00'),
    (2, 2, 'Viernes',   '17:30', '19:00'),
    -- 3. U12 G2 Damas
    (2, 3, 'Lunes',     '17:30', '19:00'),
    (2, 3, 'Jueves',    '17:30', '19:00'),
    (1, 3, 'Viernes',   '16:00', '17:30'),
    -- 4. U14 G1 Damas
    (1, 4, 'Lunes',     '17:30', '19:00'),
    (1, 4, 'Jueves',    '17:30', '19:00'),
    (1, 4, 'Viernes',   '17:30', '19:00'),
    -- 5. U14 G2 Damas
    (2, 5, 'Lunes',     '19:00', '20:30'),
    (1, 5, 'Miércoles', '17:30', '19:00'),
    (1, 5, 'Viernes',   '19:00', '20:30'),
    -- 6. U14 Varones
    (3, 6, 'Martes',    '17:30', '19:00'),
    (3, 6, 'Miércoles', '19:00', '20:30'),
    (3, 6, 'Viernes',   '17:30', '19:00'),
    -- 7. U16 G1 Damas
    (1, 7, 'Lunes',     '19:00', '20:30'),
    (1, 7, 'Martes',    '19:00', '20:30'),
    (1, 7, 'Jueves',    '19:00', '20:30'),
    -- 8. U16 G2 Damas
    (1, 8, 'Martes',    '17:30', '19:00'),
    (2, 8, 'Miércoles', '19:00', '20:30'),
    (2, 8, 'Viernes',   '19:00', '20:30'),
    -- 9. U16 Varones
    (3, 9, 'Lunes',     '19:00', '20:30'),
    (3, 9, 'Martes',    '19:00', '20:30'),
    (3, 9, 'Jueves',    '19:00', '20:30'),
    -- 10. U18 Damas
    (1, 10, 'Martes',    '20:30', '22:00'),
    (1, 10, 'Miércoles', '19:00', '20:30'),
    (1, 10, 'Jueves',    '20:30', '22:00'),
    -- 11. U18 Varones
    (3, 11, 'Martes',    '20:30', '22:00'),
    (3, 11, 'Jueves',    '20:30', '22:00'),
    (3, 11, 'Viernes',   '19:00', '20:30'),
    -- 12. TC Damas
    (1, 12, 'Lunes',     '20:30', '22:00'),
    (1, 12, 'Miércoles', '20:30', '22:00'),
    (1, 12, 'Viernes',   '20:30', '22:00'),
    -- 13. TC Varones
    (3, 13, 'Lunes',     '20:30', '22:00'),
    (3, 13, 'Miércoles', '20:30', '22:00'),
    (3, 13, 'Viernes',   '20:30', '22:00'),
    -- 14. Master Damas
    (2, 14, 'Martes',    '20:30', '22:00'),
    (2, 14, 'Jueves',    '20:30', '22:00');

COMMIT;
