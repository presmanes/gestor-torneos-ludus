# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Estado del proyecto

Fase de **análisis**: todavía no hay código de la versión web, ni build, ni tests, ni linter. El repo contiene solo:

- `gestor_torneos_prototipo_9.html` — prototipo de referencia (SPA de un solo fichero, ~3,2 MB) que migra a HTML un Excel antiguo de gestión de torneos de **Bolt Action** del club LUDUS Foramontanos.
- `docs/analisis-funcional.md` — análisis funcional completo del prototipo y del Excel (`GESTOR_DE_LIGAS_V3_2.ods`, que **no** está en el repo). Es la fuente de verdad: léelo antes de proponer diseño o tocar reglas.

Objetivo: documentar y construir una **web escalable** a partir del prototipo. Plan por pasos (cada uno se revisa antes del siguiente): 1) análisis (hecho), 2) cerrar reglas pendientes, 3) diseño de arquitectura, 4) extraer el motor con tests de caracterización escritos *antes* de portarlo y luego rehacer la UI. Despliegue, stack, autenticación y migración del histórico **siguen sin decidir**: no asumas ninguno.

## Decisiones ya tomadas (detalle en `docs/analisis-funcional.md` §10)

- Solo Bolt Action, solo español, siempre hay red (sin offline), rediseño de UX libre (el prototipo es referencia de *reglas*, no de interfaz).
- Máximo **16 jugadores** por torneo. Altas por el organizador (a mano o CSV en lote, formato de cabeceras del formulario actual); si el jugador ya existe, **se rechaza**.
- Desempate: **lógica del Excel** (`COEF = 1 + pts + difDados/100 + T/1000`), no el orden lexicográfico del prototipo. Falta cerrar la posición usada para T y «abandono = derrota».
- Dos zonas: **vista pública sin login** del torneo activo (solo lectura, todos los datos de emparejamientos) y zona de **organizador** con sesión (incluye el histórico). Votaciones las teclea el organizador.
- Fuera de alcance por ahora: ligas multi-torneo, liga todos contra todos y tier-list del Excel.

## Arquitectura del prototipo (lo que exige leer varios sitios)

Un único HTML con tres bloques `<script>`: librería QR (MIT), **motor puro** (naciones, clasificación, emparejamiento suizo con ramificación y poda, misiones, premios, histórico, diplomas) y **UI + estado** global con `render()` que reconstruye el DOM por plantillas. El motor no toca el DOM y acepta `rng` inyectable: es lo que se porta casi tal cual. Persistencia solo en `localStorage`. Mapa de líneas en el análisis §2 y §4.

## Cómo trabajar con el HTML del prototipo

- **No lo leas entero**: las líneas 121–124, 2877, 2881, 2882 y 3243 son base64/JSON de cientos de KB. Usa `Read` con `offset`/`limit` o `grep -n` con `cut -c1-200`.
- Referencias del análisis tipo `L2459` son números de línea de ese fichero.

## Reglas del proyecto

- Tests y ejemplos con **datos sintéticos**; el `.ods` contiene nombres reales de jugadores: no se copian al repo.
- Cambios de reglas de negocio: primero caso de prueba numérico con el Excel/análisis, después código.
- Licencias sin verificar (misiones SPAIN/HISPANIA, imágenes de diplomas, logo, fuentes, banderas `es/esr/par/su`): no copiarlas a la web hasta aclararlas (`docs/analisis-funcional.md` §9).
