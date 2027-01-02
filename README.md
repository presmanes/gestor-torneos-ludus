# Gestor de torneos LUDUS

Aplicación web para organizar torneos de **Bolt Action** del club LUDUS Foramontanos: jugadores, emparejamientos suizos, resultados, clasificación, premios, hoja final e histórico. Migra a una web escalable el prototipo de un solo fichero `gestor_torneos_prototipo_9.html`, que a su vez sustituía a un Excel.

- **Stack:** Angular 22 (front) · Node + Express 5 + TypeScript + Zod (API) · PostgreSQL 18 · motor de reglas en TypeScript puro.
- **Dos zonas:** una **vista pública** sin sesión (solo lectura del torneo activo) y una **zona de organizador** con sesión (gestión del torneo y del histórico).
- **Solo Bolt Action, solo español, máximo 16 jugadores por torneo.**

> La referencia de reglas es `docs/analisis-funcional.md`. Las decisiones de diseño, `docs/arquitectura.md`. Las instrucciones para trabajar con Claude Code están en `CLAUDE.md`.

## Contenido

1. [Estructura del repositorio](#estructura-del-repositorio)
2. [Requisitos](#requisitos)
3. [Arranque en desarrollo](#arranque-en-desarrollo)
4. [Las áreas del proyecto](#las-áreas-del-proyecto)
5. [Variables de entorno](#variables-de-entorno)
6. [Tests y comprobaciones](#tests-y-comprobaciones)
7. [Build de producción](#build-de-producción)
8. [Despliegue y copias de seguridad](#despliegue-y-copias-de-seguridad)
9. [Reglas del proyecto](#reglas-del-proyecto)
10. [Documentación](#documentación)

## Estructura del repositorio

| Carpeta o fichero | Qué contiene |
|---|---|
| `packages/engine/` | Motor de reglas (TypeScript puro, sin dependencias de ejecución) y sus tests de caracterización contra el prototipo. |
| `backend/` | API REST (Express 5 + TypeScript). Tests normales, de integración con PostgreSQL y scripts de build, copias y restauración. |
| `frontend/` | Aplicación Angular (zona pública y zona de organizador). |
| `db/migrations/` | Migraciones SQL numeradas (`001` a `007`). `db/init/` crea la base de datos de test en el contenedor. |
| `docs/` | Análisis funcional, arquitectura, despliegue, copias de seguridad e inventario de colores. |
| `docker-compose.yml` | Solo PostgreSQL para desarrollo. |
| `render.yaml` | Blueprint de despliegue en Render. |
| `gestor_torneos_prototipo_9.html` | Prototipo de referencia (~3 MB). No se lee entero: contiene bloques base64 enormes. |

## Requisitos

- **Node.js** `^22.22.3`, `^24.15.0` o `^26.0.0` (lo exigen los `package.json`). Render usa 24.16.0.
- **npm** (el front declara `npm@11.13.0`).
- **Docker** con Docker Compose, para PostgreSQL en desarrollo y para las copias de seguridad.
- **Git.**

En Windows con WSL, `node`, `npm` y Docker pueden estar en sitios distintos. Si algo no se encuentra, ejecuta los comandos desde la misma terminal en la que tengas instalado Node.

## Arranque en desarrollo

Todos los comandos parten de la raíz del repositorio. Las versiones de las dependencias están fijadas de forma exacta (`.npmrc` con `save-exact=true`).

1. **Variables de entorno.** Copia `.env.example` a `.env` (no se versiona), cambia la contraseña de PostgreSQL y comprueba que están definidas `DATABASE_URL`, `SESSION_SECRET` (al menos 32 caracteres) y, para los tests de integración, `DATABASE_URL_TEST`. Las variables están descritas [más abajo](#variables-de-entorno).
2. **PostgreSQL.**
   ```
   docker compose up -d
   ```
   Levanta `postgres:18.7` en `127.0.0.1:5432` (o el `POSTGRES_PORT` que hayas puesto) y crea la base de datos de desarrollo y la de test.
3. **Dependencias.** Una vez por paquete:
   ```
   cd backend && npm install && cd ..
   cd frontend && npm install && cd ..
   cd packages/engine && npm install && cd ../..
   ```
4. **Esquema de la base de datos.**
   ```
   cd backend
   npm run migrar
   ```
   El esquema no se crea solo. Si arrancas el servidor sin migrar, o sin base de datos, **sale con código 1** y un mensaje claro.
5. **Cuenta del organizador.** Hay un único organizador. Este comando pide usuario y contraseña (mínimo 8 caracteres) sin eco y necesita una terminal interactiva:
   ```
   npm run crear-organizador
   ```
   Volver a ejecutarlo para el mismo usuario cambia la contraseña.
6. **API.** En `backend/`:
   ```
   npm run dev
   ```
   Escucha en el puerto 3000 (`PORT`). Comprueba `http://localhost:3000/api/v1/salud`: debe responder `{"estado":"ok"}`.
7. **Front.** En otra terminal, en `frontend/`:
   ```
   npm start
   ```
   Abre `http://localhost:4200/`. `proxy.conf.json` reenvía `/api` a `localhost:3000`, así que no hay CORS.
8. **Entrar.** La zona de organizador está en `http://localhost:4200/login` (después, `/org`). La vista pública es `http://localhost:4200/`.

Sin `DATABASE_URL` el backend arranca con un repositorio **en memoria** y lo avisa, pero entonces no hay cuentas y la zona de organizador responde 401. Sirve para probar la API, no para usar la aplicación.

## Las áreas del proyecto

### Motor de reglas (`packages/engine`)

TypeScript puro, sin acceso a DOM ni a red, con `rng` inyectable para que los tests sean deterministas. Es el único sitio donde viven las reglas de negocio: el backend no las reimplementa.

| Módulo | Responsabilidad |
|---|---|
| `nations.ts` | Ejércitos y bandos (Aliados y Eje). |
| `lists.ts` | Alta, importación y edición de jugadores; tope de 16. |
| `matching.ts` | Emparejamiento suizo con ramificación y poda. |
| `standings.ts` | Clasificación y desempates. |
| `awards.ts` | Premios, votaciones y duelo de bandos. |
| `history.ts` | Registros del histórico, estadísticas y fusión. |
| `missions.ts` | Sorteo de misiones y escenarios (aún no expuesto en la aplicación). |
| `random.ts` | Barajado y sorteo del orden de elección de premios. |

Valores del prototipo que se conservan: victoria/empate/derrota 3/1/0, secundario +1, BYE 3, coste de repetir rival `1e6`, mismo club `5000`, tope de `400000` nodos.

### API (`backend/`)

Capas `rutas → servicio → repositorio`. El repositorio es PostgreSQL si hay `DATABASE_URL` y memoria si no; ambos pasan los mismos tests de contrato. Entrada validada con Zod. Los errores tienen la forma `{ error: { codigo, mensaje, detalles? } }`.

| Grupo | Rutas (prefijo `/api/v1`) | Acceso |
|---|---|---|
| Salud | `GET /salud` | Público |
| Autenticación | `/auth/*` (login, sesión, logout) | Público |
| Vista pública | `GET /publico/torneo` | Público, solo lectura, 120 peticiones por minuto y por IP |
| Jugadores | `/jugadores/**` (alta, CSV, edición, baja, borrado) | Sesión |
| Preferencias | `/torneo/preferencias` | Sesión |
| Rondas y resultados | `/torneo/rondas`, `/torneo/rondas/:n/mesas/:mesa` | Sesión |
| Clasificación | `GET /torneo/clasificacion` | Sesión |
| Premios y final | `/torneo/premios`, `/torneo/premios/votos/:tipo/:votante`, `/torneo/premios/sorteo`, `GET /torneo/final`, `GET /torneo/diplomas` | Sesión |
| Estadísticas de inicio | `GET /torneo/estadisticas` | Sesión |
| Torneo activo | `POST /torneo/archivar`, `POST /torneo/nuevo` | Sesión |
| Histórico | `/historico`, `/historico/estadisticas`, `/historico/exportar`, `/historico/importar` | Sesión |

Autenticación: cuenta propia (usuario y contraseña con bcrypt), un organizador, cookie de sesión `sid` (HttpOnly, SameSite=Lax, 8 h; `Secure` solo con `NODE_ENV=production`) guardada en la tabla `sesion`. El login se limita a 10 fallos por IP cada 15 minutos.

La vista pública publica una selección **explícita** de campos (`backend/src/publico/publico.service.ts`). Añadir un dato nuevo ahí requiere confirmar antes que puede ser público.

### Base de datos (`db/`)

PostgreSQL 18 con migraciones SQL numeradas que aplica un ejecutor propio mínimo (`npm run migrar`). Acceso con `pg` y SQL plano, sin ORM.

| Migración | Contenido |
|---|---|
| `001` | Esquema inicial (torneo, participantes, rondas). |
| `002` | Autenticación (organizadores y sesiones). |
| `003` | Preferencias del torneo. |
| `004` | Histórico. |
| `005` | Número de rondas previstas. |
| `006` | Premios y votaciones. |
| `007` | Sorteo del orden de elección de premios. |

### Front (`frontend/`)

Angular 22 con componentes independientes, señales y Angular Material. Solo tema claro (paleta «Oliva sobrio», tipografía Barlow). El acceso a datos pasa por clases abstractas `*Api` con una implementación HTTP y otra en memoria, que se usa solo en los tests.

**Vista pública (sin sesión)**

| Ruta | Contenido |
|---|---|
| `/` | Card del torneo (nombre, fecha, «Ronda N de M», jugadores, mesas), clasificación y enlaces a las rondas. |
| `/rondas/:n` | Mesas de una ronda. |
| `/ayuda` | Guía del organizador y preguntas frecuentes (contenido estático). |
| `/cartel`, `/escenarios` | Aún «Próximamente». |

**Zona de organizador (con sesión, prefijo `/org`)**

| Ruta | Contenido |
|---|---|
| `/org` | Panel y «Nuevo torneo». |
| `/org/jugadores` | Altas a mano o por CSV, edición, baja y borrado. |
| `/org/preferencias` | Nombre, fecha, organizador, puntos, clubes exentos, condiciones, número de rondas. |
| `/org/hoja-inicio` | Hoja A4 de inicio, imprimible. |
| `/org/rondas` | Sorteo de rondas, emparejamientos fijados, resultados, dados, secundario y estadísticas opcionales por mesa. |
| `/org/clasificacion` | Clasificación completa. |
| `/org/final` | Hoja A4 de resultados finales, configuración de premios, votaciones y sorteo del orden de elección de premios. |
| `/org/historico` | Listado, estadísticas por año, edición, borrado, exportar e importar. |
| `/org/diplomas` | Un diploma por ganador en A4 horizontal, imprimible. |
| `/org/estadisticas` | Informe de las listas de ejército en A4 horizontal (con los datos importados por CSV). |

Las pantallas sin contenido usan una página genérica «Próximamente». Una sección nueva se añade en dos sitios: `core/navegacion/secciones.ts` y el menú lateral (`layout/menu-lateral/menu-lateral.ts`).

### Documentación y análisis (`docs/`)

Ver [Documentación](#documentación).

## Variables de entorno

Los valores reales van en `.env` (no versionado, ignorado por git). `.env.example` es el modelo. Nunca pongas credenciales en el repositorio.

| Variable | Dónde se usa | Para qué |
|---|---|---|
| `DATABASE_URL` | backend | Conexión a PostgreSQL. Sin ella, repositorio en memoria (sin cuentas). |
| `DATABASE_URL_TEST` | tests de integración | Servidor donde se crean bases de datos temporales. Los tests de integración fallan si falta. |
| `SESSION_SECRET` | backend | Secreto de sesión, de al menos 32 caracteres. Obligatorio con `DATABASE_URL`. |
| `PORT` | backend | Puerto de la API (3000 por defecto). |
| `NODE_ENV` | backend | `production` activa la cookie `Secure` y sirve también la aplicación Angular. |
| `TRUST_PROXY` | backend | Número de proxies de confianza (0 por defecto; `1` detrás de uno que termine HTTPS). |
| `FRONTEND_DIR` | backend | Carpeta del build de Angular (por defecto `../frontend/dist/frontend/browser`). |
| `MIGRACIONES_DIR` | backend | Carpeta de migraciones (por defecto `../db/migrations`). |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_PORT` | `docker-compose.yml` | Credenciales y puerto del contenedor de desarrollo. |

## Tests y comprobaciones

| Área | Comando | Notas |
|---|---|---|
| Motor, prototipo | `cd packages/engine && npm test` | Usa `node --test` y ejecuta el **prototipo** como referencia. |
| Motor, TypeScript | `cd packages/engine && npm run test:ts` | Vitest. |
| Motor, golden | `cd packages/engine && npm run golden:update` | Regenera `test/golden/*.json` ejecutando el prototipo. Revisa el diff: un cambio ahí es un cambio de comportamiento. |
| Backend | `cd backend && npm test` | Vitest, con repositorio en memoria. |
| Backend, integración | `cd backend && npm run test:integracion` | Necesita PostgreSQL en marcha y `DATABASE_URL_TEST`. |
| Backend, tipos | `cd backend && npm run typecheck` | `tsc --noEmit`. |
| Front | `cd frontend && npm test -- --no-watch` | Vitest con jsdom. |

Los tests usan **datos sintéticos**. Los tests de caracterización describen el comportamiento actual del prototipo: no se editan para que pasen, y si discrepan se reporta.

## Build de producción

```
cd frontend && npm run build          # frontend/dist/frontend/browser
cd ../backend && npm run build        # tsc --noEmit + esbuild a backend/dist
NODE_ENV=production npm start         # sirve la API y la aplicación Angular desde el mismo origen
```

`npm run build` deja también `dist/migrar-cli.js` y `dist/crear-organizador-cli.js`. Con `NODE_ENV=production` hacen falta `DATABASE_URL` y `SESSION_SECRET`. Las migraciones de producción se aplican con `npm run migrar:produccion`.

## Despliegue y copias de seguridad

- **Render (Node nativo, sin Docker):** una sola pieza sirve la API y el front, más una base de datos PostgreSQL. Lo define `render.yaml`; los pasos, las variables y los límites del plan gratuito están en `docs/despliegue-render.md`. Las migraciones se aplican al arrancar. El despliegue es manual.
- **Copias de seguridad:** `npm run copia` y `npm run restaurar -- <fichero>` en `backend/` usan `pg_dump` y `pg_restore` dentro del contenedor de PostgreSQL. Restauran solo sobre una base de datos vacía y no borran copias anteriores. Detalle en `docs/copias-de-seguridad.md`. La carpeta `copias/` no se versiona porque contiene datos de jugadores.

## Reglas del proyecto

- **Datos sintéticos.** Ejemplos, fixtures y tests usan nombres, clubes y ejércitos inventados. Los datos reales del Excel original no se copian al repositorio.
- **Vista pública.** Todo lo que se muestre ahí lo ve cualquiera con la URL. Un dato nuevo requiere confirmación.
- **Sin `innerHTML` con datos de usuario** sin escapar. Las importaciones (CSV y JSON) se validan con esquema.
- **Reglas de negocio.** No se cambian sin confirmación. Decisiones tomadas respecto al prototipo: desempate del Excel (aún sin portar: la clasificación usa el orden provisional del prototipo), rechazo de jugadores ya existentes en las altas, máximo de 16 jugadores y «abandono» como derrota (aún sin implementar).
- **Licencias.** Las misiones SPAIN y HISPANIA, las imágenes de diplomas, las fuentes y las banderas concretas están pendientes de aclarar y no se copian a la web hasta entonces. El logo del club sí se usa: el club confirmó el 31/12/2026 que tiene los derechos (`docs/analisis-funcional.md` §9).

## Documentación

| Fichero | Contenido |
|---|---|
| `docs/analisis-funcional.md` | Análisis funcional del prototipo y del Excel: reglas, datos y decisiones. Fuente de verdad. |
| `docs/arquitectura.md` | Arquitectura, ADR, versiones y tabla de pendientes. |
| `docs/despliegue-render.md` | Guía de despliegue en Render. |
| `docs/copias-de-seguridad.md` | Copias y restauración de la base de datos. |
| `docs/paleta-inventario.md` | Inventario de colores por pantalla. |
| `CLAUDE.md` | Guía detallada de cada área para trabajar con Claude Code. |
