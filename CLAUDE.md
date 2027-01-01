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
- PostgreSQL (dev): copia `.env.example` a `.env` (no versionado) y `docker compose up -d` en la raíz. `cd backend`: `npm run migrar` aplica `db/migrations/*.sql`; `npm run test:integracion` (necesita `DATABASE_URL_TEST`, falla si falta) prueba runner, esquema, repositorio PostgreSQL y la API sobre él; `npm run dev` arranca el servidor leyendo `../.env` (el esquema no se crea solo: `npm run migrar` antes; si faltan migraciones o no hay base de datos, el servidor **sale con código 1** al arrancar con un mensaje claro). Con `node.exe`: `node.exe --env-file=../.env node_modules/vitest/vitest.mjs run --config vitest.integracion.config.ts`.

## Frontend ↔ backend

- La zona de organizador usa `JugadoresApiHttp` (`frontend/src/app/core/api/`, `HttpClient`, base `/api/v1`); la vista pública sigue con `TorneoApiMemoria` y datos de ejemplo hasta que exista su endpoint (requiere confirmar qué datos se publican). `JugadoresApiMemoria` se conserva porque los specs de componentes la usan.
- Desarrollo: arrancar PostgreSQL, backend (`npm run dev` en `backend/`) y `ng serve` en `frontend/`; `proxy.conf.json` reenvía `/api` a `localhost:3000` (sin CORS). En producción se asume mismo origen (despliegue sin decidir).
- Carencia conocida: `listar`, `marcarBaja` y `hayRondas` propagan los errores de red/5xx sin avisar al usuario (no hay interceptor global todavía).

## Cómo trabajar con el HTML del prototipo

- **No lo leas entero**: las líneas 121–124, 2877, 2881, 2882 y 3243 son base64/JSON de cientos de KB. Usa `Read` con `offset`/`limit` o `grep -n` con `cut -c1-200`.
- Referencias del análisis tipo `L2459` son números de línea de ese fichero.

## Reglas del proyecto

- Tests y ejemplos con **datos sintéticos**; el `.ods` contiene nombres reales de jugadores: no se copian al repo.
- Cambios de reglas de negocio: primero caso de prueba numérico con el Excel/análisis, después código.
- Licencias sin verificar (misiones SPAIN/HISPANIA, imágenes de diplomas, logo, fuentes, banderas `es/esr/par/su`): no copiarlas a la web hasta aclararlas (`docs/analisis-funcional.md` §9).
