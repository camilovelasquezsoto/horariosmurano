# 🚀 Guía de Despliegue Unificado en Oracle Cloud Always Free

Esta guía deja corriendo **Horarios Murano + Finanzas + PostgreSQL** en un único servidor propio **100% gratis para siempre**, sin pausas cada 7 días, sin timeouts de 10s en cartolas y con **modificaciones ilimitadas** (auto-deploy con `git push`).

---

## Paso 1: Exportar los datos actuales de Supabase (antes de migrar)
El repositorio incluye un respaldo en `supabase_schema_and_data.sql`, pero es de septiembre. Para no perder movimientos o alumnos recientes, ejecuta esto en tu Mac antes de apagar Supabase:

```bash
cd ~/Desktop/Murano_Voley/murano-voley
node scripts/export_supabase_dump.js
```
*(Si Supabase estaba pausado, entra al panel de Supabase primero y presiona **Restore / Resume project**, espera 1-2 minutos y vuelve a correr el comando. Luego haz `git add supabase_schema_and_data.sql` solo si quieres incluirlo, o mejor súbelo por `scp` directo al servidor para no subir datos sensibles de alumnos/pagos a GitHub público).*

> ⚠️ **Privacidad:** Si tu repositorio de GitHub es público, **no subas** el dump con RUTs/pagos a GitHub; cópialo directo por `scp` al servidor en el Paso 3.

---

## Paso 2: Crear la cuenta y VM gratuita en Oracle Cloud
1. Crea tu cuenta en **Oracle Cloud Free Tier** (pide tarjeta para verificar identidad, hace una retención temporal mínima que se devuelve y **no cobra $0** mientras uses recursos marcados como **Always Free**).
2. Ve a **Compute → Instances → Create Instance**:
   - **Image:** Ubuntu 24.04 (o 22.04).
   - **Shape:** `VM.Standard.A1.Flex` (Ampere ARM, **Always Free**: hasta 4 OCPUs / 24 GB RAM; con **2 OCPUs y 6–12 GB RAM** sobra).
     *(Si aparece "Out of host capacity", cambia el Availability Domain o usa la shape `VM.Standard.E2.1.Micro` Always Free de 1 GB RAM, que igual corre perfectamente esta app).*
   - **SSH Keys:** descarga la llave privada (`.key`) y guárdala en tu Mac (ej: `~/.ssh/oracle-murano.key` con `chmod 600 ~/.ssh/oracle-murano.key`).
3. **Abrir puertos web en Oracle (VCN):**
   - Entra a la instancia → haz clic en su **Subnet** → **Default Security List** → **Add Ingress Rules**:
     - Regla 1: Source CIDR `0.0.0.0/0`, IP Protocol `TCP`, Destination Port Range `80`
     - Regla 2: Source CIDR `0.0.0.0/0`, IP Protocol `TCP`, Destination Port Range `443`
   *(El puerto `5432` de PostgreSQL déjalo cerrado hacia internet por seguridad).*

---

## Paso 3: Instalar todo en el servidor con 1 comando
Conéctate por SSH a la IP pública de tu VM Oracle:

```bash
ssh -i ~/.ssh/oracle-murano.key ubuntu@TU_IP_PUBLICA
```

Ya dentro del servidor, clona el repo y ejecuta el instalador automático:

```bash
git clone https://github.com/camilovelasquezsoto/horariosmurano.git murano-voley
cd murano-voley
bash deploy/oracle_setup.sh
```

Si copiaste tu dump actualizado por `scp` desde tu Mac (sin pasar por GitHub):
```bash
# En tu Mac:
scp -i ~/.ssh/oracle-murano.key ~/Desktop/Murano_Voley/murano-voley/supabase_schema_and_data.sql ubuntu@TU_IP_PUBLICA:~/murano-voley/

# Y en el servidor Oracle:
cd ~/murano-voley && bash deploy/oracle_setup.sh
```

Al terminar, la app quedará funcionando 24/7 en `http://TU_IP_PUBLICA`.

---

## Paso 4: Modificaciones ilimitadas con `git push` (Auto-Deploy)
El archivo `.github/workflows/deploy-oracle.yml` ya está listo. Para que cada `git push` actualice tu servidor automáticamente sin límites:

1. En tu repositorio de GitHub ve a **Settings → Secrets and variables → Actions → New repository secret**.
2. Crea estos 3 secrets:
   - `ORACLE_HOST`: la IP pública de tu VM Oracle.
   - `ORACLE_USER`: `ubuntu`
   - `ORACLE_SSH_KEY`: el contenido completo de tu archivo `.key`.

¡Listo! Cada vez que hagas cambios y `git push origin main`, el servidor se actualizará solo en segundos.

---

## (Opcional) Poner tu propio dominio con HTTPS gratis
Si apuntas un subdominio (por ejemplo `horarios.muranopm.cl`) mediante un registro DNS **Tipo A** hacia `TU_IP_PUBLICA`, ejecuta en el servidor:

```bash
DOMAIN=horarios.muranopm.cl bash ~/murano-voley/deploy/oracle_setup.sh
```
Caddy generará y renovará el certificado SSL (HTTPS) automáticamente sin costo.
