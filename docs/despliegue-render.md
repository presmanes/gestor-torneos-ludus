# Despliegue en Render (Node nativo, sin Docker)

Un único servicio web Node sirve la API y la aplicación Angular desde el mismo origen, más una base de datos PostgreSQL. Lo define `render.yaml` (Blueprint). **No se ha probado todavía en Render**: lo que sigue es lo previsto y lo marcado **[S]** hay que comprobarlo en el primer despliegue.

## Requisitos
- El repositorio en GitHub, GitLab o Bitbucket (el `git push` lo haces tú) y una cuenta de Render.
- Node 24.16.0 (`NODE_VERSION`, que Render prioriza sobre `.node-version`, `.nvmrc` y `engines`).

## Primer despliegue
1. En Render: **New → Blueprint**, elige el repositorio y aplica `render.yaml`. Crea `gestor-torneos` (servicio web) y `gestor-torneos-db` (PostgreSQL 18), los dos en `frankfurt` (no se puede cambiar después).
2. Despliegue manual (`autoDeployTrigger: 'off'`): pulsa **Deploy** cuando quieras publicar.
3. Construcción: instala con `--include=dev` (con `NODE_ENV=production` `npm ci` omitiría `tsc`, `esbuild` y Angular CLI), compila el front y el backend. Arranque: `npm run migrar:produccion` (aplica `db/migrations/*.sql`, idempotente) y `npm start`.
4. Comprueba `https://<tu-servicio>.onrender.com/api/v1/salud` → `{"estado":"ok"}` y que `/` carga la aplicación.

## Cuenta del organizador
`crear-organizador` pide la contraseña por terminal, así que se ejecuta **desde tu máquina** contra la base de datos de Render:
1. En el panel de la base de datos copia la URL de conexión **externa** (no la pegues en chats ni en ficheros del repositorio).
2. En `backend/`: `DATABASE_URL='<url externa>' npm run crear-organizador`. La variable del terminal prevalece sobre la de `../.env` **[S]**; puede hacer falta añadir `?sslmode=require` a la URL **[S]**.
3. La base de datos acepta conexiones externas desde cualquier IP (no se fijó `ipAllowList`): restríngelo en el panel si no lo necesitas.

## Comprobar `TRUST_PROXY=1` **[S]**
Inicia sesión en `/login` y navega por `/org`. Si tras el login te devuelve a `/login`, la cookie `Secure` no llega: ajusta `TRUST_PROXY` al número real de proxies delante del servicio.

## Variables de entorno
| Variable | Valor | Para qué |
|---|---|---|
| `NODE_VERSION` | `24.16.0` | Versión de Node de Render |
| `NODE_ENV` | `production` | Cookie `Secure`; sirve el front de `../frontend/dist/frontend/browser` |
| `TRUST_PROXY` | `1` | Un proxy de confianza delante (IP real y HTTPS) |
| `SESSION_SECRET` | generado por Render | Firma de la cookie de sesión (≥ 32 caracteres) |
| `DATABASE_URL` | enlazada a la base de datos | Conexión interna, sin SSL |

Opcionales: `FRONTEND_DIR` (otra carpeta del front) y `MIGRACIONES_DIR`.

## Límites del plan gratuito (verificados en la documentación de Render)
- El servicio se duerme tras 15 minutos sin tráfico y tarda cerca de un minuto en despertar.
- La base de datos gratuita **caduca a los 30 días** y, tras 14 días de gracia, **se borra con sus datos**; tope de 1 GB. Antes de guardar torneos reales, pasa la base de datos a un plan de pago y define las copias de seguridad (pendiente, U16e).
- `preDeployCommand` solo existe en planes de pago: por eso las migraciones van al arrancar.

Fuentes: [Blueprint YAML Reference](https://render.com/docs/blueprint-spec), [Deploy for Free](https://render.com/docs/free), [Setting Your Node.js Version](https://render.com/docs/node-version).
