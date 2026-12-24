const crypto = require('crypto');

const TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 días

function getSigningSecret() {
    if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
    const adminMaterial = (process.env.ADMIN_KEY && process.env.ADMIN_KEY !== 'Murano2025')
        ? process.env.ADMIN_KEY
        : 'Vimaca1970';
    const material = `${adminMaterial}|${process.env.DATABASE_URL || 'murano-local-fallback'}`;
    return crypto.createHash('sha256').update(material).digest('hex');
}

function base64UrlEncode(input) {
    return Buffer.from(input).toString('base64url');
}

function base64UrlDecode(input) {
    return Buffer.from(input, 'base64url').toString('utf8');
}

function signToken(payload) {
    const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const body = base64UrlEncode(JSON.stringify({
        ...payload,
        exp: Date.now() + TOKEN_TTL_MS
    }));
    const signature = crypto
        .createHmac('sha256', getSigningSecret())
        .update(`${header}.${body}`)
        .digest('base64url');
    return `${header}.${body}.${signature}`;
}

function verifyToken(token) {
    if (!token || typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, body, signature] = parts;
    const expected = crypto
        .createHmac('sha256', getSigningSecret())
        .update(`${header}.${body}`)
        .digest('base64url');

    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        return null;
    }

    try {
        const parsed = JSON.parse(base64UrlDecode(body));
        if (!parsed || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
            return null;
        }
        return parsed;
    } catch {
        return null;
    }
}

function extractBearerToken(req) {
    const auth = req.headers.authorization || '';
    if (!auth.startsWith('Bearer ')) return null;
    return auth.slice(7).trim();
}

function requireAuth(req, res, next) {
    const payload = verifyToken(extractBearerToken(req));
    if (!payload) {
        return res.status(401).json({ error: 'Sesión inválida o expirada. Inicia sesión nuevamente.' });
    }
    req.user = payload;
    next();
}

function requireAdmin(req, res, next) {
    const payload = verifyToken(extractBearerToken(req));
    if (!payload) {
        return res.status(401).json({ error: 'Sesión inválida o expirada. Inicia sesión nuevamente.' });
    }
    if (payload.role !== 'admin') {
        return res.status(403).json({ error: 'Acceso denegado: se requieren permisos de administrador.' });
    }
    req.user = payload;
    next();
}

module.exports = {
    getSigningSecret,
    signToken,
    verifyToken,
    requireAuth,
    requireAdmin
};
