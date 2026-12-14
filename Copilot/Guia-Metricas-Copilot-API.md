# Guía paso a paso: descargar el histórico de métricas de GitHub Copilot (último año)

> API: **Copilot usage metrics** · Versión: `X-GitHub-Api-Version: 2026-03-10`
> La API legacy `/copilot/metrics` se dio de baja el 2 de abril de 2026; no usarla.
> Datos disponibles desde el **10 de octubre de 2025**, con un máximo de **1 año hacia atrás** (ventana móvil: cada día se pierde el día más antiguo).

---

## Índice

0. [Identificar si es Organización o Enterprise](#paso-0--identificar-si-es-organización-o-enterprise)
1. [Activar la policy "Copilot usage metrics"](#paso-1--activar-la-policy-copilot-usage-metrics)
2. [Crear el Personal Access Token (PAT)](#paso-2--crear-el-personal-access-token-pat)
3. [Probar con un solo día](#paso-3--probar-con-un-solo-día)
4. [Endpoints a usar y qué trae cada reporte](#paso-4--endpoints-a-usar)
5. [Descargar el año completo con el script](#paso-5--descargar-el-año-completo-con-el-script)
6. [Validar y consolidar los datos](#paso-6--validar-y-consolidar-los-datos)
7. [Automatizar para no perder historia](#paso-7--automatizar-para-no-perder-historia)
8. [Solución de problemas](#solución-de-problemas)

---

## Analogía rápida

Es como pedir estados de cuenta al banco:

| Concepto bancario | Equivalente en GitHub |
|---|---|
| El banco habilita el servicio de estados de cuenta | **Policy** "Copilot usage metrics" activada |
| Tu credencial para pedirlos | **PAT** (Personal Access Token) |
| Pedir el estado de cuenta de un día | Llamar al **endpoint** `*-1-day?day=AAAA-MM-DD` |
| Te dan un link al PDF, no los datos en pantalla | La API devuelve `download_links` a archivos `.ndjson` |

---

## Paso 0 — Identificar si es Organización o Enterprise

1. En GitHub, clic en tu **foto de perfil** (arriba a la derecha).
2. Si aparece **Enterprise** o **Enterprises** → la empresa tiene cuenta **Enterprise**.
3. Anota:
   - **Nombre de la org**: el que aparece en `https://github.com/NOMBRE-ORG`.
   - **Slug del enterprise** (si aplica): el que aparece en `https://github.com/enterprises/SLUG`.

### ¿Quién puede consultar las métricas?

| Nivel | Roles permitidos |
|---|---|
| Enterprise | Enterprise owners, billing managers, o usuarios con el permiso fino **"View Enterprise Copilot Metrics"** |
| Organización | Organization owners, o usuarios con el permiso fino **"View Organization Copilot Metrics"** |

> Si no tienes esos roles, pide a un admin un **custom role** con solo **"View Organization Copilot Metrics"**. Es el mínimo privilegio necesario (solo lectura, no administra nada).

---

## Paso 1 — Activar la policy "Copilot usage metrics"

> Viene **desactivada por defecto**. La activa un enterprise owner (o un org owner si la org no pertenece a un enterprise).

### Opción A: Enterprise

1. Foto de perfil → **Enterprises** → selecciona tu enterprise.
2. Pestaña superior **AI controls**.
3. Barra lateral → **Copilot**.
4. Bajar hasta la sección **Metrics** → **Copilot usage metrics**.
5. Seleccionar **Enabled everywhere**.

### Opción B: Organización independiente (sin enterprise)

1. Ir a la organización → pestaña **Settings**.
2. Barra lateral → **Copilot** → **Policies**.
3. Bajar a **Features** → **Copilot usage metrics** → **Enabled**.

### Verificación

1. Enterprise → pestaña **Insights**.
2. Barra lateral → **Copilot usage**.
3. Si ves gráficos con datos, la policy está activa.

---

## Paso 2 — Crear el Personal Access Token (PAT)

### Opción A (recomendada): Fine-grained PAT para **Organización**

1. Foto de perfil → **Settings**.
2. Barra lateral (al final) → **Developer settings**.
3. **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.
4. Completar:
   - **Token name**: `copilot-metrics-readonly`
   - **Expiration**: 30 días
   - **Resource owner**: **la organización** (no tu usuario)
   - **Repository access**: *Public repositories* (no necesitas repos)
5. **Permissions → Organization permissions** → buscar **"Copilot metrics"** → **Read-only**.
6. **Generate token** → **copiarlo inmediatamente** (no se vuelve a mostrar).
7. Si la org exige aprobación de tokens, quedará **pending** hasta que un owner lo apruebe.

> ⚠️ Un fine-grained PAT funciona solo para **una** organización.

### Opción B: Classic PAT (necesario para **Enterprise**)

1. **Developer settings** → **Personal access tokens** → **Tokens (classic)** → **Generate new token (classic)**.
2. **Note**: `copilot-metrics-readonly` · **Expiration**: 30 días.
3. Marcar **un solo** scope:

   | Nivel | Scope |
   |---|---|
   | Enterprise | `read:enterprise` (o `manage_billing:copilot`) |
   | Organización | `read:org` |

4. **Generate token** → copiarlo.

### ⚠️ Importante en entornos corporativos con SSO (SAML)

Si la org usa SSO, en la lista de tokens: **Configure SSO** → **Authorize** junto a la organización.
Sin esto la API devuelve **403** aunque los permisos estén correctos.

### Buenas prácticas

- Nunca guardes el token en código ni en repos.
- Expiración corta; bórralo al terminar si no lo vas a automatizar.
- Trátalo como una contraseña.

---

## Paso 3 — Probar con un solo día

Reemplaza `MI-ORG` y la fecha.

### PowerShell (Windows)

```powershell
$env:GH_TOKEN = "pega_tu_token"
curl.exe -s `
  -H "Authorization: Bearer $env:GH_TOKEN" `
  -H "Accept: application/vnd.github+json" `
  -H "X-GitHub-Api-Version: 2026-03-10" `
  "https://api.github.com/orgs/MI-ORG/copilot/metrics/reports/organization-1-day?day=2026-12-10"
```

### Bash (Linux / macOS)

```bash
export GH_TOKEN="pega_tu_token"
curl -sL \
  -H "Authorization: Bearer $GH_TOKEN" \
  -H "Accept: application/vnd.github+json" \
  -H "X-GitHub-Api-Version: 2026-03-10" \
  "https://api.github.com/orgs/MI-ORG/copilot/metrics/reports/organization-1-day?day=2026-12-10"
```

### Para Enterprise

Cambiar la URL a:

```
https://api.github.com/enterprises/MI-ENTERPRISE/copilot/metrics/reports/enterprise-1-day?day=2026-12-10
```

### Cómo interpretar la respuesta

| Código | Significado | Acción |
|---|---|---|
| **200** | OK: JSON con `download_links` y `report_day` | Descargar los links (expiran pronto) |
| **204** | Ese día no tiene datos | Normal; continuar |
| **403** | Sin permisos, SSO no autorizado o rol insuficiente | Revisar Paso 0 y Paso 2 |
| **404** | Nombre de org/enterprise incorrecto o policy apagada | Revisar nombre y Paso 1 |
| **500** | Error de GitHub | Reintentar más tarde |

Ejemplo de respuesta 200:

```json
{
  "download_links": [
    "https://...firmado.../report.ndjson"
  ],
  "report_day": "2026-12-10"
}
```

Para bajar el archivo: `curl -sL "URL_DEL_LINK" -o 2026-12-10.ndjson` (los links firmados **no** llevan header `Authorization`).

---

## Paso 4 — Endpoints a usar

Solo se usan **dos** reportes. Ambos son `GET`, reciben `?day=AAAA-MM-DD` y requieren el header `X-GitHub-Api-Version: 2026-03-10`.

| Reporte | Organización | Enterprise |
|---|---|---|
| Totales del día | `/orgs/{org}/copilot/metrics/reports/organization-1-day?day=AAAA-MM-DD` | `/enterprises/{ent}/copilot/metrics/reports/enterprise-1-day?day=AAAA-MM-DD` |
| Detalle por desarrollador | `/orgs/{org}/copilot/metrics/reports/users-1-day?day=AAAA-MM-DD` | `/enterprises/{ent}/copilot/metrics/reports/users-1-day?day=AAAA-MM-DD` |

> Si la empresa usa GHE.com, reemplazar `api.github.com` por `api.SUBDOMINIO.ghe.com`.

### `users-1-day` — detalle por desarrollador (imprescindible)

**Una fila por desarrollador activo por día.** Contiene:

- **Identidad:** `user_login`, `user_id`, `day`.
- **Superficies usadas (flags):** `used_chat`, `used_agent`, `used_vscode_agent`, `used_cli`, `used_copilot_coding_agent`, code review, etc.
- **Actividad:** interacciones iniciadas por el usuario, generaciones y aceptaciones de código.
- **Líneas de código:** sugeridas, agregadas y eliminadas.
- **Desgloses:** por IDE (con versión del IDE y de la extensión), feature, lenguaje y modelo.
- **Personalización:** uso de skills, custom agents, MCP, slash commands y plugins.
- **Madurez:** `ai_adoption_phase` (fase de adopción en ventana móvil de 28 días).
- **Salud de datos:** `client_telemetry_present`, `usage_metrics_requirements`.
- **Consumo:** `ai_credits_used` (para análisis, no para facturación).

**Responde:** ¿quién usa Copilot, cuánto, cómo y con qué nivel de madurez?

### `organization-1-day` / `enterprise-1-day` — totales del día (resumen ejecutivo)

**Una fila por día con el agregado de toda la org/enterprise.** Contiene:

- **Usuarios activos:** diarios, semanales y mensuales, más conteos por feature (chat, agente, CLI, code review…).
- **Actividad y líneas de código** sumadas del día.
- **Mismos desgloses** que el reporte por usuario (IDE, feature, lenguaje, modelo).
- **`totals_by_ai_adoption_phase`:** métricas agrupadas por fase de adopción, incluyendo merges y tiempos de revisión por fase.
- **Brechas de telemetría:** `missing_client_telemetry_user_count`, `below_usage_metrics_minimum_user_count`.
- **Pull requests del día:** creados, revisados, mergeados y mediana de minutos a merge.

**Responde:** ¿cómo evoluciona la adopción en el tiempo? (KPIs para jefatura y dashboard).
**No incluye** datos por persona: para eso se usa `users-1-day`.

### Fases de adopción (`ai_adoption_phase`)

| Fase | Perfil | Analogía |
|---|---|---|
| Chat-first | Solo usa el chat | Pide direcciones |
| Fase 1 — Code-first | Completions y edición de código | Maneja con asistencia |
| Fase 2 — Agent-first | Usa modo agente | Activa el piloto automático |
| Fase 3 — Multi-agent | Dos o más superficies de agente, o Copilot app | Coordina una flotilla |

### Lo que estos reportes NO traen

- **Costo / premium requests:** está en la Billing API (`/organizations/{org}/settings/billing/premium_request/usage`).
- **Licencias y seats:** Copilot user management API.
- **Actividad fuera del IDE:** Copilot Chat en GitHub.com y GitHub Mobile.
- **Devs sin telemetría activa** en el IDE no aparecen completos.

---

## Paso 5 — Descargar el año completo con el script

Archivo: **`descargar-metricas-copilot.mjs`** (Node.js, sin dependencias).

### Requisitos

- Node.js **18 o superior** → verificar con `node -v`.

### Ejecución

**PowerShell (Organización):**

```powershell
$env:GH_TOKEN = "tu_token"
$env:SCOPE    = "org"
$env:NAME     = "MI-ORG"
node descargar-metricas-copilot.mjs
```

**PowerShell (Enterprise):**

```powershell
$env:GH_TOKEN = "tu_token"
$env:SCOPE    = "enterprise"
$env:NAME     = "MI-ENTERPRISE"
node descargar-metricas-copilot.mjs
```

**Bash:**

```bash
GH_TOKEN=tu_token SCOPE=org NAME=MI-ORG node descargar-metricas-copilot.mjs
```

### Variables opcionales

| Variable | Default | Uso |
|---|---|---|
| `REPORTS` | `organization-1-day,users-1-day` (o `enterprise-1-day,users-1-day`) | Bajar solo uno, ej. `users-1-day` |
| `FROM` | Hoy − 365 días | Fecha inicial `AAAA-MM-DD` |
| `TO` | Ayer | Fecha final `AAAA-MM-DD` |
| `OUT` | `./copilot-metrics` | Carpeta de salida |
| `API_URL` | `https://api.github.com` | Cambiar si se usa GHE.com |

### Qué hace

1. Recorre los **2 reportes**, día por día (~365 llamadas por reporte, ~730 en total).
2. Por cada día: pide el reporte → descarga los `download_links` → guarda en `copilot-metrics/<reporte>/AAAA-MM-DD.ndjson`.
3. **Reanudable**: si se corta, al volver a correrlo salta los días ya descargados.
4. Reintenta ante límites de tasa (403/429) y errores 5xx.
5. Registra errores en `copilot-metrics/fallos.txt`.
6. Se detiene con un mensaje claro si el token no tiene permisos.

### Estructura resultante

```
copilot-metrics/
├── organization-1-day/
│   ├── 2025-12-14.ndjson
│   └── ...
├── users-1-day/
│   ├── 2025-12-14.ndjson
│   └── ...
└── fallos.txt
```

Resultado esperado: ~365 archivos por reporte (uno por día, ~730 en total). Cada archivo de `users-1-day` tiene una línea por desarrollador activo ese día; cada archivo de `organization-1-day` tiene una sola línea con los totales.

> ⏰ Ejecutarlo **cuanto antes**: la ventana es móvil y cada día se pierde el día más antiguo.

---

## Paso 6 — Validar y consolidar los datos

### Consolidar con DuckDB (opción rápida)

```sql
-- Usuarios por día
CREATE TABLE users AS
SELECT * FROM read_json_auto('copilot-metrics/users-1-day/*.ndjson', filename = true);

-- Explorar columnas disponibles
DESCRIBE users;

-- Totales diarios de la org
CREATE TABLE org AS
SELECT * FROM read_json_auto('copilot-metrics/organization-1-day/*.ndjson');
```

Análisis sugeridos:

- **Adopción por mes:** devs distintos con actividad por mes (`users`).
- **Madurez:** distribución de `ai_adoption_phase` por mes, antes y después de cada taller.
- **Uso de personalización:** quién usa custom agents, skills y MCP.
- **Tendencia ejecutiva:** usuarios activos diarios/mensuales y totales por fase (`org`).

Los nombres exactos de columnas se confirman con `DESCRIBE`.
Referencia de campos: *"Copilot usage metrics API and export fields"* en docs.github.com.

### Validar contra el dashboard

1. Enterprise → **Insights** → **Copilot usage**.
2. Comparar totales de los últimos 28 días con tus agregados.
3. Guía oficial para diferencias: *"Reconciling Copilot usage metrics across dashboards, APIs, and reports"*.

### Diferencias esperables

- Los días están en **UTC**, no en hora local.
- Los datos pueden ir hasta **3 días UTC** atrasados.
- Solo incluye actividad en **IDEs soportados**; no incluye Copilot Chat en GitHub.com, GitHub Mobile, code review ni Copilot CLI en el dashboard.
- Devs **sin telemetría** o con versiones viejas de IDE/extensión no aparecen completos (la API los marca desde noviembre 2026).
- Información de **licencias/seats** no viene aquí: usar la *Copilot user management API*.

---

## Paso 7 — Automatizar para no perder historia

Programar el script una vez al día solo para **ayer**:

**Linux (cron, 6:00 a.m.):**

```bash
0 6 * * * cd /ruta/script && GH_TOKEN=... SCOPE=org NAME=MI-ORG node descargar-metricas-copilot.mjs >> run.log 2>&1
```

> Como el script es reanudable, puede correr con el rango por defecto: solo bajará los días que falten.

**Windows:** Programador de tareas → nueva tarea diaria → acción `node.exe` con argumento `descargar-metricas-copilot.mjs` y las variables de entorno configuradas.

> Para automatizar, preferir un **GitHub App** o un token de servicio en lugar del PAT personal, guardado en un gestor de secretos.

---

## Solución de problemas

| Síntoma | Causa probable | Solución |
|---|---|---|
| 403 en todas las llamadas | SSO no autorizado | Tokens → **Configure SSO** → **Authorize** |
| 403 con SSO autorizado | Falta rol o permiso | Pedir "View Organization Copilot Metrics" |
| 404 en todas las llamadas | Nombre incorrecto o policy apagada | Revisar nombre en la URL y Paso 1 |
| Fine-grained token "pending" | La org requiere aprobación | Pedir aprobación a un org owner |
| Muchos 204 al inicio del rango | No hay datos antes de esa fecha | Normal |
| Links de descarga fallan | Expiraron | Volver a pedir el reporte del día |
| `fetch is not defined` | Node < 18 | Actualizar Node.js |

---

## Checklist final

- [ ] Identificado si es org o enterprise (Paso 0)
- [ ] Policy **Copilot usage metrics** = Enabled everywhere (Paso 1)
- [ ] Dashboard en Insights → Copilot usage muestra datos
- [ ] PAT creado con permiso mínimo y SSO autorizado (Paso 2)
- [ ] Prueba de un día devuelve 200 (Paso 3)
- [ ] Script ejecutado para `organization-1-day` y `users-1-day` (Paso 5)
- [ ] `fallos.txt` revisado
- [ ] Datos consolidados y validados contra el dashboard (Paso 6)
- [ ] Job diario programado (Paso 7)
- [ ] Token revocado o con expiración corta

---

## Referencias

- REST API endpoints for Copilot usage metrics — https://docs.github.com/en/rest/copilot/copilot-usage-metrics
- About Copilot usage metrics — https://docs.github.com/en/copilot/concepts/copilot-usage-metrics/copilot-metrics
- Managing Copilot policies in your enterprise — https://docs.github.com/en/copilot/how-tos/administer-copilot/manage-for-enterprise/manage-enterprise-policies
- Managing your personal access tokens — https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens
- Closing down notice of legacy Copilot metrics APIs — https://github.blog/changelog/2026-01-29-closing-down-notice-of-legacy-copilot-metrics-apis/
