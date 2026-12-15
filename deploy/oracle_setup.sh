#!/usr/bin/env bash
set -euo pipefail

# ==========================================================
# INSTALADOR AUTOMÁTICO PARA ORACLE CLOUD (UBUNTU ARM/AMD)
# Club Deportivo Murano Voley Puerto Montt
# ==========================================================

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DB_NAME="${DB_NAME:-murano_voley}"
DB_USER="${DB_USER:-murano_user}"
DB_PASS="${DB_PASS:-$(openssl rand -hex 16)}"
ADMIN_KEY="${ADMIN_KEY:-Murano2025}"
DOMAIN="${DOMAIN:-}"

echo "🏐 Iniciando configuración de Murano Voley en Oracle Cloud..."
echo "📁 Directorio del proyecto: $APP_DIR"

# 1. Actualizar sistema y dependencias base
sudo apt-get update -y
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y \
  curl git ca-certificates gnupg openssl lsb-release \
  postgresql postgresql-contrib iptables-persistent

# 2. Abrir puertos HTTP (80) y HTTPS (443) en iptables de Oracle Ubuntu
echo "🔓 Configurando firewall del sistema (puertos 80 y 443)..."
for PORT in 80 443; do
  if ! sudo iptables -C INPUT -p tcp --dport "$PORT" -j ACCEPT 2>/dev/null; then
    sudo iptables -I INPUT 1 -m state --state NEW -p tcp --dport "$PORT" -j ACCEPT
  fi
done
sudo netfilter-persistent save || true

# 3. Instalar Node.js 20 LTS si no está instalado (o es menor a v18)
NODE_MAJOR=$(node -v 2>/dev/null | sed -E 's/v([0-9]+).*/\1/' || echo "0")
if [ "$NODE_MAJOR" -lt 18 ]; then
  echo "📦 Instalando Node.js 20 LTS..."
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi

# 4. Instalar PM2 globalmente
if ! command -v pm2 >/dev/null 2>&1; then
  echo "⚙️ Instalando PM2..."
  sudo npm install -g pm2
fi

# 5. Configurar PostgreSQL local (sin límites ni pausas)
echo "🐘 Configurando PostgreSQL local..."
sudo systemctl enable postgresql
sudo systemctl start postgresql

USER_EXISTS=$(sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname='${DB_USER}'")
if [ "$USER_EXISTS" != "1" ]; then
  sudo -u postgres psql -c "CREATE USER ${DB_USER} WITH PASSWORD '${DB_PASS}';"
else
  echo "ℹ️ Usuario PostgreSQL '${DB_USER}' ya existe; conservando credenciales si .env existe."
fi

DB_EXISTS=$(sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='${DB_NAME}'")
if [ "$DB_EXISTS" != "1" ]; then
  sudo -u postgres psql -c "CREATE DATABASE ${DB_NAME} OWNER ${DB_USER};"
fi

# 6. Crear .env si no existe
cd "$APP_DIR"
if [ ! -f ".env" ]; then
  echo "📝 Creando archivo .env..."
  cat > .env <<EOF
DATABASE_URL=postgresql://${DB_USER}:${DB_PASS}@localhost:5432/${DB_NAME}
DB_SSL=false
ADMIN_KEY=${ADMIN_KEY}
PORT=3000
NODE_ENV=production
EOF
  chmod 600 .env
else
  echo "ℹ️ .env ya existe; no se sobrescribe."
fi

# Cargar DATABASE_URL actual
set -a
# shellcheck disable=SC1091
source .env
set +a

# 7. Aplicar esquema y migrar respaldo SQL si existe
echo "🗄️ Aplicando esquema de base de datos..."
sudo -u postgres psql -d "$DB_NAME" -v ON_ERROR_STOP=1 -f "$APP_DIR/scripts/schema.sql"

DUMP_PATH="${DUMP_FILE:-$APP_DIR/supabase_schema_and_data.sql}"
if [ -f "$DUMP_PATH" ]; then
  echo "📥 Importando datos desde $(basename "$DUMP_PATH")..."
  sudo -u postgres psql -d "$DB_NAME" -f "$DUMP_PATH"
fi

# Asegurar que DB_USER sea dueño de todas las tablas y secuencias
sudo -u postgres psql -d "$DB_NAME" -c "
  GRANT ALL PRIVILEGES ON DATABASE ${DB_NAME} TO ${DB_USER};
  GRANT ALL PRIVILEGES ON SCHEMA public TO ${DB_USER};
  ALTER SCHEMA public OWNER TO ${DB_USER};
  DO \$\$
  DECLARE r RECORD;
  BEGIN
    FOR r IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
      EXECUTE 'ALTER TABLE public.' || quote_ident(r.tablename) || ' OWNER TO ${DB_USER}';
    END LOOP;
    FOR r IN SELECT sequence_name FROM information_schema.sequences WHERE sequence_schema = 'public' LOOP
      EXECUTE 'ALTER SEQUENCE public.' || quote_ident(r.sequence_name) || ' OWNER TO ${DB_USER}';
    END LOOP;
  END \$\$;
"

# 8. Instalar dependencias Node.js
echo "📦 Instalando dependencias npm..."
npm install --omit=dev

# 9. Iniciar aplicación con PM2 y habilitar arranque automático
echo "🚀 Levantando aplicación con PM2..."
pm2 delete murano-voley 2>/dev/null || true
pm2 start app.js --name murano-voley
pm2 save

# Configurar systemd startup para PM2 si aún no existe
STARTUP_CMD=$(pm2 startup systemd -u "$USER" --hp "$HOME" | grep -E "sudo .*pm2" || true)
if [ -n "$STARTUP_CMD" ]; then
  eval "$STARTUP_CMD" || true
fi

# 10. Instalar y configurar Caddy como proxy inverso (HTTP o HTTPS automático con dominio)
if ! command -v caddy >/dev/null 2>&1; then
  echo "🌐 Instalando Caddy..."
  sudo apt-get install -y debian-keyring debian-archive-keyring apt-transport-https
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list >/dev/null
  sudo apt-get update -y
  sudo apt-get install -y caddy
fi

if [ -n "$DOMAIN" ]; then
  echo "🔒 Configurando HTTPS automático para dominio: $DOMAIN"
  sudo tee /etc/caddy/Caddyfile >/dev/null <<EOF
${DOMAIN} {
    reverse_proxy localhost:3000
}
EOF
else
  echo "🌐 Configurando proxy HTTP en puerto 80..."
  sudo tee /etc/caddy/Caddyfile >/dev/null <<EOF
:80 {
    reverse_proxy localhost:3000
}
EOF
fi

sudo systemctl enable caddy
sudo systemctl restart caddy

PUBLIC_IP=$(curl -s --max-time 3 https://api.ipify.org || echo "<TU_IP_PUBLICA>")
echo ""
echo "✅ ¡LISTO! Murano Voley está corriendo 24/7 en Oracle Cloud."
if [ -n "$DOMAIN" ]; then
  echo "🔗 URL: https://${DOMAIN}"
else
  echo "🔗 URL: http://${PUBLIC_IP}"
fi
echo "🩺 Healthcheck: http://localhost:3000/api/health"
echo "📊 Ver logs: pm2 logs murano-voley"
