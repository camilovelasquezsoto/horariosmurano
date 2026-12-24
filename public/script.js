/**
 * LÓGICA INTEGRAL - MURANO VOLEY "NEXT LEVEL"
 */

const API_BASE_URL = '/api';

const days = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'];
// Bloques por defecto si no hay datos (la grilla se construye dinámicamente según los entrenamientos)
const baseTimeSlots = ["09:00", "10:30", "12:00", "17:30", "19:00", "20:30"];
const BLOCK_MINUTES = 90;
const timeMap = {
    "09:00": "09:00–10:30",
    "10:30": "10:30–12:00",
    "12:00": "12:00–13:30",
    "16:00": "16:00–17:30",
    "16:30": "16:30–17:30",
    "17:30": "17:30–19:00",
    "18:00": "18:00–19:00",
    "19:00": "19:00–20:30",
    "20:30": "20:30–22:00",
    "22:00": "22:00–23:30"
};

// Caché en memoria para navegación instantánea entre pestañas
const apiCache = new Map();

async function cachedFetch(path) {
    if (apiCache.has(path)) {
        return apiCache.get(path);
    }
    const res = await fetch(`${API_BASE_URL}${path}`);
    if (!res.ok) {
        throw new Error(`Error ${res.status}: Problema con la base de datos.`);
    }
    const data = await res.json();
    apiCache.set(path, data);
    return data;
}

function invalidateScheduleCache() {
    apiCache.clear();
}

/** Mapea horarios específicos (ej. Minivoley 16:30 o 18:00) al bloque principal de la grilla */
function mapStartTimeToGridSlot(startTime) {
    const t = String(startTime || '').slice(0, 5);
    if (t === '16:30') return '16:00';
    if (t === '18:00') return '17:30';
    return t;
}

/** Formatea el rango horario exacto de un entrenamiento */
function formatExactTimeRange(startTime, endTime) {
    const start = String(startTime || '').slice(0, 5);
    const end = endTime ? String(endTime).slice(0, 5) : '';
    if (start && end) return `${start}–${end}`;
    return timeMap[start] || start;
}

function timeToMinutes(t) {
    const [h, m] = String(t || '0:0').slice(0, 5).split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
}

function minutesToTime(mins) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Hora de término estándar de un bloque de la grilla */
function getSlotDefaultEnd(slot) {
    const label = timeMap[slot];
    if (label && label.includes('–')) return label.split('–')[1];
    return minutesToTime(timeToMinutes(slot) + BLOCK_MINUTES);
}

/** Etiqueta visible de un bloque (ej. "09:00–10:30") */
function getSlotLabel(slot) {
    return timeMap[slot] || `${slot}–${getSlotDefaultEnd(slot)}`;
}

/** ¿El entrenamiento tiene un horario distinto al bloque estándar? (ej. Minivóley 10:30–11:30) */
function hasCustomTime(t) {
    const start = String(t.start_time || '').slice(0, 5);
    const slot = mapStartTimeToGridSlot(start);
    if (start !== slot) return true;
    const end = t.end_time ? String(t.end_time).slice(0, 5) : '';
    return Boolean(end) && end !== getSlotDefaultEnd(slot);
}

/**
 * Construye las filas de la grilla según los entrenamientos existentes.
 * Devuelve bloques ordenados e inserta una fila de "Break" cuando hay
 * un hueco largo entre bloques (ej. verano: 13:30 – 17:30).
 */
function buildScheduleRows(trs) {
    const slotSet = new Set((trs || []).map(t => mapStartTimeToGridSlot(t.start_time)).filter(Boolean));
    const slots = slotSet.size > 0
        ? [...slotSet].sort((a, b) => timeToMinutes(a) - timeToMinutes(b))
        : [...baseTimeSlots];

    const rows = [];
    slots.forEach((slot, i) => {
        if (i > 0) {
            const prevEnd = timeToMinutes(getSlotDefaultEnd(slots[i - 1]));
            const gap = timeToMinutes(slot) - prevEnd;
            if (gap >= 60) {
                rows.push({ type: 'break', from: minutesToTime(prevEnd), to: slot });
            }
        }
        rows.push({ type: 'slot', slot });
    });
    return rows;
}

function getBreakLabel(row) {
    return `☀️ Break ${row.from} – ${row.to}`;
}

const DEFAULT_IMAGE          = '/logomurano.png';                                     // fallback global
const DEFAULT_IMAGE_CAT      = '/fotos_categorias/imagenpredeterminada.webp';         // categorías sin foto
const DEFAULT_IMAGE_TRAINER  = '/profesores/fotopredeterminadaprofe.webp';            // entrenadores sin foto

const WEBP_ASSET_FOLDERS = ['/fotos_categorias/', '/fotos_gym/', '/profesores/'];

/** Convierte rutas locales .png optimizadas a .webp manteniendo compatibilidad con URLs externas */
function resolveAssetUrl(url, fallback = DEFAULT_IMAGE) {
    if (!url) return fallback;
    const clean = String(url).trim();
    if (WEBP_ASSET_FOLDERS.some(prefix => clean.startsWith(prefix)) && clean.toLowerCase().endsWith('.png')) {
        return clean.slice(0, -4) + '.webp';
    }
    return clean;
}

/** Petición autenticada con Bearer token y manejo automático de sesión expirada */
async function authFetch(path, options = {}) {
    const token = localStorage.getItem('auth_token');
    const headers = { ...(options.headers || {}) };
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }
    const res = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
    if (res.status === 401) {
        localStorage.removeItem('auth_token');
        localStorage.removeItem('user_id');
        localStorage.removeItem('email');
        localStorage.removeItem('role');
        updateUI();
        toast('🔒 Sesión expirada. Ingresa nuevamente.');
    }
    return res;
}


// Descripciones y rangos de edad por categoría
const CATEGORY_DESCRIPTIONS = {
    'Escuela de Verano': 'Escuela de Verano · Profesor por definir',
    'Minivoley':    'Mini Voley · Iniciación formativa',
    'Mini Voley':   'Mini Voley · Iniciación formativa',
    'U12 G1 Damas': 'Sub 12 Grupo 1 · Damas',
    'U12 G2 Damas': 'Sub 12 Grupo 2 · Damas',
    'U12 DAMAS':    'Sub 12 · Damas',
    'U14 G1 Damas': 'Sub 14 Grupo 1 · Damas',
    'U14 G2 Damas': 'Sub 14 Grupo 2 · Damas',
    'U14 DAMAS':    'Sub 14 · Damas',
    'U14 B DAMAS':  'Sub 14 Grupo 2 · Damas',
    'U14 Varones':  'Sub 14 · Varones',
    'U14 VARONES':  'Sub 14 · Varones',
    'U16 G1 Damas': 'Sub 16 Grupo 1 · Damas',
    'U16 G2 Damas': 'Sub 16 Grupo 2 · Damas',
    'U16 A DAMAS':  'Sub 16 Grupo 1 · Damas',
    'U16 B DAMAS':  'Sub 16 Grupo 2 · Damas',
    'U16 Varones':  'Sub 16 · Varones',
    'U16 VARONES':  'Sub 16 · Varones',
    'U18 Damas':    'Sub 18 · Damas',
    'U18 G1 Damas': 'Sub 18 Grupo 1 · Damas',
    'U18 G2 Damas': 'Sub 18 Grupo 2 · Damas',
    'U18 DAMAS':    'Sub 18 · Damas',
    'U18 Varones':  'Sub 18 · Varones',
    'U18 VARONES':  'Sub 18 · Varones',
    'TC Damas':     'Todo Competidor · Damas',
    'Tc damas':     'Todo Competidor · Damas',
    'TC Varones':   'Todo Competidor · Varones',
    'Tc varones':   'Todo Competidor · Varones',
    'Master Damas': 'Categoría Máster · Damas'
};

/** Simplifica "Cancha 1 - Centro Deportivo" → "Cancha 1" */
function simplifyGymName(name) {
    return name ? name.split(' - ')[0] : '';
}

/** Badge de género/tipo para tarjetas de categoría */
function getCategoryBadge(name) {
    const n = (name || '').toUpperCase();
    if (n.includes('ESCUELA'))                      return '<span class="cat-badge badge-summer">☀️ Escuela de Verano</span>';
    if (n.includes('MINI'))                         return '<span class="cat-badge badge-mini">🏐 Mini Voley</span>';
    if (n.includes('MASTER'))                       return '<span class="cat-badge badge-master">⭐ Máster · Damas</span>';
    if (n.startsWith('TC') && n.includes('DAMA'))   return '<span class="cat-badge badge-damas">🏆 TC · Damas</span>';
    if (n.startsWith('TC') && n.includes('VARON'))  return '<span class="cat-badge badge-varones">🏆 TC · Varones</span>';
    if (n.includes('DAMA'))                         return '<span class="cat-badge badge-damas">♀ Damas</span>';
    if (n.includes('VARON'))                        return '<span class="cat-badge badge-varones">♂ Varones</span>';
    return '';
}

/** Detecta género/grupo para atributo data-gender */
function getCategoryGender(name) {
    const n = (name || '').toUpperCase();
    if (n.includes('ESCUELA')) return 'summer';
    if (n.includes('MINI'))   return 'mini';
    if (n.includes('MASTER')) return 'master';
    if (n.includes('DAMA'))   return 'damas';
    if (n.includes('VARON'))  return 'varones';
    return 'all';
}

let activeCategoryGenderFilter = 'all';
let activeListSearchQuery = '';

/** Aplica filtro combinado de género + búsqueda en tarjetas */
function applyCategoryCardFilters() {
    const q = activeListSearchQuery.trim().toLowerCase();
    document.querySelectorAll('.card[data-gender]').forEach(card => {
        const g = card.dataset.gender || 'all';
        const matchGender = activeCategoryGenderFilter === 'all'
            || g === activeCategoryGenderFilter
            || (activeCategoryGenderFilter === 'damas' && g === 'master');
        const text = (card.dataset.search || '').toLowerCase();
        const matchSearch = !q || text.includes(q);
        card.style.display = (matchGender && matchSearch) ? '' : 'none';
    });
}

/** Filtra tarjetas de categoría por género */
function filterCategories(gender, btn) {
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    activeCategoryGenderFilter = gender;
    applyCategoryCardFilters();
}

/** Filtra tarjetas de categoría o profesores por texto */
function filterCardsByText(query) {
    activeListSearchQuery = query || '';
    applyCategoryCardFilters();
}

/** Clase CSS de color según género/tipo del evento */
function getEventGenderClass(categoryName) {
    const n = (categoryName || '').toUpperCase();
    if (n.includes('ESCUELA')) return 'ev-summer';
    if (n.includes('MINI'))   return 'ev-mini';
    if (n.includes('MASTER')) return 'ev-master';
    if (n.startsWith('TC'))   return 'ev-tc';
    if (n.includes('DAMA'))   return 'ev-damas';
    if (n.includes('VARON'))  return 'ev-varones';
    return '';
}

function getFullWeekPillClass(categoryName) {
    const n = (categoryName || '').toUpperCase();
    if (n.includes('ESCUELA')) return 'fw-pill-summer';
    if (n.includes('MINI'))   return 'fw-pill-mini';
    if (n.includes('MASTER')) return 'fw-pill-master';
    if (n.startsWith('TC'))   return 'fw-pill-tc';
    if (n.includes('DAMA'))   return 'fw-pill-damas';
    if (n.includes('VARON'))  return 'fw-pill-varones';
    return 'fw-pill-tc';
}

/** Marca el botón activo en el nav inferior móvil */
function setMobileNav(activeId) {
    document.querySelectorAll('.mob-nav-btn').forEach(b => b.classList.remove('active'));
    const btn = document.getElementById(activeId);
    if (btn) btn.classList.add('active');
}

/**
 * --- UTILIDADES ---
 */

function safeKey(str) {
    return String(str).replace(/[^a-zA-Z0-9_-]/g, '_');
}

function escQ(str) {
    return String(str || '').replace(/'/g, "\\'");
}

function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function toast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.remove('show'), 3000);
}

function showView(v) {
    if (v === 'finance-view') {
        const isAdmin = localStorage.getItem('role') === 'admin' && Boolean(localStorage.getItem('auth_token'));
        if (!isAdmin) {
            toast('🔒 Acceso exclusivo para administradores');
            showView('auth-view');
            return;
        }
    }
    const views = ['main-view', 'auth-view', 'admin-panel-view', 'finance-view', 'summer-school-view'];
    views.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
    });
    const target = document.getElementById(v);
    if (target) target.classList.remove('hidden');
    if (v === 'main-view') {
        const listEl = document.getElementById('list-container');
        if (listEl && !listEl.innerHTML.trim()) {
            renderList('gym');
        }
        const p = (window.location.pathname || '').replace(/\/+$/, '');
        if ((p === '/verano' || p === '/escuela-de-verano' || window.location.hash === '#verano') && window.history?.replaceState) {
            window.history.replaceState(null, '', '/');
        }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

/**
 * --- RENDERIZADO Y SKELETONS ---
 */

function renderSkeletons(count = 4) {
    const container = document.getElementById('list-container');
    if (!container) return;
    container.innerHTML = Array(count).fill(0).map(() => `
        <div class="card">
            <div class="card-inner">
                <div class="card-info">
                    <div class="img-box skeleton"></div>
                    <div class="card-text-group">
                        <div class="skeleton" style="height:24px; width:80%; margin-bottom:10px;"></div>
                        <div class="skeleton" style="height:16px; width:60%;"></div>
                    </div>
                </div>
            </div>
        </div>
    `).join('');
}

async function renderList(type) {
    showView('main-view');
    activeCategoryGenderFilter = 'all';
    activeListSearchQuery = '';
    if (!apiCache.has(type === 'gym' ? '/gyms' : type === 'cat' ? '/categories' : '/trainers')) {
        renderSkeletons();
    }

    const url = type === 'gym' ? '/gyms' : type === 'cat' ? '/categories' : '/trainers';

    try {
        const data = await cachedFetch(url);
        const container = document.getElementById('list-container');

        if (!data || data.length === 0) {
            container.innerHTML = `<p style="grid-column:1/-1; text-align:center; color:var(--text-dim); padding:40px;">No hay datos cargados.</p>`;
            document.getElementById('global-map-container').classList.add('hidden');
            return;
        }

        // Estado activo en nav superior e inferior móvil
        document.querySelectorAll('.nav-bar button').forEach(b => b.classList.remove('active'));
        const activeNavBtn = document.querySelector(`.nav-bar button[onclick*="'${type}'"]`);
        if (activeNavBtn) activeNavBtn.classList.add('active');
        setMobileNav(type === 'gym' ? 'mob-canchas' : type === 'cat' ? 'mob-categorias' : 'mob-profes');

        // Renderizado especial para el complejo de canchas
        if (type === 'gym') {
            document.getElementById('global-map-wrapper').classList.add('hidden');
            renderGymComplex(data);
            return;
        }

        document.getElementById('global-map-wrapper').classList.add('hidden');

        // Barra de filtros y búsqueda para categorías y profesores (filtros según categorías existentes)
        const presentGenders = new Set(type === 'cat' ? data.map(c => getCategoryGender(c.name)) : []);
        const catFilterDefs = [
            ['damas', '♀ Damas'],
            ['varones', '♂ Varones'],
            ['mini', '🏐 Mini'],
            ['summer', '☀️ Escuela'],
            ['master', '⭐ Máster']
        ].filter(([g]) => presentGenders.has(g));
        const toolsBar = type === 'cat' ? `
        <div class="list-tools-bar">
            <div class="filter-bar" style="padding:0;">
                <span class="filter-label">Filtrar:</span>
                <button class="filter-btn active" onclick="filterCategories('all', this)">Todos</button>
                ${catFilterDefs.map(([g, lbl]) => `<button class="filter-btn" onclick="filterCategories('${g}', this)">${lbl}</button>`).join('')}
            </div>
            <div class="list-search-box">
                <input type="text" class="list-search-input" placeholder="🔍 Buscar categoría o profesor..." oninput="filterCardsByText(this.value)">
            </div>
        </div>` : `
        <div class="list-tools-bar">
            <div class="list-search-box" style="max-width:380px;">
                <input type="text" class="list-search-input" placeholder="🔍 Buscar profesor..." oninput="filterCardsByText(this.value)">
            </div>
        </div>`;

        container.innerHTML = toolsBar + data.map(item => {
            const key    = safeKey(item.id || item.name);
            const rawId  = type === 'trainer' ? item.name : item.id;
            const fallbackImg = type === 'cat' ? DEFAULT_IMAGE_CAT
                : type === 'trainer' ? DEFAULT_IMAGE_TRAINER
                : DEFAULT_IMAGE;
            const imgSrc = type === 'cat'
                ? resolveAssetUrl(item.image_url, DEFAULT_IMAGE_CAT)
                : type === 'trainer'
                    ? resolveAssetUrl(item.trainer_image_url || item.image_url, DEFAULT_IMAGE_TRAINER)
                    : resolveAssetUrl(item.image_url, DEFAULT_IMAGE);
            const badge  = type === 'cat' ? getCategoryBadge(item.name) : '';
            const desc   = type === 'cat' ? (CATEGORY_DESCRIPTIONS[item.name] || '') : '';
            const coachLine = type === 'cat'
                ? `<div class="card-coach-tag">🏐 ${escapeHtml(item.trainer_name || 'Profesor por definir')}</div>`
                : '';
            const gender = type === 'cat' ? getCategoryGender(item.name) : 'all';
            const searchMeta = escapeHtml(`${item.name || ''} ${item.trainer_name || ''}`);

            return `
            <div class="card" id="card-wrapper-${key}" data-gender="${gender}" data-search="${searchMeta}">
                <div class="card-inner">
                    <div class="card-info">
                        <div class="img-box">
                            <img src="${imgSrc}"
                                 onerror="this.src='${fallbackImg}'"
                                 loading="lazy">
                            <div class="img-overlay">
                                <span class="img-overlay-name">${escapeHtml(item.name)}</span>
                            </div>
                        </div>
                        <div class="card-text-group">
                            ${badge ? `<div class="cat-badge-wrapper">${badge}</div>` : ''}
                            <h3 class="card-title-mobile">${escapeHtml(item.name)}</h3>
                            ${desc ? `<p class="cat-description">${desc}</p>` : ''}
                            ${coachLine}
                            <button class="primary" onclick="toggleSchedule(this, '${type}', '${escQ(String(rawId))}', '${key}')"
                                    style="width:100%; margin-top:12px;">
                                Ver Horarios
                            </button>
                            ${type === 'cat' && localStorage.getItem('user_id') ? `
                            <button onclick="saveCategoryFavs(this, ${item.id})" style="width:100%; margin-top:8px; padding:10px; background:transparent; border:1px solid #d0d7e6; color:var(--text-muted); font-size:0.8rem; display:flex; justify-content:center; align-items:center; gap:5px;">
                                ⭐ Guardar Categoría
                            </button>
                            ` : ''}
                        </div>
                    </div>
                    <div class="card-schedule hidden" id="sched-${key}"></div>
                </div>
            </div>`;
        }).join('');

        // Animación escalonada de entrada (sin bloquear visibilidad si no hay animación)
        requestAnimationFrame(() => {
            document.querySelectorAll('#list-container .card').forEach((card, i) => {
                card.style.animation = `slideUp 0.35s cubic-bezier(0.16,1,0.3,1) ${Math.min(i, 8) * 0.04}s both`;
            });
        });
    } catch (e) {
        console.error(e);
        const container = document.getElementById('list-container');
        document.getElementById('global-map-container').classList.add('hidden');
        container.innerHTML = `
            <div style="grid-column:1/-1; text-align:center; padding:40px;">
                <p style="color:var(--accent); font-weight:bold;">⚠️ Error de conexión</p>
                <p style="color:var(--text-dim); margin-top:10px;">${e.message}</p>
                <button onclick="invalidateScheduleCache(); renderList('${type}')" style="margin-top:20px;">Reintentar</button>
            </div>
        `;
    }
}

/**
 * --- COMPLEJO DE CANCHAS ---
 * Renderiza una tarjeta panorámica con vista semanal completa (3 canchas)
 * y botones individuales por cancha.
 */
function renderGymComplex(gyms) {
    const container = document.getElementById('list-container');
    const sharedImage = resolveAssetUrl(gyms[0]?.image_url, '');
    const sharedAddress = gyms[0]?.address || '';
    const mapUrl = sharedAddress ? buildMapUrl(sharedAddress) : null;

    const courtButtons = gyms.map(gym => {
        const courtNum = gym.name.split(' - ')[0]; // "Cancha 1"
        const key = safeKey(gym.id);
        return `
        <button class="court-btn" id="court-btn-${key}" data-gym-id="${gym.id}" data-action="Ver Horarios"
            onclick="toggleGymSchedule(this, ${gym.id}, '${escQ(courtNum)}', '${key}')">
            <span class="court-number">${courtNum.replace(/\D/g, '')}</span>
            <div class="court-btn-info">
                <span class="court-label">${courtNum}</span>
                <span class="court-action">Ver Horarios</span>
            </div>
            <span class="court-chevron">›</span>
        </button>`;
    }).join('');

    container.innerHTML = `
    <div class="complex-card" id="complex-card">
        <div class="complex-photo">
            <img src="${sharedImage}"
                 onerror="this.style.background='linear-gradient(135deg,#080d20,#18213f)'"
                 alt="Centro Deportivo Austral" loading="lazy">
            <div class="complex-photo-overlay">
                <div>
                    <h2 class="complex-title">Centro Deportivo Austral</h2>
                    <p class="complex-subtitle">Puerto Montt &nbsp;·&nbsp; ${gyms.length} Canchas</p>
                </div>
                ${mapUrl ? `
                <a href="${sharedAddress}" target="_blank" rel="noopener" class="complex-map-btn">
                    🗺️ Ver Mapa
                </a>` : ''}
            </div>
        </div>
        <div class="complex-courts">
            <button class="court-btn court-btn-all" id="court-btn-all" data-action="Ver Semana"
                onclick="toggleFullWeekSchedule(this)">
                <span class="court-number">📅</span>
                <div class="court-btn-info">
                    <span class="court-label">Semana Completa</span>
                    <span class="court-action">Ver Semana</span>
                </div>
                <span class="court-chevron">›</span>
            </button>
            ${courtButtons}
        </div>
        <div class="complex-schedule hidden" id="complex-schedule">
            <div class="complex-sched-header" id="complex-sched-header"></div>
            <div id="complex-sched-content"></div>
        </div>
    </div>`;

    markFreeCourts();
}

/** Marca las canchas sin entrenamientos como "Libre" (ej. Cancha 2 en verano) */
async function markFreeCourts() {
    try {
        const trs = await cachedFetch('/trainings/all');
        const usedGymIds = new Set(trs.map(t => String(t.gym_id)));
        document.querySelectorAll('.court-btn[data-gym-id]').forEach(btn => {
            const isFree = !usedGymIds.has(String(btn.dataset.gymId));
            btn.classList.toggle('court-free', isFree);
            btn.dataset.action = isFree ? 'Libre esta temporada' : 'Ver Horarios';
            if (!btn.classList.contains('active')) {
                const act = btn.querySelector('.court-action');
                if (act) act.textContent = btn.dataset.action;
            }
        });
        const usedCount = document.querySelectorAll('.court-btn[data-gym-id]:not(.court-free)').length;
        const allBtn = document.getElementById('court-btn-all');
        if (allBtn && usedCount > 0) {
            allBtn.dataset.action = `Ver ${usedCount} ${usedCount === 1 ? 'Cancha' : 'Canchas'}`;
            if (!allBtn.classList.contains('active')) {
                allBtn.querySelector('.court-action').textContent = allBtn.dataset.action;
            }
        }
    } catch (e) {
        // Sin conexión: se mantienen las etiquetas por defecto
    }
}

function resetComplexButtons() {
    document.querySelectorAll('.court-btn').forEach(b => {
        b.classList.remove('active');
        const act = b.querySelector('.court-action');
        if (act) act.textContent = b.dataset.action || (b.id === 'court-btn-all' ? 'Ver Semana' : 'Ver Horarios');
        const chev = b.querySelector('.court-chevron');
        if (chev) chev.textContent = '›';
    });
}

async function toggleFullWeekSchedule(btn) {
    const schedule = document.getElementById('complex-schedule');
    const header   = document.getElementById('complex-sched-header');
    const content  = document.getElementById('complex-sched-content');
    const isOpen   = btn.classList.contains('active');

    resetComplexButtons();
    if (isOpen) {
        schedule.classList.add('hidden');
        return;
    }

    btn.querySelector('.court-action').textContent = 'Cargando...';

    try {
        const trs = await cachedFetch('/trainings/all');
        const presentGenders = new Set(trs.map(t => getCategoryGender(t.category_name)));
        const weekFilterDefs = [
            ['damas', '♀ Damas'],
            ['varones', '♂ Varones'],
            ['mini', '🏐 Mini'],
            ['summer', '☀️ Escuela'],
            ['master', '⭐ Máster']
        ].filter(([g]) => presentGenders.has(g));
        header.innerHTML = `
            <div class="complex-sched-title" style="justify-content:space-between; flex-wrap:wrap; gap:10px;">
                <span><span class="court-dot"></span> Programación Semanal · Centro Deportivo Austral</span>
                <div class="filter-bar" style="padding:0;">
                    <button class="filter-btn active" onclick="filterFullWeekMatrix('all', this)">Todas</button>
                    ${weekFilterDefs.map(([g, lbl]) => `<button class="filter-btn" onclick="filterFullWeekMatrix('${g}', this)">${lbl}</button>`).join('')}
                </div>
            </div>`;
        content.innerHTML = generateFullWeekMatrixHTML(trs);
        schedule.classList.remove('hidden');

        btn.classList.add('active');
        btn.querySelector('.court-action').textContent = 'Ocultar';
        btn.querySelector('.court-chevron').textContent = '∨';

        schedule.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch (e) {
        btn.querySelector('.court-action').textContent = btn.dataset.action || 'Ver Semana';
        toast('Error al cargar semana completa');
    }
}

function filterFullWeekMatrix(gender, btn) {
    document.querySelectorAll('#complex-sched-header .filter-btn').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
    document.querySelectorAll('.fw-pill[data-gender]').forEach(pill => {
        const g = pill.dataset.gender;
        const show = gender === 'all' || g === gender || (gender === 'damas' && g === 'master');
        pill.style.opacity = show ? '1' : '0.12';
    });
}

function generateFullWeekMatrixHTML(trs) {
    if (!trs || trs.length === 0) {
        return `<div class="empty-schedule">
            <span class="empty-icon">🏐</span>
            <p class="empty-title">Horarios próximamente</p>
            <p class="empty-sub">No hay entrenamientos registrados aún.</p>
        </div>`;
    }

    const scheduleRows = buildScheduleRows(trs);
    const allCourts = ['Cancha 1', 'Cancha 2', 'Cancha 3'];
    const activeCourtSet = new Set(trs.map(t => simplifyGymName(t.gym_name).toLowerCase()));
    const courts = allCourts.filter(c => activeCourtSet.has(c.toLowerCase()));
    const visibleCourts = courts.length > 0 ? courts : allCourts;
    const freeCourts = allCourts.filter(c => !activeCourtSet.has(c.toLowerCase()));
    const colCount = 1 + days.length * visibleCourts.length;
    const hasSummerSchool = trs.some(t => getCategoryGender(t.category_name) === 'summer');
    const hasMaster = trs.some(t => getCategoryGender(t.category_name) === 'master');

    let html = `
    <div class="fw-legend">
        <span class="fw-legend-item"><span class="fw-legend-dot" style="background:#f472b6;"></span>Damas</span>
        <span class="fw-legend-item"><span class="fw-legend-dot" style="background:#60a5fa;"></span>Varones</span>
        <span class="fw-legend-item"><span class="fw-legend-dot" style="background:#4ade80;"></span>Minivoley</span>
        <span class="fw-legend-item"><span class="fw-legend-dot" style="background:#ff784e;"></span>Todo Competidor (TC)</span>
        ${hasSummerSchool ? `<span class="fw-legend-item"><span class="fw-legend-dot" style="background:#eab308;"></span>Escuela de Verano</span>` : ''}
        ${hasMaster ? `<span class="fw-legend-item"><span class="fw-legend-dot" style="background:#fbbf24;"></span>Máster</span>` : ''}
        ${freeCourts.length > 0 ? `<span class="fw-free-badge">ℹ️ ${freeCourts.join(', ')} libre esta temporada</span>` : ''}
    </div>
    <div class="full-week-wrap">
        <table class="full-week-table ${visibleCourts.length <= 2 ? 'fw-compact-2courts' : ''}">
            <thead>
                <tr class="fw-days-row">
                    <th class="fw-time-col" rowspan="2">Horario</th>
                    ${days.map(d => `<th colspan="${visibleCourts.length}">${d}</th>`).join('')}
                </tr>
                <tr class="fw-courts-row">
                    ${days.map(() => visibleCourts.map(c => `<th>${c}</th>`).join('')).join('')}
                </tr>
            </thead>
            <tbody>`;

    scheduleRows.forEach(row => {
        if (row.type === 'break') {
            html += `<tr class="fw-break-row"><td colspan="${colCount}">${getBreakLabel(row)}</td></tr>`;
            return;
        }
        const slot = row.slot;
        html += `<tr><td class="fw-time-col">${getSlotLabel(slot)}</td>`;
        days.forEach(day => {
            visibleCourts.forEach(court => {
                const matches = trs.filter(t =>
                    t.day_of_week === day &&
                    mapStartTimeToGridSlot(t.start_time) === slot &&
                    simplifyGymName(t.gym_name).toLowerCase() === court.toLowerCase()
                );
                if (matches.length === 0) {
                    html += `<td class="fw-empty-cell"></td>`;
                } else {
                    const pills = matches.map(match => {
                        const pillClass = getFullWeekPillClass(match.category_name);
                        const g = getCategoryGender(match.category_name);
                        const custom = hasCustomTime(match);
                        const exactLabel = custom ? formatExactTimeRange(match.start_time, match.end_time) : '';
                        const tip = `${match.category_name} · ${match.trainer_name || 'Profesor por definir'} (${court}) · Clic para ver categoría`;
                        return `<button type="button" class="fw-pill fw-pill-clickable ${pillClass}" data-gender="${g}" title="${escapeHtml(tip)}" onclick="jumpToCategory('${match.category_id}')">
                            <span>${escapeHtml(match.category_name)}</span>
                            ${exactLabel ? `<span class="fw-pill-time">${exactLabel}</span>` : ''}
                        </button>`;
                    }).join('');
                    html += `<td><div class="fw-cell-stack">${pills}</div></td>`;
                }
            });
        });
        html += `</tr>`;
    });

    html += `</tbody></table></div>`;
    return html;
}

/** Salta desde la tabla semanal directo a la tarjeta y horario de esa categoría */
async function jumpToCategory(categoryId) {
    await renderList('cat');
    const key = safeKey(categoryId);
    const card = document.getElementById(`card-wrapper-${key}`);
    const btn = card ? card.querySelector('button.primary') : null;
    if (btn) {
        await toggleSchedule(btn, 'cat', String(categoryId), key);
    }
}

async function getTrainingsFiltered(type, id) {
    const all = await cachedFetch('/trainings/all');
    if (type === 'gym') return all.filter(t => String(t.gym_id) === String(id));
    if (type === 'cat') return all.filter(t => String(t.category_id) === String(id));
    return all.filter(t => String(t.trainer_name || '') === String(id));
}

async function toggleGymSchedule(btn, gymId, gymName, key) {
    const schedule   = document.getElementById('complex-schedule');
    const header     = document.getElementById('complex-sched-header');
    const content    = document.getElementById('complex-sched-content');
    const isOpen     = btn.classList.contains('active');

    resetComplexButtons();

    // Si era el mismo abierto, cierra
    if (isOpen) {
        schedule.classList.add('hidden');
        return;
    }

    // Indicar carga
    btn.querySelector('.court-action').textContent = 'Cargando...';

    try {
        const trs = await getTrainingsFiltered('gym', gymId);

        header.innerHTML = `
            <div class="complex-sched-title">
                <span class="court-dot"></span>${gymName}
            </div>`;
        content.innerHTML = generateGridHTML(trs, 'gym');
        schedule.classList.remove('hidden');

        btn.classList.add('active');
        btn.querySelector('.court-action').textContent = 'Ocultar';
        btn.querySelector('.court-chevron').textContent = '∨';

        schedule.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch (e) {
        btn.querySelector('.court-action').textContent = 'Ver Horarios';
        toast('Error al obtener horarios');
    }
}

async function toggleSchedule(btn, type, id, wrapperKey) {
    const container = document.getElementById(`sched-${wrapperKey}`);
    const cardWrapper = document.getElementById(`card-wrapper-${wrapperKey}`);
    const map = document.getElementById(`map-${wrapperKey}`);

    if (!container.classList.contains('hidden')) {
        container.classList.add('hidden');
        if (map) map.classList.add('hidden');
        cardWrapper.classList.remove('expanded');
        btn.textContent = 'Ver Horarios';
        btn.classList.add('primary');
        return;
    }

    btn.textContent = 'Cargando...';

    try {
        const trs = await getTrainingsFiltered(type, id);
        
        container.innerHTML = generateGridHTML(trs, type);
        container.classList.remove('hidden');
        if (map) map.classList.remove('hidden');
        
        cardWrapper.classList.add('expanded');
        btn.textContent = 'Ocultar';
        btn.classList.remove('primary');
        
        cardWrapper.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch (e) {
        btn.textContent = 'Ver Horarios';
        toast('Error al obtener horarios');
    }
}

// (funciones generateGridHTML y renderEventCard definidas más abajo — versiones con viewType)

/**
 * --- ADMINISTRACIÓN ---
 */

async function loadAdminPanel() {
    showView('admin-panel-view');
    try {
        const [gyms, cats, trainers] = await Promise.all([
            (await fetch(`${API_BASE_URL}/gyms`)).json(),
            (await fetch(`${API_BASE_URL}/categories`)).json(),
            (await fetch(`${API_BASE_URL}/trainers`)).json()
        ]);

        document.getElementById('t_gym').innerHTML = gyms.map(g => `<option value="${g.id}">${g.name}</option>`).join('');
        document.getElementById('t_cat').innerHTML = cats.map(c => `<option value="${c.id}">${c.name}</option>`).join('');

        document.getElementById('manage-gyms').innerHTML = `
            <details>
                <summary>Gestionar Canchas (${gyms.length})</summary>
                ${gyms.map(g => `
                <div class="admin-list-item">
                    <span>${g.name}</span>
                    <div class="item-actions">
                        <button onclick="deleteData('gyms', ${g.id})">Borrar</button>
                    </div>
                </div>`).join('')}
            </details>`;

        document.getElementById('manage-cats').innerHTML = `
            <details>
                <summary>Gestionar Categorías (${cats.length})</summary>
                ${cats.map(c => `
                <div class="admin-list-item">
                    <span>${c.name} — ${c.trainer_name || 'Sin profesor'}</span>
                    <div class="item-actions">
                        <button onclick="deleteData('categories', ${c.id})">Borrar</button>
                    </div>
                </div>`).join('')}
            </details>`;

        document.getElementById('manage-trainers').innerHTML = `
            <details>
                <summary>Gestionar Profesores (${trainers.length})</summary>
                ${trainers.map(t => `
                <div class="admin-list-item">
                    <span>${t.name}</span>
                    <div class="item-actions">
                        <button onclick="deleteTrainer('${escQ(t.name)}')">Desvincular</button>
                    </div>
                </div>`).join('')}
            </details>`;

    } catch (e) { toast('Error al cargar panel'); }

    if (typeof loadSummerRegistrations === 'function') {
        loadSummerRegistrations();
    }
}

async function saveTraining() {
    const rawVal = document.getElementById('t_start').value;
    const [startVal, explicitEnd] = rawVal.split('|');
    const endMap = {
        '09:00': '10:30',
        '10:30': '12:00',
        '12:00': '13:30',
        '16:00': '17:30',
        '16:30': '17:30',
        '17:30': '19:00',
        '18:00': '19:00',
        '19:00': '20:30',
        '20:30': '22:00',
        '22:00': '23:30'
    };
    const data = {
        gym_id: document.getElementById('t_gym').value,
        category_id: document.getElementById('t_cat').value,
        day_of_week: document.getElementById('t_day').value,
        start_time: startVal,
        end_time: explicitEnd || endMap[startVal] || null
    };
    const res = await authFetch('/trainings', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(data)
    });
    if (res.ok) {
        invalidateScheduleCache();
        toast('✅ Horario creado');
        setTimeout(() => location.reload(), 800);
    } else if (res.status !== 401) {
        toast('Error al crear horario');
    }
}

async function deleteTraining(id) {
    if (!confirm("⚠️ ATENCIÓN ADMIN:\n\n¿Estás seguro de que deseas ELIMINAR esta clase de la base de datos?\n\n(Esto la borrará del calendario para todos los usuarios).")) return;
    const res = await authFetch(`/trainings/${id}`, { method: 'DELETE' });
    if (res.ok) {
        invalidateScheduleCache();
        toast('Horario eliminado del sistema');
        setTimeout(() => location.reload(), 800);
    } else if (res.status !== 401) {
        toast('No se pudo eliminar el horario');
    }
}

async function saveGym() {
    const name      = document.getElementById('g_name').value.trim();
    const address   = document.getElementById('g_address').value.trim();
    const image_url = document.getElementById('g_img').value.trim();
    if (!name) return toast('El nombre es obligatorio');
    try {
        const res = await authFetch('/gyms', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ name, address, image_url })
        });
        if (res.ok) { invalidateScheduleCache(); toast('✅ Cancha guardada'); loadAdminPanel(); }
        else if (res.status !== 401) toast('Error al guardar la cancha');
    } catch (e) { toast('Error de red'); }
}

async function saveCat() {
    const name               = document.getElementById('cat_name').value.trim();
    const trainer_name       = document.getElementById('trainer_name').value.trim();
    const image_url          = document.getElementById('cat_img').value.trim();
    const trainer_image_url  = document.getElementById('trainer_img').value.trim();
    if (!name) return toast('El nombre es obligatorio');
    try {
        const res = await authFetch('/categories', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ name, trainer_name, image_url, trainer_image_url })
        });
        if (res.ok) { invalidateScheduleCache(); toast('✅ Categoría guardada'); loadAdminPanel(); }
        else if (res.status !== 401) toast('Error al guardar la categoría');
    } catch (e) { toast('Error de red'); }
}

async function deleteTrainer(name) {
    if (!confirm(`¿Desvincular al entrenador "${name}" de todas las categorías?`)) return;
    try {
        const res = await authFetch(`/trainers/${encodeURIComponent(name)}`, { method: 'DELETE' });
        if (res.ok) {
            invalidateScheduleCache();
            toast('Entrenador desvinculado');
            loadAdminPanel();
        } else if (res.status !== 401) {
            toast('No se pudo desvincular');
        }
    } catch (e) { toast('Error al desvincular'); }
}

async function deleteData(type, id) {
    if (!confirm('¿Seguro que deseas eliminar?')) return;
    const res = await authFetch(`/${type}/${id}`, { method: 'DELETE' });
    if (res.ok) {
        invalidateScheduleCache();
        loadAdminPanel();
    } else if (res.status !== 401) {
        toast('No se pudo eliminar');
    }
}

/**
 * --- AUTENTICACIÓN DIFERENCIADA (USUARIO VS ADMINISTRADOR) ---
 */

let currentAuthMode = 'login';

function setAuthMode(mode) {
    currentAuthMode = mode === 'register' ? 'register' : 'login';
    const loginTab = document.getElementById('auth-tab-login');
    const regTab = document.getElementById('auth-tab-register');
    const submitBtn = document.getElementById('auth-submit-btn');
    const hint = document.getElementById('auth-mode-hint');
    const passInput = document.getElementById('l_pass');

    if (loginTab) loginTab.classList.toggle('active', currentAuthMode === 'login');
    if (regTab) regTab.classList.toggle('active', currentAuthMode === 'register');
    if (submitBtn) submitBtn.textContent = currentAuthMode === 'login' ? 'Ingresar' : 'Crear Usuario';
    if (passInput) passInput.autocomplete = currentAuthMode === 'login' ? 'current-password' : 'new-password';
    if (hint) {
        hint.textContent = currentAuthMode === 'login'
            ? 'Ingresa con tu correo y contraseña. Si eres administrador, marca la casilla correspondiente.'
            : 'Crea una cuenta nueva. Si crearás un usuario administrador, marca la casilla e ingresa la clave de administración.';
    }
    showAuthError('');
}

function toggleAdminKeyField() {
    const check = document.getElementById('is_admin_check');
    const box = document.getElementById('admin-key-box');
    const keyInput = document.getElementById('r_key');
    if (!check || !box) return;
    if (check.checked) {
        box.classList.remove('hidden');
        if (keyInput) keyInput.focus();
    } else {
        box.classList.add('hidden');
        if (keyInput) keyInput.value = '';
    }
    showAuthError('');
}

function showAuthError(msg) {
    const el = document.getElementById('auth-error-msg');
    if (!el) return;
    if (!msg) {
        el.textContent = '';
        el.classList.add('hidden');
    } else {
        el.textContent = msg;
        el.classList.remove('hidden');
    }
}

function submitAuthForm(e) {
    if (e) e.preventDefault();
    if (currentAuthMode === 'register') {
        register();
    } else {
        login();
    }
}

async function login() {
    const email = (document.getElementById('l_email')?.value || '').trim();
    const password = document.getElementById('l_pass')?.value || '';
    const isAdmin = Boolean(document.getElementById('is_admin_check')?.checked);
    const adminKey = document.getElementById('r_key')?.value || '';

    showAuthError('');
    if (!email || !password) {
        showAuthError('Completa tu correo y contraseña.');
        return toast('Completa los datos');
    }
    if (isAdmin && !adminKey) {
        showAuthError('Ingresa la clave de administración.');
        return toast('Ingresa la clave de administración');
    }

    try {
        const res = await fetch(`${API_BASE_URL}/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password, isAdmin, adminKey })
        });
        const d = await res.json().catch(() => ({}));
        if (res.ok) {
            localStorage.setItem('user_id', d.user_id);
            localStorage.setItem('email', d.email);
            localStorage.setItem('role', d.role);
            if (d.token) localStorage.setItem('auth_token', d.token);
            toast(d.role === 'admin' ? '🔓 ¡Bienvenido Administrador!' : '¡Hola de nuevo!');
            setTimeout(() => location.reload(), 650);
        } else {
            const msg = d.error || 'Credenciales inválidas';
            showAuthError(msg);
            toast(msg);
        }
    } catch (e) {
        showAuthError('Error de conexión con el servidor.');
        toast('Error de red');
    }
}

async function register() {
    const email = (document.getElementById('l_email')?.value || '').trim();
    const password = document.getElementById('l_pass')?.value || '';
    const isAdmin = Boolean(document.getElementById('is_admin_check')?.checked);
    const adminKey = document.getElementById('r_key')?.value || '';

    showAuthError('');
    if (!email || !password) {
        showAuthError('Completa correo y contraseña.');
        return toast('Completa los datos');
    }
    if (isAdmin && !adminKey) {
        showAuthError('Para crear un administrador debes ingresar la clave de administración.');
        return toast('Ingresa la clave de administración');
    }

    try {
        const res = await fetch(`${API_BASE_URL}/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password, isAdmin, adminKey })
        });
        const d = await res.json().catch(() => ({}));
        if (res.ok) {
            toast(d.role === 'admin' ? '✅ Administrador creado. ¡Ahora ingresa!' : '✅ Usuario creado. ¡Ahora ingresa!');
            setAuthMode('login');
        } else {
            const msg = d.error || 'Error al registrar usuario';
            showAuthError(msg);
            toast(msg);
        }
    } catch (e) {
        showAuthError('Error de conexión con el servidor.');
        toast('Error de red');
    }
}

function updateUI() {
    const token = localStorage.getItem('auth_token');
    if (localStorage.getItem('user_id') && !token) {
        // Limpiar sesiones antiguas anteriores al token HMAC
        localStorage.removeItem('user_id');
        localStorage.removeItem('email');
        localStorage.removeItem('role');
    }
    const user = localStorage.getItem('email');
    const role = localStorage.getItem('role');
    const isAdmin = Boolean(user && token && role === 'admin');

    const panel = document.getElementById('auth-panel');
    if (panel) {
        if (user) {
            panel.innerHTML = `
                <span>${escapeHtml(user)}</span>
                ${isAdmin ? '<button onclick="openFinanceModule()" class="btn-finance-header">💰 Finanzas</button><button onclick="loadAdminPanel()" class="primary">Admin</button>' : ''}
                <button onclick="logout()">Salir</button>`;
        } else {
            panel.innerHTML = `
                <button onclick="showView('auth-view')" class="primary">Ingresar</button>`;
        }
    }

    const navFinBtn = document.getElementById('nav-finanzas-btn');
    if (navFinBtn) navFinBtn.classList.toggle('hidden', !isAdmin);

    const mobFinBtn = document.getElementById('mob-finanzas');
    if (mobFinBtn) mobFinBtn.classList.toggle('hidden', !isAdmin);
}

function logout() {
    localStorage.clear();
    location.reload();
}

/**
 * --- MAPAS Y FAVORITOS ---
 */

function buildMapUrl(address) {
    if (!address) return null;
    // Si es un link acortado de Google Maps o un link completo, lo transformamos para embed
    if (address.includes('google.com/maps') || address.includes('goo.gl')) {
        // Enlazar coordenadas directamente suele ser más seguro, pero como tenemos un enlace dinámico,
        // forzaremos la búsqueda por nombre del recinto si el link acortado falla por políticas.
        // Dado que el usuario pidió este link específico: https://maps.app.goo.gl/YsFjhnZZEDHSkpLo8
        return `https://maps.google.com/maps?q=${encodeURIComponent('Centro Deportivo Austral Puerto Montt')}&output=embed&z=15`;
    }
    return `https://maps.google.com/maps?q=${encodeURIComponent(address)}&output=embed&z=15`;
}

async function toggleFav(tId) {
    const token = localStorage.getItem('auth_token');
    if (!token) return toast('Inicia sesión primero');
    try {
        const res = await authFetch('/toggle-favorite', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({training_id: tId})
        });
        if (!res.ok) return;
        const d = await res.json();
        toast(d.action === 'added' ? '⭐ Guardado en Favoritos' : '❌ Eliminado de Favoritos');
        // Si estamos en la vista de favoritos, refrescar para que desaparezca
        if (document.querySelector('.favs-wrapper')) {
            renderFavorites();
        }
    } catch (e) { toast('Error al actualizar'); }
}

function toggleGlobalMap() {
    const container = document.getElementById('global-map-container');
    const btn = document.getElementById('toggle-map-btn');
    if (container.classList.contains('hidden')) {
        if (!container.innerHTML.includes('iframe')) {
            container.innerHTML = `<iframe class="gym-map" src="${window.currentMapUrl}" allowfullscreen="" loading="lazy"></iframe>`;
        }
        container.classList.remove('hidden');
        btn.textContent = '🗺️ Ocultar Mapa';
        btn.style.borderColor = 'var(--text-muted)';
        btn.style.color = 'var(--text-muted)';
    } else {
        container.classList.add('hidden');
        btn.textContent = '🗺️ Ver Mapa del Complejo';
        btn.style.borderColor = 'var(--accent)';
        btn.style.color = 'var(--accent)';
    }
}

async function saveCategoryFavs(btn, categoryId) {
    const token = localStorage.getItem('auth_token');
    if (!token) return toast('Inicia sesión primero');

    const targetBtn = btn || document.activeElement;
    const originalText = targetBtn ? targetBtn.innerHTML : '⭐ Guardar Categoría';

    try {
        if (targetBtn) {
            targetBtn.textContent = '⏳ Guardando...';
            targetBtn.disabled = true;
        }

        const res = await authFetch('/favorites/category', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ category_id: categoryId })
        });
        if (!res.ok) throw new Error('Error guardando categoría');

        toast('✅ Categoría completa guardada');
        if (targetBtn) {
            targetBtn.innerHTML = '✔️ Guardado con éxito';
            targetBtn.style.color = 'var(--success)';
            targetBtn.style.borderColor = 'var(--success)';
            setTimeout(() => {
                targetBtn.innerHTML = originalText;
                targetBtn.style.color = '';
                targetBtn.style.borderColor = '';
                targetBtn.disabled = false;
            }, 2500);
        }
    } catch (e) {
        toast('❌ Error al guardar categoría');
        if (targetBtn) {
            targetBtn.innerHTML = originalText;
            targetBtn.disabled = false;
        }
    }
}

/**
 * Renderiza un bloque de evento en la grilla de horarios.
 * viewType: 'gym' | 'cat' | 'trainer' | 'fav'
 *   - 'gym'     → muestra categoría + profe
 *   - 'cat'     → muestra cancha + profe
 *   - 'trainer' → muestra categoría + cancha (elimina nombre redundante del profe)
 *   - 'fav'     → muestra categoría + cancha
 */
function renderEventCard(t, viewType = 'gym') {
    const isAdmin     = localStorage.getItem('role') === 'admin';
    const isFav       = viewType === 'fav';
    const gymShort    = simplifyGymName(t.gym_name);
    const genderClass = getEventGenderClass(t.category_name);
    const exactStart  = String(t.start_time || '').slice(0, 5);
    const customTime  = hasCustomTime(t);
    const exactChipText = customTime ? formatExactTimeRange(exactStart, t.end_time) : '';

    let titulo, subtitulo;
    switch (viewType) {
        case 'trainer':
            titulo    = t.category_name || 'Entrenamiento';
            subtitulo = gymShort ? `🏟 ${gymShort}` : '';
            break;
        case 'cat':
            titulo    = gymShort || 'Cancha';
            subtitulo = t.trainer_name || 'Por definir';
            break;
        case 'fav':
            titulo    = t.category_name || 'Entrenamiento';
            subtitulo = gymShort ? `🏟 ${gymShort}` : (t.trainer_name || '');
            break;
        default: // 'gym'
            titulo    = t.category_name || 'Entrenamiento';
            subtitulo = t.trainer_name || 'Por definir';
    }

    return `
        <div class="event-card ${genderClass}">
            ${exactChipText ? `<div class="ev-time-chip">🕒 ${exactChipText}</div>` : ''}
            <div class="ev-title">${escapeHtml(titulo)}</div>
            ${subtitulo ? `<div class="ev-trainer">${escapeHtml(subtitulo)}</div>` : ''}
            <div class="ev-actions">
                <button onclick="toggleFav(${t.id})" class="ev-btn${isFav ? ' ev-btn-danger' : ''}" title="${isFav ? 'Quitar de Favoritos' : 'Guardar en Favoritos'}">
                    ${isFav ? '🗑️' : '⭐'}
                </button>
                ${isAdmin ? `<button onclick="deleteTraining(${t.id})" class="ev-btn ev-btn-danger" title="Borrar clase">✕</button>` : ''}
            </div>
        </div>`;
}

function generateGridHTML(trs, viewType = 'gym') {
    // Estado vacío: sin horarios definidos aún
    if (!trs || trs.length === 0) {
        return `<div class="empty-schedule">
            <span class="empty-icon">🏐</span>
            <p class="empty-title">Libre esta temporada</p>
            <p class="empty-sub">No hay entrenamientos asignados en este espacio por el momento.</p>
        </div>`;
    }

    const scheduleRows = buildScheduleRows(trs);

    let html = `<div class="schedule-grid">`;
    html += `<div class="cell header">Hora</div>`;
    days.forEach(d => html += `<div class="cell header">${d.substring(0,3)}</div>`);

    scheduleRows.forEach(row => {
        if (row.type === 'break') {
            html += `<div class="grid-break-row">${getBreakLabel(row)}</div>`;
            return;
        }
        const slot = row.slot;
        html += `<div class="cell time-label">${getSlotLabel(slot)}</div>`;
        days.forEach(d => {
            const matches = trs.filter(t => t.day_of_week === d && mapStartTimeToGridSlot(t.start_time) === slot);
            html += `<div class="cell">${matches.map(t => renderEventCard(t, viewType)).join('')}</div>`;
        });
    });
    return html + `</div>`;
}

/**
 * ══════════════════════════════════════════════════════════════════
 * 🛡️ APARTADO DE PROTOCOLOS DEL CLUB
 * ══════════════════════════════════════════════════════════════════
 */
let activeProtocolId = (typeof CLUB_PROTOCOLS !== 'undefined' && CLUB_PROTOCOLS[0]) ? CLUB_PROTOCOLS[0].id : 'convivencia-conducta';
let activeProtocolSearch = '';

function renderProtocols(protocolId) {
    showView('main-view');
    document.getElementById('global-map-wrapper')?.classList.add('hidden');

    document.querySelectorAll('.nav-bar button').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.mob-nav-btn').forEach(b => b.classList.remove('active'));

    const protocols = typeof CLUB_PROTOCOLS !== 'undefined' ? CLUB_PROTOCOLS : [];
    if (protocolId) activeProtocolId = protocolId;
    const current = protocols.find(p => p.id === activeProtocolId) || protocols[0];

    const container = document.getElementById('list-container');
    if (!current) {
        container.innerHTML = `<p style="grid-column:1/-1; text-align:center; color:var(--text-dim); padding:40px;">No hay protocolos disponibles.</p>`;
        return;
    }

    const tabsHtml = protocols.map(p => `
        <button class="protocol-tab-btn ${p.id === current.id ? 'active' : ''}" onclick="renderProtocols('${p.id}')">
            📄 ${escapeHtml(p.shortTitle || p.title)}
        </button>
    `).join('');

    const q = activeProtocolSearch.trim().toLowerCase();
    const filteredSections = current.sections.filter(sec => {
        if (!q) return true;
        const haystack = [sec.title, ...(sec.paragraphs || []), ...(sec.bullets || [])].join(' ').toLowerCase();
        return haystack.includes(q);
    });

    const tocHtml = current.sections.map(sec => `
        <button class="protocol-toc-btn" onclick="scrollToProtocolSection('${sec.number}')">
            ${sec.number}. ${escapeHtml(sec.title)}
        </button>
    `).join('');

    const sectionsHtml = filteredSections.length === 0
        ? `<p style="color:var(--text-dim); text-align:center; padding:30px;">No se encontraron coincidencias para "${escapeHtml(activeProtocolSearch)}".</p>`
        : filteredSections.map(sec => `
            <section class="protocol-section-card" id="protocol-sec-${sec.number}">
                <h4 class="protocol-section-title">
                    <span class="protocol-sec-num">${sec.number}</span>
                    <span>${escapeHtml(sec.title)}</span>
                </h4>
                ${(sec.paragraphs || []).map(p => `<p>${escapeHtml(p)}</p>`).join('')}
                ${sec.bullets && sec.bullets.length ? `
                    <ul>
                        ${sec.bullets.map(b => `<li>${escapeHtml(b)}</li>`).join('')}
                    </ul>
                ` : ''}
            </section>
        `).join('');

    container.innerHTML = `
        <div class="protocols-wrap">
            <div class="protocols-hero">
                <div>
                    <h2>🛡️ Protocolos del Club</h2>
                    <p>Documentos oficiales de convivencia, seguridad y resguardo para deportistas, cuerpos técnicos, apoderados y familias de Murano Puerto Montt.</p>
                </div>
                <div style="display:flex; gap:10px; flex-wrap:wrap;">
                    <button onclick="renderList('gym')">← Volver a Horarios</button>
                    <button class="primary" onclick="window.print()">🖨️ Imprimir / PDF</button>
                </div>
            </div>

            <div class="protocol-tabs">
                ${tabsHtml}
                <span class="protocol-future-pill">+ Próximamente más protocolos</span>
            </div>

            <div class="protocol-doc">
                <div class="protocol-doc-header">
                    <div>
                        <span class="protocol-doc-badge">${escapeHtml(current.badge)}</span>
                        <h3>${escapeHtml(current.title)}</h3>
                        <p style="color:var(--text-muted); font-size:0.88rem; margin-top:6px;">${escapeHtml(current.summary)}</p>
                    </div>
                    <div class="protocol-tools">
                        <div class="list-search-box" style="min-width:240px;">
                            <input type="text" class="list-search-input" value="${escapeHtml(activeProtocolSearch)}"
                                placeholder="🔍 Buscar dentro del protocolo..."
                                oninput="filterProtocolSections(this.value)">
                        </div>
                    </div>
                </div>

                <div class="protocol-toc">${tocHtml}</div>

                <div class="protocol-sections-grid">
                    ${sectionsHtml}
                </div>
            </div>
        </div>
    `;
}

function filterProtocolSections(query) {
    activeProtocolSearch = query || '';
    const protocols = typeof CLUB_PROTOCOLS !== 'undefined' ? CLUB_PROTOCOLS : [];
    const current = protocols.find(p => p.id === activeProtocolId) || protocols[0];
    if (!current) return;
    const grid = document.querySelector('.protocol-sections-grid');
    if (!grid) return;

    const q = activeProtocolSearch.trim().toLowerCase();
    const filtered = current.sections.filter(sec => {
        if (!q) return true;
        const haystack = [sec.title, ...(sec.paragraphs || []), ...(sec.bullets || [])].join(' ').toLowerCase();
        return haystack.includes(q);
    });

    grid.innerHTML = filtered.length === 0
        ? `<p style="color:var(--text-dim); text-align:center; padding:30px;">No se encontraron coincidencias para "${escapeHtml(activeProtocolSearch)}".</p>`
        : filtered.map(sec => `
            <section class="protocol-section-card" id="protocol-sec-${sec.number}">
                <h4 class="protocol-section-title">
                    <span class="protocol-sec-num">${sec.number}</span>
                    <span>${escapeHtml(sec.title)}</span>
                </h4>
                ${(sec.paragraphs || []).map(p => `<p>${escapeHtml(p)}</p>`).join('')}
                ${sec.bullets && sec.bullets.length ? `
                    <ul>
                        ${sec.bullets.map(b => `<li>${escapeHtml(b)}</li>`).join('')}
                    </ul>
                ` : ''}
            </section>
        `).join('');
}

function scrollToProtocolSection(num) {
    const el = document.getElementById(`protocol-sec-${num}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function getDefaultScheduleDay() {
    const map = { 1: 'Lunes', 2: 'Martes', 3: 'Miércoles', 4: 'Jueves', 5: 'Viernes' };
    return map[new Date().getDay()] || 'Lunes';
}

async function renderTodaySchedule(selectedDay) {
    showView('main-view');
    document.getElementById('global-map-wrapper')?.classList.add('hidden');

    document.querySelectorAll('.nav-bar button').forEach(b => b.classList.remove('active'));
    document.querySelector(`.nav-bar button[onclick*="renderTodaySchedule"]`)?.classList.add('active');
    setMobileNav('mob-hoy');

    const dayName = selectedDay || getDefaultScheduleDay();
    const todayReal = getDefaultScheduleDay();
    const container = document.getElementById('list-container');

    if (!apiCache.has('/trainings/all')) {
        renderSkeletons(2);
    }

    try {
        const all = await cachedFetch('/trainings/all');
        const dayTrainings = all.filter(t => t.day_of_week === dayName);

        const scheduleRows = buildScheduleRows(dayTrainings);

        const dayButtonsHtml = days.map(d => {
            const isToday = d === todayReal && [1,2,3,4,5].includes(new Date().getDay());
            return `<button class="filter-btn ${d === dayName ? 'active' : ''}" onclick="renderTodaySchedule('${d}')">
                ${d}${isToday ? ' (Hoy)' : ''}
            </button>`;
        }).join('');

        const blocksHtml = dayTrainings.length === 0
            ? `<div class="empty-schedule"><span class="empty-icon">🏐</span><p class="empty-title">Sin entrenamientos</p><p class="empty-sub">No hay entrenamientos programados para ${dayName}.</p></div>`
            : scheduleRows.map(row => {
                if (row.type === 'break') {
                    return `<div class="today-break-banner">${getBreakLabel(row)}</div>`;
                }
                const slot = row.slot;
                const items = dayTrainings.filter(t => mapStartTimeToGridSlot(t.start_time) === slot);
                if (items.length === 0) return '';
                items.sort((a, b) => simplifyGymName(a.gym_name).localeCompare(simplifyGymName(b.gym_name)));

                return `
                <div class="today-slot-group">
                    <div class="today-slot-header">
                        <span>🕒 ${getSlotLabel(slot)}</span>
                        <small>${items.length} ${items.length === 1 ? 'entrenamiento' : 'entrenamientos'}</small>
                    </div>
                    <div class="today-cards-grid">
                        ${items.map(t => {
                            const genderClass = getEventGenderClass(t.category_name);
                            const exact = formatExactTimeRange(t.start_time, t.end_time);
                            const gymShort = simplifyGymName(t.gym_name);
                            return `
                            <div class="event-card today-item-card ${genderClass}" onclick="jumpToCategory('${t.category_id}')">
                                <div class="today-item-top">
                                    <span class="today-court-badge">🏟 ${escapeHtml(gymShort)}</span>
                                    <span class="ev-time-chip">${exact}</span>
                                </div>
                                <div class="ev-title">${escapeHtml(t.category_name)}</div>
                                <div class="ev-trainer">🏐 ${escapeHtml(t.trainer_name || 'Por definir')}</div>
                            </div>`;
                        }).join('')}
                    </div>
                </div>`;
            }).join('');

        container.innerHTML = `
            <div class="today-wrap">
                <div class="today-header-card">
                    <div>
                        <h2>📅 Entrenamientos del ${escapeHtml(dayName)}</h2>
                        <p>Toca cualquier bloque para ver la ficha completa y horarios de esa categoría.</p>
                    </div>
                    <div class="filter-bar" style="padding:0;">
                        ${dayButtonsHtml}
                    </div>
                </div>
                ${blocksHtml}
            </div>`;
    } catch (e) {
        container.innerHTML = `
            <div style="grid-column:1/-1; text-align:center; padding:40px;">
                <p style="color:var(--accent); font-weight:bold;">⚠️ Error cargando programación del día</p>
                <button onclick="renderTodaySchedule('${dayName}')" style="margin-top:16px;">Reintentar</button>
            </div>`;
    }
}

async function renderFavorites() {
    const userId = localStorage.getItem('user_id');
    const token = localStorage.getItem('auth_token');
    if (!userId || !token) return toast('Inicia sesión primero');
    showView('main-view');
    document.querySelectorAll('.nav-bar button').forEach(b => b.classList.remove('active'));
    document.querySelector(`.nav-bar button[onclick*="renderFavorites"]`)?.classList.add('active');
    setMobileNav('mob-favs');
    renderSkeletons(2);
    try {
        const res = await authFetch(`/favorites/${userId}`);
        if (!res.ok) {
            document.getElementById('list-container').innerHTML = `<p style="grid-column:1/-1; text-align:center; color:var(--text-dim); padding:40px;">Inicia sesión nuevamente para ver tus favoritos.</p>`;
            return;
        }
        const trs = await res.json();
        document.getElementById('list-container').innerHTML = `
            <div class="favs-wrapper" style="grid-column: 1 / -1;">
                <h2 style="font-family:'Barlow Condensed'; font-style:italic; font-size:2rem; margin-bottom:20px; color:var(--navy);">⭐ Mis Favoritos</h2>
                ${trs.length === 0 ? '<p style="color:var(--text-dim)">No tienes favoritos guardados aún.</p>' : generateGridHTML(trs, 'fav')}
            </div>`;
    } catch (e) { toast('Error al cargar favoritos'); }
}

function isSummerDirectRoute() {
    const path = (window.location.pathname || '').replace(/\/+$/, '').toLowerCase();
    const hash = (window.location.hash || '').toLowerCase();
    const vista = new URLSearchParams(window.location.search || '').get('vista');
    return path === '/verano'
        || path === '/escuela-de-verano'
        || hash === '#verano'
        || hash === '#escuela-de-verano'
        || vista === 'verano';
}

document.addEventListener('DOMContentLoaded', () => {
    updateUI();
    if (isSummerDirectRoute() && typeof openSummerSchoolView === 'function') {
        openSummerSchoolView();
    } else {
        renderList('gym');
    }
});

// ── ACCESIBILIDAD Y CIERRE DE MODALES (TECLA ESC Y CLICS EXTERNOS) ──



