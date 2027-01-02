# Arquitectura — Gestor de torneos (borrador para revisión)

Estado: **Propuesto** · Fecha: 31/12/2026 · Base: `docs/analisis-funcional.md` (en adelante «AF»).
Etiquetas: **[V]** verificado en fuente · **[S]** supuesto o propuesta a confirmar · **[D]** decisión ya tomada por el usuario.

## 1. Contexto y restricciones

| Restricción | Valor | Origen |
|---|---|---|
| Juego / idioma | Solo Bolt Action, solo español | [D] AF §10 |
| Jugadores / rondas | ≤ 16 por torneo / ≤ 15 rondas | [D] AF §10 |
| Torneos simultáneos | Uno activo; el histórico es aparte | [D] AF §10 |
| Zonas | Pública sin login (solo lectura, torneo activo) y organizador con sesión (incluye histórico) | [D] AF §10 |
| Red | Siempre hay red, sin offline | [D] AF §10 |
| Stack | Angular 22 · Node + Express (TypeScript) · PostgreSQL | [D] 31/12/2026 |
| Autenticación, migración del histórico | Autenticación **decidida**; migración del histórico **sin decidir** (#4) | AF §10 (11, 12, 8) |
| Fuera de alcance | Liga multi-torneo, liga TvsT, tier-list | [D] AF §10 |

Volumen esperado: decenas de jugadores al año, un organizador (puede haber más), tráfico público de lectura de unas pocas decenas de personas durante un torneo [S].

## 2. Versiones (verificación)

| Pieza | Dato | Estado |
|---|---|---|
| Angular 22 | Lanzado el 03/06/2026 (22.0.0). Requiere Node `^22.22.3 \|\| ^24.15.0 \|\| ^26.0.0`, TypeScript `>=6.0.0 <6.1.0`, RxJS `^6.5.3 \|\| ^7.4.0` | **[V]** [angular.dev/reference/versions](https://angular.dev/reference/versions) y [/reference/releases](https://angular.dev/reference/releases) |
| Node.js | **24.16.0** en desarrollo (Windows, nvm-windows); `engines` de los `package.json`: `^22.22.3 \|\| ^24.15.0 \|\| ^26.0.0` (rango de Angular 22 y de Vitest 5) | **[V]** `node -v` 24.16.0 · **[S]** cuál es la Active LTS ([nodejs.org/about/releases](https://nodejs.org/en/about/releases/)) |
| TypeScript / Vitest | TypeScript **6.0.3** (mismo compilador que Angular 22); Vitest **5.1.2** | **[V]** instalados; fijados en los tres `package.json` |
| Express | **5.3.0** (línea 5.x, por defecto en npm desde 5.1.0); Zod 4.6.7, pg 8.23.1, express-session 1.19.0, connect-pg-simple 10.0.0, express-rate-limit 8.7.6, bcryptjs 3.0.3 | **[V]** instalados; fijados en `backend/package.json` |
| PostgreSQL | **18.7** (`postgres:18.7` en `docker-compose.yml`; `psql --version` en el contenedor y la etiqueta comprobada con `docker manifest inspect`) | **[V]** |

Versiones **exactas** desde el 01/01/2027: cada dependencia de `backend/`, `frontend/` y `packages/engine/` lleva en su `package.json` la versión instalada (sin `^` ni `~`) y un `.npmrc` con `save-exact=true` hace que las instalaciones nuevas también la fijen. Angular 22.3.4 (`core`, `common`, `forms`, `router`, …), Material y CDK 22.3.6, CLI 22.3.2, RxJS 7.8.2. Actualizar una versión es un cambio explícito, con `npm install <paquete>@<versión>` y la suite en verde.

## 3. Decisiones (ADR resumidos)

### ADR-1 · Angular 22 SPA como cliente único — [D]
Una SPA con dos áreas de rutas: `/` (pública, solo lectura) y `/org/**` (protegida por guard). El prototipo es referencia de reglas, no de interfaz (UX libre).
**Consecuencia**: Angular escapa por defecto los datos en plantillas, lo que cierra H2 si no se usa `[innerHTML]` con datos de usuario (prohibirlo por lint [S]).

### ADR-2 · Express + TypeScript como API REST — [D]
Se evaluó Spring Boot y se descartó por decisión del usuario (motor reutilizable en TS, arranque más simple).
| Aspecto | Express | Spring Boot (descartado) |
|---|---|---|
| Motor del prototipo | Se porta a TS casi tal cual | Reescritura en Java |
| Estructura | Hay que imponerla a mano | Viene dada |
| Validación/auth | Librerías a elegir | Integradas |
| Coste de ejecución | Bajo | Más RAM |

**Consecuencias / mitigaciones** (Express no impone orden):
- Capas fijas: `routes → controllers → services → repositories`; el motor no depende de Express ni de la BD.
- Validación de toda entrada con esquema, con **Zod** [D] (31/12/2026). Tipos y longitudes los valida el esquema; las reglas de negocio, el motor.
- Contrato **OpenAPI** como frontera front/back; el cliente Angular se genera de él [S].
- Migraciones **SQL planas** versionadas, para no atar el esquema a un ORM.
- Estas medidas también abaratan una migración futura a otro backend, pero **no se diseña para ella**.

### ADR-3 · PostgreSQL — [D]
Relacional, con restricciones de integridad (H5: un jugador en dos mesas, jugar contra sí mismo) expresadas como `UNIQUE`/`CHECK` además de en el servicio. Acceso a datos con **`pg` + SQL plano** [D] (31/12/2026). Imagen `postgres:18` en el `docker-compose.yml` de la raíz: 18 figura como *Current* en el banner de postgresql.org **[S]** (la tabla de versiones no se pudo leer). Migraciones `db/migrations/NNN_nombre.sql` con un runner propio (`backend/src/db/migrar.ts`): una transacción por fichero, tabla `schema_migrations` y bloqueo consultivo contra ejecuciones simultáneas. `001_esquema_inicial.sql` es un esquema **reducido** respecto a §5: `torneo` (un solo activo), `participante` y `ronda` (mesas dentro de `datos jsonb` hasta cerrar el abandono); no hay aún tabla `jugador` persistente. El repositorio PostgreSQL (`jugadores.repositorio.postgres.ts`) guarda el estado completo del torneo activo en una transacción y **sin bloqueo optimista**: con un organizador y ≤16 jugadores se asumen escrituras no solapadas (decidido 31/12/2026). Mismos tests de contrato que el repositorio en memoria.

### ADR-4 · El motor es un paquete TypeScript puro — [S]
`packages/engine`: sin Express, sin DOM, sin I/O; `rng` inyectable; funciones puras (AF §4). El **servidor es la autoridad**: calcula emparejamientos y clasificación y los persiste.
Opción a decidir: que Angular importe el mismo paquete para previsualizar. Recomendación [S]: **no** al principio (una sola ruta de cálculo, la del servidor); se reevalúa si la latencia molesta.
Reglas de negocio con decisión cerrada que el motor debe incorporar: desempate del Excel (con T **abierto**, ver §8), abandono = derrota 0 pts, rechazo de duplicados por nombre normalizado, topes 16/15. Cualquier otro cambio respecto al prototipo se marca como decisión pendiente.

### ADR-5 · Contenedores Docker, destino abierto — [D parcial]
Imágenes Docker de backend, frontend estático y PostgreSQL con `docker-compose` para desarrollo; el destino (VPS, PaaS, servidor CIC) no se fija (§8).

## 4. Estructura del repositorio [S]

```
frontend/          Angular 22 (SPA)
backend/           Express + TS (routes, controllers, services, repositories)
packages/engine/   Motor puro + tests de caracterización
db/migrations/     SQL versionado
docs/              análisis, arquitectura, ADRs
```
Monorepo con workspaces (gestor de paquetes a elegir). Sin código hasta aprobar este documento.

## 5. Modelo relacional (derivado de AF §3) [S]

```mermaid
erDiagram
  ORGANIZADOR ||--o{ TORNEO : crea
  JUGADOR ||--o{ PARTICIPANTE : "es"
  TORNEO ||--o{ PARTICIPANTE : inscribe
  TORNEO ||--o{ RONDA : tiene
  RONDA ||--o{ MESA : contiene
  PARTICIPANTE ||--o{ MESA : "juega (a/b)"
  MISION ||--o{ ESCENARIO_RONDA : origen
  RONDA ||--o| ESCENARIO_RONDA : usa
  TORNEO ||--o{ VOTO : recibe
  TORNEO ||--o| TORNEO_ARCHIVO : "se archiva en"
```

| Tabla | Notas |
|---|---|
| `jugador` | `id` propio (cierra H4); `nombre`, `nombre_norm` **único** (criterio «ya existe»). Persistente entre torneos para el palmarés |
| `torneo` | nombre, fecha, `activo` (**índice único parcial: solo uno `true`**), ajustes de puntos (`ptsWin/Draw/Loss/Sec`, `byePts`), `avoidClubLater`, clubes exentos, datos de hoja |
| `participante` | `torneo_id`, `jugador_id`, club, nación, `baja`, lista de ejército (10 campos). `UNIQUE(torneo_id, jugador_id)`; tope 16 por torneo en servicio |
| `ronda` | `torneo_id`, `numero` (1–15, `CHECK`), fijados (`locks`) |
| `mesa` | `ronda_id`, `a_id`, `b_id` (nulo = BYE), `res` ∈ {A,B,E,**ABANDONO**}, dados, secundario, oficiales, blindados, FUBAR. `CHECK(a_id <> b_id)`; un participante una vez por ronda |
| `mision` | 17 columnas de AF §3; clave `sistema+num` |
| `escenario_ronda` | misión, zona, tiradas, objetivo, flags de revelado |
| `voto` | votante, candidato, categoría (deportividad/pintura), nota 0–10; los teclea el organizador |
| `config_premios` | activables y selecciones manuales |
| `torneo_archivo` | instantánea desnormalizada (como AF §4.7) para el histórico |

Punto de diseño pendiente: cómo se codifica «quién abandona» en `mesa` (¿`ABANDONO_A` / `ABANDONO_B`?). Y qué puntúa el rival y si dados/secundario cuentan (ver AF §10, 3.ª tanda).

## 6. API [S]

Convenciones: JSON, prefijo `/api/v1`, errores con código y mensaje, validación por esquema en cada entrada.

| Zona | Recurso | Acceso |
|---|---|---|
| Pública | `GET /public/torneo-activo` (datos de emparejamientos, resultados y clasificación) | Sin login, solo lectura |
| Organizador | `POST /auth/login`, `POST /auth/logout` | Método **sin decidir** |
| Organizador | `/jugadores`, `/torneos`, `/torneos/:id/participantes` (+ `POST …/importar-csv`), `/torneos/:id/rondas` (+ `POST …/generar`), `/mesas/:id`, `/torneos/:id/clasificacion`, `/torneos/:id/escenarios`, `/torneos/:id/premios`, `/torneos/:id/votos`, `/misiones` (+ CSV), `/historico` | Sesión |

**Contrato implementado (U1–U2, zona organizador, sin guard hasta decidir la autenticación)**. Errores: `{error:{codigo, mensaje, detalles?}}` con `VALIDACION` (400), `NO_ENCONTRADO` (404), `REGLA_NEGOCIO` (409) e `INTERNO` (500).

| Operación | Ruta | Éxito | Errores |
|---|---|---|---|
| Salud | `GET /salud` | 200 `{estado}` | |
| Listar | `GET /jugadores` | 200 `JugadorDto[]` | |
| Alta | `POST /jugadores` `{nombre,club,ejercito}` | 201 `JugadorDto` | 400, 409 (vacío, duplicado, tope 16) |
| Editar | `PUT /jugadores/:id` `{nombre,club,ejercito}` | 200 `JugadorDto` | 400, 404, 409 |
| Borrar | `DELETE /jugadores/:id` | 204 | 404, 409 si hay rondas generadas |
| Baja | `PUT /jugadores/:id/baja` `{baja}` | 204 | 400, 404 |
| Estado del torneo | `GET /torneo/estado` | 200 `{hayRondas}` | |
| Importar CSV | `POST /jugadores/importar-csv` `{texto}` | 200 `{anadidos,omitidas,rechazadas[],sinReconocer[]}` | 400 (CSV vacío o sin columna de nombre) |
| Preferencias | `GET /torneo/preferencias` | 200 `Preferencias` (valores por defecto si no hay nada guardado) | |
| Preferencias | `PUT /torneo/preferencias` (objeto completo) | 200 con lo guardado | 400 (puntos enteros 0–20; textos ≤100; ≤20 condiciones y ≤20 clubes; fecha ISO real o vacía) |
| Rondas | `GET /torneo/rondas` | 200 `Ronda[]` (`{numero, mesas:[{mesa, a:{id,nombre}, b:{id,nombre}\|null, forzada}]}`; `b: null` = descanso) | |
| Rondas | `POST /torneo/rondas` `{fijados?, confirmarSinResultados?}` | 201 `{ronda, avisos[]}` | 400 esquema (≤8 fijados `[idA, idB\|null]`); 409 `REGLA_NEGOCIO` (menos de 2 activos, máximo de 15 rondas); 409 `RONDA_ANTERIOR_SIN_RESULTADOS` salvo confirmación |
| Rondas | `POST /torneo/rondas/ultima/resorteo` | 200 `{ronda, avisos[]}` (conserva los fijados) | 404 sin rondas; 409 si tiene resultados |
| Rondas | `DELETE /torneo/rondas/ultima` | 204 | 404 sin rondas; 409 si tiene resultados |
| Resultados | `PUT /torneo/rondas/:n/mesas/:mesa` `{resultado:''\|'A'\|'B'\|'E', dados:{a,b}, secundario:{a,b}}` | 200 con la mesa | 400 esquema (dados enteros 0–99 o `null`); 404 ronda o mesa; 409 si es un descanso |
| Clasificación | `GET /torneo/clasificacion` | 200 `FilaClasificacion[]` (`{posicion, jugador:{id,nombre,club,ejercito,bando}, baja, puntos, victorias, empates, derrotas, descansos, dados:{favor,contra,diferencia}, secundario, coef}`, ordenada; `coef` sin redondear) | 401 sin sesión |
| Archivar torneo | `POST /torneo/archivar` | 201 resumen del registro (200 si actualiza el que ya tenía este torneo: `torneo.historico_id`) | 409 sin rondas |
| Nuevo torneo | `POST /torneo/nuevo` `{archivar?, confirmarDescarte?}` (cuerpo opcional) | 204: vacía jugadores, rondas y nombre, fecha y «fecha y lugar»; **conserva** puntos, evitar club, clubes exentos, organizador, lema y condiciones (el prototipo lo reinicia todo) | 409 si hay datos y no se archiva ni se confirma el descarte, o si se archiva sin rondas; 400 |
| Histórico | `GET /historico?anio=AAAA`, `GET /historico/:id`, `PUT /historico/:id` `{nombre, fecha}`, `DELETE /historico/:id`, `GET /historico/estadisticas?anio=` | 200 resúmenes `{id, nombre, fecha, anio, organizador, guardadoEn, jugadores, campeon}` (más reciente primero); detalle = `RegistroHistorico` del motor; estadísticas de `histStats` (KPIs, bando, ejércitos, palmarés, último) | 400 año o cuerpo no válidos; 404 |
| Exportar / importar histórico | `GET /historico/exportar`, `POST /historico/importar` (lista de registros o `{app:'gestor-torneos', version:1, exportado, torneos}`) | Exportar: 200 JSON con `Content-Disposition: attachment; filename="historico_torneos_AAAA-MM-DD.json"`. Importar: 200 `{leidos, nuevos, actualizados}`; fusión por id (gana el entrante), todo o nada y en una transacción; admite hasta 5 MB (el resto de rutas, 100 kB) | 400 si algún registro no cumple el esquema Zod (detalle por campo), si hay más de 1000 o si excede el tamaño |
| Vista pública | `GET /publico/torneo` (**sin sesión**) | 200 `TorneoPublico`: `{torneo:{nombre,fecha,rondaActual}, jugadores:[{id,nombre,club,ejercito,bando}], rondas:[{numero,mesas:[{jugadorA,jugadorB\|null,resultado,dadosA?,dadosB?}]}], clasificacion:[{posicion,jugadorId,nombre,club,ejercito,bando,puntos,victorias,empates,derrotas,difDados,coef}]}`; `Cache-Control: no-store` | 429 `DEMASIADOS_INTENTOS` |

**Rondas** (U7a, 01/01/2027): el servicio compone el `TorneoMotor` con jugadores, rondas y las preferencias (`puntos` → `ptsWin`…, `evitarMismoClubEnSiguientes` → `avoidClubLater`, `clubesExentos` → `clubExceptions`) y llama a `generateRound`; no reimplementa reglas. Las rondas se guardan en `ronda.datos` (sin migración). Una ronda que no cubre a todos los jugadores activos no se guarda (409 con el aviso del motor). Los avisos del sorteo son transitorios: se devuelven y no se guardan. `rng` es inyectable en `crearApp` (`Math.random` por defecto). Solo se puede volver a sortear o borrar la última ronda, y solo sin resultados. Fuera de esta fase: introducir resultados, editar mesas a mano (hallazgo H5), misiones por ronda y la vista pública de rondas (#12).

**Resultados** (U9a, 01/01/2027): `MesaDto` expone `resultado` (`''` = sin resultado), `dados` (`null` = sin introducir, se guarda `''` como espera el motor) y `secundario`. El `PUT` es un reemplazo completo de la mesa; cualquier ronda es editable (corregir una ronda anterior cambia la clasificación con efecto retroactivo) y se permite guardar dados o secundario sin resultado (H14, como el prototipo; cómo lo cuenta la clasificación sigue abierto). Fuera de esta fase: abandono (reglas abiertas, #3), oficiales, blindados y FUBAR, la clasificación y la edición manual de jugadores por mesa (H5).

**Clasificación** (U10a, 01/01/2027): solo lectura, calculada con `computeStandings` del motor y los puntos de Preferencias (`src/torneo/motor.ts` comparte con rondas el montaje del `TorneoMotor`). **Orden provisional**: el del prototipo (puntos, diferencia de dados, coef, nombre); el desempate del Excel (`1 + pts + dif/100 + T/1000`) sigue sin portar hasta cerrar la posición de T (AF §10). Las bajas siguen con sus puntos. Los dados y el secundario cuentan aunque la mesa no tenga resultado (H14). El último criterio usa `localeCompare` sin idioma fijado, por lo que el orden de tildes y «ñ» puede depender del servidor.

**Vista pública** (U11a, 01/01/2027): solo lectura, sin sesión ni cookie, del torneo activo; 120 peticiones por minuto y por IP (valor propuesto, sin dato que lo respalde) y `Cache-Control: no-store`. `publico.service.ts` fija una **selección explícita de campos**: cualquier campo nuevo requiere confirmar que es público (`.claude/rules/datos-y-seguridad.md`). **Se publica** (confirmado 01/01/2027): nombre y fecha del torneo, última ronda generada, y de cada jugador id, nombre, club, ejército y bando (las bajas siguen, sin marca), mesas con resultado y dados, y la clasificación (orden provisional, ver arriba). **No se publica**: organizador, lema, fecha y lugar de la hoja, condiciones, clubes exentos, puntos, secundario, mesas fijadas, descansos, dados a favor y en contra, listas de ejército, ni el id del torneo ni el total de rondas (no existe en Preferencias). Riesgo aceptado (AF §10): cualquiera con la URL ve nombres, club y ejército.

**Preferencias** (U6a, 01/01/2027): nombre y fecha del torneo, los 5 puntos (victoria, empate, derrota, secundario, descanso), `evitarMismoClubEnSiguientes`, `clubesExentos` y datos de la hoja de inicio (`fechaLugar`, `organizador`, `lema`, `condiciones[]`). Se guardan en la fila del torneo activo (migración `003`: `fecha`, `ajustes`, `clubes_exentos`, `hoja`), con un repositorio aparte que comparte esa fila con el de jugadores y rondas. Valores por defecto: nombre vacío, 3/1/0, secundario 1, descanso 3 y sin clubes exentos (nada específico de un club, hallazgo H1). Se permite cambiar los puntos con rondas ya generadas: la clasificación se recalcula con los puntos actuales (el front debe avisarlo). Fuera de esta fase: misiones, formulario de inscripción y QR, premios y estadísticas opcionales, logo y título.

La importación es **parcial**: una fila rechazada (duplicado o tope) no hace fallar la petición. El ejército debe ser `''` o un nombre canónico (400 si no). Los datos de lista del CSV (dados, pelotones…) los guarda el motor pero `JugadorDto` no los expone.

Datos de la vista pública: según `.claude/rules/datos-y-seguridad.md`, **cualquier dato nuevo allí requiere confirmación**. Esta propuesta expone solo lo ya decidido (todos los datos de emparejamientos: mesas, jugadores, resultados) y la clasificación; **no** expone listas de ejército detalladas ni datos de contacto [S: confirmar].

## 7. Estrategia de tests del motor

1. **Caracterización primero** (regla del proyecto): se ejecuta el motor JS del prototipo (`gestor_torneos_prototipo_9.html`, bloque MOTOR L2437–L2867) con `rng` determinista y **datos sintéticos**, y se guardan entradas/salidas como **ficheros JSON (golden files)**. Deben pasar contra el prototipo antes de portar.
2. El port a TypeScript debe pasar los mismos golden files.
3. Las divergencias decididas (desempate Excel, abandono, duplicados, topes 16/15) van en **casos separados y marcados**, con valor esperado calculado a mano en el propio documento de casos.
4. Casos mínimos: 16 jugadores, impar con BYE, ronda 1 con mismo club, repetición de rival, truncado por tope de 400 000 nodos (comprobar que con 16 no se alcanza, H8), empates totales (H11).
5. Constantes del prototipo a conservar: 3/1/0, secundario +1, BYE 3, repetición `1e6`, mismo club `5000`, tope `400000`.
6. Los tests no se modifican para hacerlos pasar: si un test discrepa, se para y se reporta.

## 8. Seguridad y despliegue

- **H2**: render con escape por defecto (Angular); sin HTML de usuario. **H3**: CSV/JSON validados con esquema en servidor, con versión de formato. **H5**: integridad de mesas en BD y servicio. **H9/H10**: cartel y diplomas como ficheros, no en la BD; copia de seguridad de PostgreSQL (política por decidir).
- Secretos solo por variables de entorno; nada de credenciales en el repo.
- **Autenticación del organizador** [D, 01/01/2027]: cuenta propia en PostgreSQL (`organizador`: usuario en minúsculas único + hash bcrypt coste 12; contraseña de al menos 8 caracteres), **un** organizador, sesión con `express-session` + `connect-pg-simple` (tabla `sesion`). Cookie `sid`: `HttpOnly`, `SameSite=Lax`, `Secure` solo en producción, caducidad fija de 8 h; la sesión se regenera al iniciar sesión (evita fijación) y deja de valer si la cuenta se elimina. El mensaje de error es el mismo para usuario inexistente y clave errónea, y se verifica un hash de relleno para no delatar cuentas por tiempo. Login limitado a 10 intentos fallidos por IP cada 15 min (contador en memoria del proceso: vale para una sola instancia). Contrato: `POST /auth/login`, `POST /auth/logout`, `GET /auth/sesion`; `/jugadores/**` y `/torneo/**` responden 401 `NO_AUTENTICADO` sin sesión.
- **Riesgos residuales de la autenticación**: sin token CSRF propio (se apoya en `SameSite=Lax` y en que la API solo acepta cuerpos JSON); bcrypt trunca en silencio a 72 bytes; `trust proxy` es opcional (`TRUST_PROXY`, 0 por defecto): detrás de un proxy que termine TLS hay que ponerlo a `1` (o al número real de saltos) o la cookie `Secure` no se enviaría y el límite por IP vería siempre la del proxy.
- Despliegue — **decidido: Render** (01/01/2027). Opciones que se evaluaron:

| Opción | Pros | Contras |
|---|---|---|
| VPS + Docker Compose | Control y coste fijo bajo | Administración y parches a mano |
| PaaS con contenedor + Postgres gestionado | Poco mantenimiento | Coste recurrente, dependencia del proveedor |
| Servidor de CIC / club | Puede ser gratis o ya existente | Depende de sus restricciones |

## 9. Pendientes

| # | Tema | Estado |
|---|---|---|
| 1 | Autenticación del organizador | **Decidida** 01/01/2027 (cuenta propia, un organizador, cookie en PostgreSQL). Hecho en backend (U5a) y front (U5b): pantalla `/login`, guard de la zona de organizador, redirección ante 401 y botón «Salir» |
| 2 | Posición usada para T y valores extremos del COEF (requiere el `.ods`) | Abierta a propósito |
| 3 | Qué puntúa el rival y qué estadísticas cuentan en un abandono | Abierta |
| 4 | Migración de JSON/histórico actuales y nº de torneos existentes | Abierta |
| 19 | Histórico y «Nuevo torneo» | **Hecho** 01/01/2027: backend (U12a: migración 004, `RepositorioHistorico` con `cerrarTorneo` atómico, reglas del motor `archiveTournament`/`histStats`) y front (U12b: `/org/historico` con filtro por año, totales, palmarés, ejércitos, detalle, edición y borrado; botón y diálogo «Nuevo torneo» en `/org`). Histórico solo con sesión. Exportar e importar JSON hechos (U12c, backend y front): vía para migrar los torneos existentes (#4), pendiente de probar con una exportación real del prototipo. Pendiente: gráficas. Identidad del palmarés por nombre normalizado: renombrar un jugador lo parte en dos (H4) |
| 5 | Despliegue y presupuesto | **Decidido** 01/01/2027: **Render** (servicio web Node + PostgreSQL gestionado; el usuario lo despliega). Hecho el cierre técnico previo (U16a–c: `.gitattributes`, `TRUST_PROXY`, build de producción). `render.yaml` y guía hechos (U16d, sin probar en Render); pendiente: copias de seguridad (U16e). **[S]** número de saltos de proxy de Render (probable 1: comprobar con `X-Forwarded-For` tras el primer despliegue) y plan de copias de su PostgreSQL gestionado |
| 6 | Herramienta de migraciones y acceso a datos | **Decidido** 31/12/2026: `pg` + SQL plano, migraciones `.sql` numeradas con un runner mínimo propio (se implementa en U3) |
| 7 | Versiones exactas (Angular, Node, Express, PostgreSQL) | **Hecho** 01/01/2027 (§2) |
| 8 | Licencias de misiones, diplomas, logo, fuentes y banderas (AF §9) | Abierta; no copiar nada hasta aclararlas |
| 9 | Datos exactos de la vista pública | **Cerrado** 01/01/2027: se publica lo fijado en `publico.service.ts` (nombre, fecha, ronda actual y total de rondas, jugadores con bando, mesas con resultados y clasificación); añadir un campo exige confirmarlo |
| 10 | ¿El front importa el motor para previsualizar? | **Decidido** 01/01/2027: **no** (ADR-4); el front solo consume la API y no hay una segunda ruta de cálculo |
| 11 | Aviso global de errores de red/5xx en el front | **Hecho** 01/01/2027: `interceptorErrores` + servicio `Avisos` + `app-avisos` (componente propio, no `MatSnackBar`, por el control del rol ARIA y del antirrebote). Solo red y 5xx; las llamadas con mensaje propio quedan marcadas. Pendiente: reintentos automáticos (no previstos) |
| 12 | Endpoint público y `TorneoApi` por HTTP | **Hecho** 01/01/2027: backend (U11a, `GET /publico/torneo`) y front (U11b, `TorneoApiHttp`; el modelo público pierde `id` y `totalRondas`, y la vista muestra «Ronda N»). `trust proxy` hecho en U16b (variable `TRUST_PROXY`); falta fijar su valor en el despliegue |
| 13 | Preferencias del torneo (nombre, fecha, puntos, clubes exentos, datos de la hoja) | **Hecho** 01/01/2027: backend (U6a, migración 003, `GET/PUT /torneo/preferencias`) y front (U6b, pantalla `/org/preferencias`). Fuera de esta fase: misiones y escenarios, formulario de inscripción y QR, premios y estadísticas opcionales, logo y título |
| 14 | Texto de desempate que imprime la hoja de inicio | Pendiente. El prototipo imprime «diferencia de dados; luego haber vencido a mejores clasificados», que no coincide con el desempate decidido (Excel, con la posición de T aún abierta). Decidir en la unidad de la hoja | En la hoja de inicio se omite la línea de desempate hasta decidirlo; el organizador puede escribirla en las condiciones.
| 15 | Rondas del torneo (sorteo, resorteo y borrado de la última) | **Hecho** 01/01/2027: backend (U7a, `/torneo/rondas`) y front (U7b, pantalla `/org/rondas` y opción «Rondas» en el menú). Pendiente: edición manual de jugadores por mesa (H5), misiones por ronda y vista pública de rondas (#12) |
| 16 | Hoja de inicio (A4 vertical imprimible) | **Hecho** 01/01/2027, solo front (U8): compone preferencias, jugadores y ronda 1. Sin misiones (sin datos ni licencia aclarada; al añadirlas habrá que retomar el modo compacto y el escalado del prototipo) y sin texto de desempate (#14). Pendiente de comprobar a mano la vista previa de impresión |
| 17 | Resultados de las mesas (resultado, dados y objetivo secundario) | **Hecho** 01/01/2027: backend (U9a, `PUT /torneo/rondas/:n/mesas/:mesa`) y front (U9b, filas editables en `/org/rondas`). Pendiente: abandono (#3, reglas abiertas; requiere cambio de motor con tests de caso marcado), oficiales, blindados y FUBAR, y la clasificación (desempate con T abierta) |
| 18 | Clasificación del organizador | **Hecho** 01/01/2027: backend (U10a, `GET /torneo/clasificacion`) y front (U10b, `/org/clasificacion`, «Clasificación completa» en el menú). **Orden provisional** del prototipo; pendiente portar el desempate del Excel (posición de T, AF §10), la clasificación pública (#12), colores de podio y premios («Final») y las columnas de oficiales, blindados y FUBAR |
| 20 | Paleta de colores | **Pendiente de mejorar** (anotado 01/01/2027 a petición del usuario): la paleta actual (oliva de la barra y el menú, fondo blanco, tarjetas blancas con borde oliva, azul de los paneles de información, bandos Aliados/Eje) es provisional y no está validada con el usuario. Tema oscuro **eliminado** (01/01/2027, a petición del usuario; solo tema claro). Inventario y hallazgos en `docs/paleta-inventario.md` (Eje con dos colores, tres olivas, bordes de tarjeta a 1,92:1). Siguiente paso: proponer alternativas de paleta y aplicarlas por variables | **Aplicada el 01/01/2027: paleta «A · Oliva sobrio»** (un solo oliva `#34421a`, Aliados/Eje iguales en pantalla y en las hojas A4; detalle en `docs/paleta-inventario.md`). Queda validarla a ojo en el navegador y en la impresión.
| 21 | Número de rondas previstas | **Hecho** 01/01/2027. Backend (U14a): migración 005, `rondasPrevistas` (1–15, defecto 3) en Preferencias, 409 si baja de las rondas generadas, `torneo.totalRondas` en la vista pública (dato público confirmado). «Nuevo torneo» lo conserva. Front (U14b): campo «Número de rondas» en `/org/preferencias` y «Ronda N de M» en la card de inicio |
| 22 | Premios y Final | **Hecho** (01/01/2027; sorteo el 02/01/2027). U15a **hecha**: estadísticas opcionales por mesa (oficiales, blindados, FUBAR; backend y bloque plegable en la fila). U15b **hecha** (backend: migración 006 `premios`, `GET/PUT /torneo/premios`, votaciones por votante, `GET /torneo/final`, premios en el histórico; se reinician con «Nuevo torneo»). U15c-1 **hecha** (front: hoja de resultados en `/org/final`, imprimir y guardar en el histórico). U15c-2a **hecha** (configuración de premios en `/org/final`). U15c-2b **hecha** (votaciones por votante en `/org/final`). **Pendiente**: solo el sorteo de premios, opcional. Después, opcional, sorteo de premios. Fuera: diplomas (licencias) y premios en la vista pública | Sorteo de premios (U17a backend y U17b front, migración 007) **hecho**: orden de elección con `drawRaffle`, casilla de bajas, confirmación al repetir, aviso de lista desactualizada y sección en la hoja A4 solo si hay sorteo.
| 23 | Cierre técnico | **Parcial** 01/01/2027. U16a: `.gitattributes` (`* text=auto eol=lf`, binarios marcados). U16b: `TRUST_PROXY` (nº de proxies de confianza, 0 por defecto; con `1`, IP de `X-Forwarded-For` y cookie `Secure` detrás de HTTPS). U16c: `npm run build` (`tsc --noEmit` + esbuild a `dist/`: `server.js`, `migrar-cli.js`, `crear-organizador-cli.js`) y `npm start`; las migraciones se buscan en `../db/migrations` respecto al directorio de trabajo o en `MIGRACIONES_DIR`. U16d (Render con Node nativo, sin Docker): el backend sirve la aplicación Angular desde el mismo origen (`FRONTEND_DIR`, o `../frontend/dist/frontend/browser` con `NODE_ENV=production`; fallback a `index.html` para las rutas de Angular, caché larga solo para los ficheros con hash), `render.yaml` (servicio web + PostgreSQL, región frankfurt, planes `free`, despliegue manual, migraciones al arrancar con `npm run migrar:produccion`) y `docs/despliegue-render.md`; **sin probar en Render**. U16e (copias de seguridad): `npm run copia` y `npm run restaurar` (`backend/scripts/`, `pg_dump`/`pg_restore` dentro del contenedor, restauración solo sobre base vacía, sin borrado automático, carpeta `copias/` ignorada por git) y `docs/copias-de-seguridad.md`; probado en local, **sin probar contra Render**. Queda la decisión de la política (frecuencia y retención) |
| 24 | Secciones «Próximamente» | **Parcial** (02/01/2027). **Ayuda** (pública) **hecha**: guía y preguntas frecuentes reescritas para la aplicación real. **Diplomas** **hecho**: diseño propio en CSS sin imágenes del prototipo (`GET /torneo/diplomas` con `diplomaPlan` del motor y A4 horizontal con página con nombre); U19a (backend) y U19b (pantalla `/org/diplomas`) **hechas**; la impresión en A4 horizontal solo se comprueba a mano. **Estadísticas de inicio** **hecha** (`GET /torneo/estadisticas` con `listStats` y `/org/estadisticas` en A4 horizontal; las listas solo llegan por el CSV, la edición a mano queda pendiente). Pendientes: Escenarios (licencia de las misiones y qué se publica) y Cartel (almacenamiento de imágenes y dato público nuevo). |
| 25 | Retoques de interfaz | **Pendiente** (anotado 02/01/2027). (1) Cambiar el favicon. (2) ~~Añadir un icono al botón «Salir» de la cabecera~~ **hecho** el 02/01/2027 (icono `salir` en `layout/menu-lateral/iconos.ts`). (3) Añadir un componente «versión» en la parte inferior del menú lateral (origen del número de versión sin decidir: `package.json`, fecha de build o variable de entorno). |

## 10. Siguiente paso

Paso 4: tests de caracterización del motor (golden files, §7), **antes** de portar nada. No se inicia sin confirmación.

Fuentes de las versiones: [Netlify: Angular v22](https://www.netlify.com/changelog/2026-06-01-support-for-angular-v22/), [Ninja Squad: Angular 22](https://blog.ninja-squad.com/2026/06/03/what-is-new-angular-22.0), [nodejs.org: releases](https://nodejs.org/en/about/releases/), [Express 5.1](https://expressjs.com/en/blog/2025-03-31-v5-1-latest-release), [PostgreSQL: versioning](https://www.postgresql.org/support/versioning).
