# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Estado del proyecto

Fase de **análisis y caracterización**: todavía no hay código de la versión web, ni build ni linter. Sí hay tests del motor del prototipo en `packages/engine` (ver «Tests del motor»). El repo contiene:

- `packages/engine/` — tests de caracterización del motor del prototipo (JS, sin dependencias, Node ≥ 18). El motor se carga del HTML sin copiarlo (`tools/load-motor.mjs`, L2437–L2867).
- `docs/arquitectura.md` — diseño propuesto (stack Angular 22 + Express + PostgreSQL; versiones aún sin confirmar).
- `gestor_torneos_prototipo_9.html` — prototipo de referencia (SPA de un solo fichero, ~3,2 MB) que migra a HTML un Excel antiguo de gestión de torneos de **Bolt Action** del club LUDUS Foramontanos.
- `docs/analisis-funcional.md` — análisis funcional completo del prototipo y del Excel (`GESTOR_DE_LIGAS_V3_2.ods`, que **no** está en el repo). Es la fuente de verdad: léelo antes de proponer diseño o tocar reglas.

Objetivo: documentar y construir una **web escalable** a partir del prototipo. Plan por pasos (cada uno se revisa antes del siguiente): 1) análisis (hecho), 2) cerrar reglas pendientes, 3) diseño de arquitectura, 4) extraer el motor con tests de caracterización escritos *antes* de portarlo y luego rehacer la UI. Stack decidido: **Angular 22 + Node/Express (TypeScript) + PostgreSQL**. Despliegue, autenticación y migración del histórico **siguen sin decidir**: no asumas ninguno.

## Decisiones ya tomadas (detalle en `docs/analisis-funcional.md` §10)

- Solo Bolt Action, solo español, siempre hay red (sin offline), rediseño de UX libre (el prototipo es referencia de *reglas*, no de interfaz).
- Máximo **16 jugadores** por torneo. Altas por el organizador (a mano o CSV en lote, formato de cabeceras del formulario actual); si el jugador ya existe, **se rechaza**.
- Desempate: **lógica del Excel** (`COEF = 1 + pts + difDados/100 + T/1000`), no el orden lexicográfico del prototipo. Falta cerrar la posición usada para T (abierta a propósito; requiere el `.ods`).
- «Abandono» es resultado válido y cuenta como derrota (0 pts). «Ya existe» = mismo nombre normalizado. Máximo **15 rondas**.
- Dos zonas: **vista pública sin login** del torneo activo (solo lectura, todos los datos de emparejamientos) y zona de **organizador** con sesión (incluye el histórico). Votaciones las teclea el organizador.
- Fuera de alcance por ahora: ligas multi-torneo, liga todos contra todos y tier-list del Excel.

## Arquitectura del prototipo (lo que exige leer varios sitios)

Un único HTML con tres bloques `<script>`: librería QR (MIT), **motor puro** (naciones, clasificación, emparejamiento suizo con ramificación y poda, misiones, premios, histórico, diplomas) y **UI + estado** global con `render()` que reconstruye el DOM por plantillas. El motor no toca el DOM y acepta `rng` inyectable: es lo que se porta casi tal cual. Persistencia solo en `localStorage`. Mapa de líneas en el análisis §2 y §4.

## Tests del motor

- `cd packages/engine && npm test` (usa `node --test`; sin `npm install`).
- `npm run golden:update` regenera `test/golden/*.json` ejecutando el **prototipo**. Revisa el diff antes de aceptarlo: un cambio ahí es un cambio de comportamiento.
- Los tests describen el comportamiento **actual** del prototipo; las reglas decididas que difieren (desempate del Excel, abandono, rechazo de duplicados) van en casos aparte marcados. No edites un test para que pase: si discrepa, para y repórtalo.

## Backend (`backend/`)

- Express 5 + TypeScript + Zod; capas `routes → controller → service → repositorio`. Importa el motor por el alias `@gestor-torneos/engine` (`packages/engine/src`, sin tocarlo). El repositorio (`RepositorioTorneo`, asíncrono) es PostgreSQL si hay `DATABASE_URL` y en memoria si no (con aviso); ambos pasan los mismos tests de contrato (`backend/test/contrato/`).
- Tests: `cd backend && node.exe node_modules/vitest/vitest.mjs run`; tipos: `node.exe node_modules/typescript/bin/tsc --noEmit`; arranque: `node.exe node_modules/tsx/dist/cli.mjs src/server.ts` (puerto 3000; desde WSL se prueba con `curl.exe`).
- Las reglas de negocio viven en el motor: el backend no las reimplementa.
- Preferencias del torneo (`backend/src/preferencias/`, `GET/PUT /api/v1/torneo/preferencias`, migración 003): repositorio aparte que comparte la fila del torneo activo con `RepositorioTorneo`. Validación con Zod en `preferencias.esquemas.ts`; el ayudante `validar` está en `src/validacion.ts`. `crearApp` exige ahora `preferencias` además de `repositorio` y `autenticacion`.
- Rondas (`backend/src/rondas/`, `/api/v1/torneo/rondas`): el servicio monta el `TorneoMotor` con las preferencias y llama a `generateRound`; `crearApp` acepta `rng` (determinista en tests). Solo se sortea de nuevo o se borra la última ronda y solo sin resultados; sortear con la ronda anterior sin resultados exige `confirmarSinResultados`. Resultados por mesa: `PUT /torneo/rondas/:n/mesas/:mesa` (dados `null` ↔ `''` del motor; sin abandono todavía).
- Clasificación (`backend/src/clasificacion/`, `GET /api/v1/torneo/clasificacion`, solo lectura): `computeStandings` del motor con los puntos de Preferencias; `src/torneo/motor.ts` (`motorDe`) lo comparte con rondas. Orden **provisional** del prototipo (puntos, dif. de dados, coef, nombre); el desempate del Excel sigue sin portar (posición de T abierta).
- Histórico (`backend/src/historico/`, migración 004, todo con sesión): `POST /torneo/archivar` (crea o actualiza el registro del torneo activo; exige ≥1 ronda), `POST /torneo/nuevo` (vacía el torneo conservando puntos, clubes exentos, organizador, lema y condiciones; sin archivar y con datos exige `confirmarDescarte`), `GET/PUT/DELETE /historico`, `GET /historico/estadisticas?anio=`. Las reglas están en el motor (`history.ts`); `cerrarTorneo` del repositorio guarda y reinicia en una sola transacción. `crearApp` exige `historico` y acepta `ahora` (reloj inyectable en tests).
- Vista pública (`backend/src/publico/`, `GET /api/v1/publico/torneo`, **sin sesión**, solo lectura): `publico.service.ts` fija una selección explícita de campos; añadir uno requiere confirmar que es público. Sin organizador, lema, condiciones, puntos, secundario ni `baja`. Límite de 120 peticiones por minuto y por IP y `Cache-Control: no-store`. La clasificación reutiliza la del organizador.
- Autenticación (zona de organizador): cuenta propia (usuario + contraseña bcrypt coste 12, mínimo 8 caracteres), un organizador, cookie de sesión `sid` (HttpOnly, SameSite=Lax, 8 h; `Secure` solo con `NODE_ENV=production`) guardada en la tabla `sesion`. `/jugadores/**` y `/torneo/**` exigen sesión (401 `NO_AUTENTICADO`); `/salud` y `/auth/*` son públicos; login limitado a 10 fallos por IP cada 15 min (429). Con `DATABASE_URL` hace falta `SESSION_SECRET` (≥32 caracteres) o el servidor no arranca. Alta o cambio de contraseña: `npm run crear-organizador` (pide la contraseña sin eco; necesita terminal interactiva, ejecútalo en tu terminal). Sin `DATABASE_URL` no hay cuentas y la zona responde 401. En los tests, `test/ayuda-auth.ts` da `agenteAutenticado()` y `crearAppDePrueba()` (credenciales sintéticas, coste 4).
- PostgreSQL (dev): copia `.env.example` a `.env` (no versionado) y `docker compose up -d` en la raíz. `cd backend`: `npm run migrar` aplica `db/migrations/*.sql`; `npm run test:integracion` (necesita `DATABASE_URL_TEST`, falla si falta) prueba runner, esquema, repositorio PostgreSQL y la API sobre él; `npm run dev` arranca el servidor leyendo `../.env` (el esquema no se crea solo: `npm run migrar` antes; si faltan migraciones o no hay base de datos, el servidor **sale con código 1** al arrancar con un mensaje claro). Con `node.exe`: `node.exe --env-file=../.env node_modules/vitest/vitest.mjs run --config vitest.integracion.config.ts`.

## Frontend ↔ backend

- La zona de organizador usa `JugadoresApiHttp`, `PreferenciasApiHttp` y `RondasApiHttp` (`frontend/src/app/core/api/`, `HttpClient`, base `/api/v1`; `PreferenciasApiMemoria` y `RondasApiMemoria` solo para tests); la vista pública usa `TorneoApiHttp` (`GET /api/v1/publico/torneo`, sin sesión); `TorneoApiMemoria` y los datos de ejemplo (9 jugadores sintéticos) quedan solo para tests. `JugadoresApiMemoria` se conserva porque los specs de componentes la usan.
- Desarrollo: arrancar PostgreSQL, backend (`npm run dev` en `backend/`) y `ng serve` en `frontend/`; `proxy.conf.json` reenvía `/api` a `localhost:3000` (sin CORS). En producción se asume mismo origen (despliegue sin decidir).
- Sesión del organizador en el front: `AuthApi` (`AuthApiHttp`; `AuthApiMemoria` solo para tests, cuenta sintética `organizador` / `clave-de-prueba`), servicio `Sesion` (`core/auth/`, cachea el estado), `guardOrganizador` (ruta padre sin segmento con `canActivateChild`; sin sesión o sin poder comprobarla → `/login?volver=<url>`), `interceptorSesion` (un 401 de la API, salvo `/auth/login` y `/auth/sesion`, limpia la sesión y lleva a `/login`) y la pantalla `/login`. `destinoSeguro` solo admite rutas internas en `volver` (evita redirecciones abiertas). Los specs que cargan las rutas reales proveen `AuthApiMemoria` con la sesión iniciada.
- Pantalla `/org/preferencias` (`features/org/preferencias/`, formulario reactivo): repite en el cliente los límites que valida el servidor (`LIMITES_PREFERENCIAS`), no deja guardar si no se han podido cargar (evita pisar lo guardado con valores vacíos) y avisa de que cambiar los puntos con rondas generadas recalcula la clasificación. Clubes exentos separados por comas y condiciones una por línea.
- Pantalla `/org/rondas` (`features/org/rondas/`): tabla por ronda, fijados con selectores nativos, confirmaciones con `ConfirmarDialogo` (actúa en `beforeClosed`, no espera a la animación de cierre). Cada mesa con rival es una fila editable (`MesaFila`, `tr[app-mesa-fila]`: resultado, dados 0–99 y secundario, con «Guardar» por fila y reemplazo completo); cualquier ronda es editable. «Volver a sortear» y «Borrar ronda» se desactivan si la última ronda tiene algún resultado (dados o secundario sin resultado no cuentan). Sin abandono ni estadísticas opcionales todavía. El menú lateral (`layout/menu-lateral/menu-lateral.ts`) tiene su propia lista de opciones, aparte de `core/navegacion/secciones.ts`: una sección nueva hay que añadirla en ambas.
- Pantalla `/org/hoja-inicio` (`features/org/hoja-inicio/`): hoja A4 vertical que compone `PreferenciasApi`, `JugadoresApi` y `RondasApi` (sin API propia). Lo que no se imprime lleva la clase `noprint`; las reglas `@media print` y `@page` globales están en `styles.scss` (ocultan cabecera, menú, migas y `footer.app-pie`). Sin misiones ni texto de desempate a propósito (§9 #14). Participantes: los que aparecen en la ronda 1 si existe; si no, los activos. Sin banderas (licencias) y con el bando también en texto. El resultado impreso solo se comprueba a mano (vista previa de impresión).
- Pantalla `/org/clasificacion` («Clasificación completa», `features/org/clasificacion/`): solo lectura, `ClasificacionApi` (`ClasificacionApiHttp`; `ClasificacionApiMemoria` solo para tests) con las filas ya ordenadas por el servidor; sin bandera ni estadísticas opcionales; la nota bajo la tabla describe el orden **provisional** del prototipo (el desempate del Excel sigue sin portar). Carga una vez al entrar, sin botón de actualizar.
- El build avisa de que el bundle inicial supera el presupuesto de 600 kB (602,32 kB tras cablear la vista pública, que saca los datos de ejemplo del bundle; 605,62 kB tras la clasificación; 605,08 kB tras los resultados; 604,93 kB tras la hoja de inicio, por las reglas de impresión globales; 604,23 kB tras Rondas; 601,11 kB tras Preferencias; 597,67 kB antes). Se deja como aviso a propósito; revisar el presupuesto de `angular.json` al añadir la siguiente pantalla grande.
- Aviso global de errores (`core/avisos/`): `interceptorErrores` avisa (servicio `Avisos`, componente `app-avisos` en `app.html`, `role="alert"`, 8 s con pausa al enfocar o pasar el ratón, antirrebote de 3 s) solo de **fallos de red (0) y 5xx**; el 400/404/409/429 son rechazos de negocio y el 401 lo trata `interceptorSesion`. Las llamadas que ya muestran su propio mensaje (rechazo como valor o `errorCarga` de la pantalla) pasan `OPCIONES_SIN_AVISO` para no duplicarlo; una llamada nueva que no lo tenga avisa sola. Sin marca: `listar`, `marcarBaja` y `hayRondas` de jugadores y `logout` (`listar` también lo usan Rondas y Hoja de inicio: si falla, saldrán su mensaje y el aviso). `tests: core/avisos/marcas-aviso.spec.ts` fija qué llamada avisa y cuál no.
- Carencia conocida: «Salir (usuario)» en la cabecera aparece cuando la sesión ya se ha comprobado (tras iniciar sesión o al entrar en `/org`); en una recarga sobre una página pública no aparece hasta entonces (no se consulta la sesión en las páginas públicas).

## Cómo trabajar con el HTML del prototipo

- **No lo leas entero**: las líneas 121–124, 2877, 2881, 2882 y 3243 son base64/JSON de cientos de KB. Usa `Read` con `offset`/`limit` o `grep -n` con `cut -c1-200`.
- Referencias del análisis tipo `L2459` son números de línea de ese fichero.

## Reglas del proyecto

- Tests y ejemplos con **datos sintéticos**; el `.ods` contiene nombres reales de jugadores: no se copian al repo.
- Cambios de reglas de negocio: primero caso de prueba numérico con el Excel/análisis, después código.
- Licencias sin verificar (misiones SPAIN/HISPANIA, imágenes de diplomas, logo, fuentes, banderas `es/esr/par/su`): no copiarlas a la web hasta aclararlas (`docs/analisis-funcional.md` §9).
