# Análisis funcional — Gestor de torneos (prototipo 9)

Documento de análisis del fichero `gestor_torneos_prototipo_9.html` y del Excel de origen `GESTOR_DE_LIGAS_V3_2.ods`, como base de un proyecto web escalable.

## 0. Alcance y convenciones

- **Fuentes leídas**: el HTML completo (salvo los bloques base64 y la librería QR, de los que solo se ha comprobado qué contienen) y el `.ods` en modo solo lectura (estructura y fórmulas; ver §7 para lo que se leyó en detalle y lo que no).
- **Referencias `L123`**: número de línea en `gestor_torneos_prototipo_9.html`.
- **Etiquetas**: **[V]** verificado en el código o el fichero; **[S]** supuesto, a confirmar.
- **Privacidad**: el `.ods` contiene nombres reales de jugadores. No se reproducen aquí; los ejemplos y futuros tests usarán datos sintéticos.
- **No incluye** decisiones de diseño de la versión web (eso es el Paso 3). Las decisiones ya tomadas por el usuario: usuarios futuros sin decidir (diseño que permita crecer), siempre hay red (sin offline), rediseño libre, Excel aportado.

## 1. Visión general

Herramienta para que un club (**LUDUS Foramontanos**, título por defecto «LUDUS FORAMONTANOS - BOLT ACTION», L3234) organice torneos de **Bolt Action** (juego de miniaturas de la Segunda Guerra Mundial). Cubre: inscripción de jugadores y listas de ejército, sorteo de misiones, emparejamientos por sistema suizo, captura de resultados, clasificación con desempates, premios y votaciones, diplomas, hojas imprimibles, cartel y archivo histórico.

Usuario actual: **un único organizador** en su navegador. Los jugadores solo reciben hojas impresas/PDF y comparten el formulario de inscripción (Google Forms) [V].

## 2. Arquitectura actual

SPA en un solo HTML de ~3,26 MB, sin frameworks ni build. Estado global mutable + `render()` que reconstruye el DOM con plantillas de texto (`innerHTML`, 6 usos).

| Bloque | Líneas | Contenido |
|---|---|---|
| CSS | L7–L120 | Tema claro/oscuro (variables), tablas, hojas de impresión `.paper`, diplomas |
| Fuentes embebidas | L121–L124 | 4 `@font-face` en base64 (`DipRye`, `DipLora` ×3) ≈ 146 KB |
| Cabecera/HTML | L127–L135 | Logo, título, botones globales, inputs de fichero ocultos |
| Librería QR | L136–L2435 | `qrcode-generator` (Kazuhiko Arase, MIT, cabecera L137–L152) |
| **Motor** (lógica pura) | L2437–L2867 | Naciones, clasificación, emparejamiento, misiones, premios, histórico, diplomas |
| **Estado + UI** | L2873–L3500 | Persistencia, 13 vistas, manejadores `click`/`change` |

**Datos embebidos en el JS** (≈ 2,9 MB, casi todo el peso del fichero): `DIPIMG` 10 fondos JPEG de diplomas (L2877, ≈ 2,7 MB), `FLAGS` 28 banderas SVG (L2881, ≈ 32 KB), `DEFAULT_MISSIONS` 34 misiones (L2882, ≈ 22 KB), `LOGO_DEF` PNG (L3243, ≈ 133 KB).

**Persistencia**: solo `localStorage` del navegador [V]. Cinco claves:

| Clave | Contenido | Línea |
|---|---|---|
| `gestor_torneos_proto_v1` | Torneo en curso (`S`) | L2873 |
| `gestor_misiones_v1` | Misiones cargadas (`M`) | L2883 |
| `gestor_historico_v1` | Histórico `{torneos:[…]}` | L3125 |
| `gestor_tema_v1` | `light`/`dark`/`auto` | L3234 |
| `gestor_club_v1` | Título y logo del club | L3234 |

Copia de seguridad manual: «Exportar/Importar» (torneo, JSON) y «Exportar/Importar histórico».

## 3. Modelo de datos

```mermaid
erDiagram
  TORNEO ||--o{ JUGADOR : inscribe
  TORNEO ||--o{ RONDA : tiene
  RONDA ||--o{ MESA : contiene
  JUGADOR ||--o{ MESA : "juega (a/b)"
  TORNEO ||--o| PLAN_ESCENARIOS : usa
  PLAN_ESCENARIOS ||--o{ ESCENARIO_RONDA : "1 por ronda"
  MISION ||--o{ ESCENARIO_RONDA : "origen (sistema|num)"
  TORNEO ||--o| PREMIOS_CFG : configura
  TORNEO ||--o| SORTEO_PREMIOS : tiene
  TORNEO ||--o| HISTORICO : "se archiva en"
```

### Torneo (`S`, `fresh()` L2878)
`name`, `date` (ISO), `nextId` (contador de ids `p1,p2…`), `players[]`, `clubExceptions[]` (def. `['LUDUS']`), `report{conditions, formUrl, organizer, slogan, date, shareText, showHidden}`, `settings{ptsWin:3, ptsDraw:1, ptsLoss:0, ptsSec:1, byePts:3, avoidClubLater:false}`, `rounds[]`, `scen{system, selected{}, numRounds:3, plan[]}`, `awards{…}`, `raffle{order[], shown, exclBajas}`, `guide{print, final, dip}`, `poster`/`posterThumb` (JPEG base64), `histId`. Banderas de «valor ya fijado por el usuario»: `organizerSet`, `conditionsSet`, `clubExceptionsSet`, `systemChosen`.

### Jugador
`id`, `name`, `club`, `nacion` (nombre canónico de `NATIONS`), `baja` (bool), `lista{dados, pel, inf, ing, blp, bln, art, pes, rec, cmd}` (L2718: 10 campos numéricos de la lista de ejército).

### Ronda y Mesa
`Ronda{matches[], locks[]}`. `Mesa{a, b, res, da, db, sa, sb, oa, ob, ba, bb, fa, fb, forced?}`:
- `a`,`b`: ids de jugador; `b === '__BYE__'` (L2446) = descanso.
- `res`: `''` | `'A'` (gana J1) | `'B'` (gana J2) | `'E'` (empate).
- `da/db` dados destruidos; `sa/sb` objetivo secundario (bool); `oa/ob` oficiales enemigos muertos; `ba/bb` blindados destruidos; `fa/fb` FUBAR (malas tiradas).

### Misión (`MISSION_COLS`, L2589)
17 columnas: `sistema, num, nombre_es, nombre_en, zona, tipo_despliegue, avanzado, flanqueo, oculto, bombardeo, niebla_permitida, turnos, dif_victoria, objetivos, puntuacion, victoria, notas`. Clave única `sistema|num`. Por defecto 34: **25 `SPAIN` y 9 `HISPANIA`** [V]. `zona` ∈ {BORDE_LARGO 13, SORTEO 12, CUADRANTES 5, ESPECIAL 3, BORDE_CORTO 1}; `tipo_despliegue` ∈ {SORTEO 13, POSICIONES_PREPARADAS 10, ENCUENTRO_COMPROMETIDO 6, ESPECIAL 3, POSICIONES_PREPARADAS_ADAPTADO 1, NIEBLA_DE_GUERRA 1}.

### Escenario por ronda (`scen.plan[i]`)
`key` (`sistema|num`), `reveal`, `zona`, `zr` (D6 de zona), `tipo`, `tr` (D6 de despliegue), `tre` (repeticiones por niebla no permitida), `obj{text,value,rolls}`, `manual`.

### Premios (`awardsCfg`, L2654)
Activables: `ofic, blind, fubar` (def. sí), `depor, pintura` (def. no), `bandos, cuchara` (def. sí), `clubBest` (no) + `club` (def. «LUDUS»), `clubPick`, `pinturaOrg`, `pinturaPick`, `pinturaNo{id:bool}`, `scores{depor|pintura:{votante:{candidato:0-10}}}`.

### Registro de histórico (`archiveTournament`, L2767)
Copia **desnormalizada** (nombres en vez de ids): `id, name, date, year, organizer, system, savedAt, poster(thumb), players[], standings[], rounds[][], plan[], awards{cats,extras,votes}`.

## 4. Motor: reglas de negocio

Todas son funciones puras (aceptan `rng` inyectable donde hay azar), por lo que se pueden portar y probar tal cual.

### 4.1 Naciones, bandos y banderas (L2437–L2444)
- `NATIONS`: 39 entradas `[nombre, bando, código bandera]`; bandos `Aliados`/`Eje`. 28 códigos de bandera distintos, todos con imagen en `FLAGS` (incluye `par` partisanos y `esr` república española).
- Auxiliares: `activePlayers` (L2448, jugadores sin `baja`), `mKey` (L2590, clave `sistema|num`), `_num` (L2720, entero tolerante), `histYears` (L2789) y `_key` (L2791, fecha de ordenación del histórico).
- `_norm` (L2438): minúsculas, sin tildes, espacios colapsados.
- `matchNation(n)`: coincidencia exacta normalizada, o alias (`NATION_ALIASES` L2439: «eeuu», «rusia», «italia»→«Italia Regio Ejercito», «vichy»…). Devuelve `''` si no reconoce.
- `bandoOf`, `flagOf`: derivados de `matchNation`. **El bando nunca se introduce a mano**: sale del ejército.

### 4.2 Clasificación `computeStandings(s)` (L2459)
Para **todos** los jugadores (las bajas conservan sus puntos) acumula, por mesa:
1. **BYE**: `pts += byePts`, `byes++`. No cuenta victoria ni dados.
2. Dados: `favor`/`contra`; `diff = favor − contra`.
3. Secundario: `+ptsSec` a quien lo marque. Estadísticas: `ofi/bli/fub` propias y `ofiSuf/bliSuf` (las que le han causado). **Estos acumulados se suman aunque la mesa aún no tenga resultado** (el `return` por `!m.res` va después).
4. Resultado: `A`/`B` → +`ptsWin` al ganador y +`ptsLoss` al perdedor; `E` → +`ptsDraw` a ambos. El ganador añade al rival vencido a `beat[]`.

**Orden**: 1ª pasada por `pts`, `diff`, nombre → posición `pos`. Luego `coef = Σ N / pos(rival vencido)` con N = nº de jugadores. 2ª pasada definitiva: `pts` ↓, `diff` ↓, `coef` ↓, nombre (alfabético). Asigna `rank`. El comentario del código marca el coef como «pendiente de confirmar» (L2483); **el Excel usa el mismo criterio** (§7) [V].

### 4.3 Emparejamiento (L2450–L2584)
- `history(s)`: cuántas veces se han enfrentado cada par y cuántos descansos tuvo cada jugador.
- `generateRound(s, locks, rng)`:
  1. Requiere ≥ 2 jugadores activos (no `baja`).
  2. **Fijados** (`locks`, pares `[a, b|BYE]`): se insertan con `forced:true`; se ignoran con aviso si alguno no está disponible; aviso si ya habían jugado.
  3. Resto: se ordena por ranking; si el número es impar se añade un `BYE`.
  4. **Matriz de costes** por par `(i,j)`:
     - Repetición de rival: `1e6 × veces`.
     - Mismo club (si `avoidClub` = ronda 1 **o** `settings.avoidClubLater`): `+5000`. Club vacío, `'0'` o en `clubExceptions` no cuenta.
     - Ronda 1: ruido aleatorio `rng()` (sorteo). Resto: `(posA − posB)²` (suizo: vecinos de ranking).
     - Contra BYE: `1e6 × descansos previos` + (ronda 1: ruido; resto: `(m−1−pos)²`, o sea, el peor clasificado que aún no descansó).
  5. `solveMatching(n, C, cap=400000)` (L2490): **emparejamiento perfecto de coste mínimo** por ramificación y poda (candidatos ordenados por coste, poda con la mejor cota). Tope de 400 000 nodos; si se trunca devuelve la mejor solución hallada y el aviso «aproximado». Si se trunca antes de hallar ninguna, «No se pudo calcular».
  6. **Avisos**: BYE repetido, `REPETIDO` (ya jugaron), mismo club, más de un descanso.
  7. **Orden de mesas**: ronda 1, aleatorio con BYE al final; resto, por mejor ranking del par, BYE al final.
- Acciones asociadas (UI): «Volver a sortear» (solo si la ronda no tiene resultados), «Borrar ronda», edición manual de jugadores por mesa.

### 4.4 Misiones y escenarios (L2588–L2651)
- `parseCSV`: quita BOM, autodetecta `;` o `,`, comillas dobles escapadas, cabeceras en minúsculas.
- `validateMissions`: columnas obligatorias `sistema, num, nombre_es, zona, tipo_despliegue`; campos obligatorios por fila; `num` entero; sin duplicados `sistema|num`; devuelve como mucho 8 errores.
- `missionsToCSV`: BOM + `;` + CRLF.
- `rollObjectives(expr, rng)`: reconoce `[N]D<s>+<b>` (p. ej. `1D4+3`, `D3+4`) → tira y suma; si no, devuelve el texto tal cual (p. ej. «3 (centro)»).
- `drawOne(m, rng)`: zona `SORTEO` → D6: 1–3 `BORDE_LARGO`, 4–6 `CUADRANTES`. Despliegue `SORTEO` → D6: 1–3 `ENCUENTRO_COMPROMETIDO`, 4–5 `POSICIONES_PREPARADAS`, 6 `NIEBLA_DE_GUERRA`; **si la misión no permite niebla, los 6 se repiten** y se cuenta en `tre`.
- `drawScenarios(pool, n)`: baraja (`shuffled`, Fisher-Yates) y toma `n` distintas; `null` si no hay suficientes.
- UI: cada escenario sale **oculto** hasta «Revelar»; se puede repetir toda la selección o una ronda (`scRedo` elige entre las no usadas), elegir a mano una misión o fijar zona/despliegue a mano.
- Turnos `6+` se muestra como «6 (+1 con 4+ en D6)».

### 4.5 Premios y votaciones (L2653–L2715)
`awardsSummary(s)` → `{podium, cats, votes, extras, standings}`.

| Premio | Criterio | Desempate |
|---|---|---|
| Oficiales (`ofic`) | Máx. `ofi` (>0) | Menos dados a favor |
| Blindados (`blind`) | Máx. `bli` (>0) | Menos dados a favor |
| FUBAR (`fubar`) | Máx. `fub` (>0) | Mejor ranking |
| Mejor Aliado / Eje (`bandos`) | Primero de la clasificación del bando | Comparten si empatan en pts, dif y coef |
| Mejor del club (`clubBest`) | Mejor del club indicado, o elegido a mano (`clubPick`) | Igual que bandos |
| Cuchara de madera (`cuchara`) | Último (sin bajas), solo si hay datos | Más oficiales propios perdidos → más blindados propios perdidos → más FUBAR |
| Deportividad (`depor`) / Pintura (`pintura`) | Media más alta de votos 0–10 | Más votos recibidos |

- `voteRanking`: cada jugador puntúa a los demás (no a sí mismo), notas acotadas a [0,10]; en pintura, `pinturaNo` excluye de recibir votos (pueden votar). Pintura puede ser **elegida por el organizador** (`pinturaOrg`).
- Si hay empate, se listan todos los ganadores (no se desempata más).
- `bandoDuel(s)` (L2835): victorias Aliados vs Eje **solo en partidas entre bandos distintos**; cuenta empates y partidas «espejo».

### 4.6 Listas de ejército e inscripción (L2717–L2764)
- `LIST_FIELDS`: 10 campos (dados de órdenes, pelotones totales/infantería/ingenieros/blindados, nº de blindados, artillería, armas pesadas, reconocimiento, comandantes).
- `listStats(s, all)`: nº jugadores, por bando, ejércitos (conteo + bando + bandera) y, por campo: histograma, total, total por bando y media.
- `importPlayers(rows, s)`: importa CSV del formulario. Detecta columnas por **expresión regular sobre la cabecera normalizada** (nombre, nación/ejército, club, dados, infantería, …). Casa jugador **por nombre** (minúsculas): si existe lo actualiza, si no lo crea. Devuelve añadidos/actualizados/omitidos y los ejércitos no reconocidos.
- `drawRaffle`: baraja ids (orden de elección de premios).

### 4.7 Histórico (L2766–L2832)
- `archiveTournament`: instantánea desnormalizada (§3). `id` = `histId` previo o nuevo (por eso «Actualizar» sobrescribe).
- `mergeHistory(base, incoming)`: por `id`; **gana el entrante**.
- `histStats(recs)`: torneos, participaciones, jugadores distintos (por nombre normalizado), partidas con resultado, victorias por bando, ranking de ejércitos (V/E/D, % victorias), misiones más jugadas, y por jugador: torneos, V/E/D, pts, títulos y podios (solo si el torneo tenía ≥ 2 jugadores), mejor puesto, ejército habitual, premios acumulados.

### 4.8 Diplomas (L2849–L2867)
`DIPLOMA_DEFS`: 11 tipos (1.º, 2.º, 3.º, mejor Eje, mejor Aliado, pintura, deportividad, cuchara, destructor de tanques, eliminador de oficiales, FuBAR). `diplomaPlan(s)` genera un diploma **por ganador** (una persona por empate); lista aparte los premios activos sin ganador. El podio solo cuenta si ya hay algún dato jugado.

## 5. Interfaz: las 13 pestañas

Navegación `nav` y despacho a la vista en `render()` (L2932–L2936); cada pestaña es una función `v*()` que devuelve HTML. Los eventos se resuelven por delegación: `click` por `data-act` (L3387, 50 acciones) y `change` por `data-f` (L3448).

| # | Pestaña (`tab`) | Función | Qué hace |
|---|---|---|---|
| 1 | **Cartel torneo** (`cartel`) | `vCartel` L3265 | Importa el cartel (JPEG redimensionado a 1600 px y miniatura 420 px), lo descarga/quita/comparte. Editor del texto para redes; botones WhatsApp, Telegram, X y Facebook (solo texto, abren URL de compartir) y `navigator.share` con imagen. |
| 2 | **Jugadores** (`jug`) | `vJug` L2938 | Alta masiva (`nombre;club;ejército` por línea), 12 jugadores de ejemplo, tabla editable (nombre, club, ejército con bando y bandera automáticos, baja, borrar). **Borrar se bloquea si hay rondas** (marcar baja). Tarjeta «Datos de las listas» (`listCard` L2951): 10 campos numéricos por jugador + importación CSV del formulario. |
| 3 | **Escenarios** (`esc`) | `vEsc` L3005 | Sorteo de misiones del sistema elegido para N rondas; revelar una/todas; repetir; elegir a mano (`manualBlock` L3298, `manualPanel` L2997); detalle de la misión (`mDetail` L2985); imprimir hoja. |
| 4 | **Estadísticas de inicio** (`ini`) | `vIni` L3069 | «Informe de inteligencia» A4 apaisado con sello «CONFIDENCIAL»: KPIs, donut de bandos, ejércitos, fuerzas por bando (barras opuestas), 10 mini-histogramas y condiciones. |
| 5 | **Hoja de inicio** (`hoja`) | `vHoja` L3083 | A4 vertical para repartir: participantes por bando, emparejamientos de la ronda 1 y misiones (ocultas o no según preferencia). Modo compacto con > 4 misiones o > 20 jugadores. Avisos si falta sortear rondas o escenarios. |
| 6 | **Rondas** (`rondas`) | `vRondas` L2955 | Una tarjeta por ronda y mesa: jugadores (editables), resultado, dados, secundario y, si están activas, oficiales/blindados/FUBAR. BYE con su fila. Emparejamientos forzados, generar/volver a sortear/borrar, avisos del sorteo. |
| 7 | **Clasificación** (`clas`) | `vClas` L3342 | Tabla completa con coloreado por premios (`rowClsFn` L2910, leyenda `legendHTML` L2921), barra Aliados vs Eje (`duelBar` L2922). |
| 8 | **Final** (`final`) | `vFinal` L3327 | Guardar/actualizar en histórico; selección manual del mejor del club y del premio de pintura (o votación); hoja de resultados (`hojaHTML` L3021: podio, premios, clasificación) e impresión. |
| 9 | **Diplomas** (`dip`) | `vDip` L3311 | Un diploma A4 apaisado por premio/ganador (`dipHTML` L3303) sobre fondo JPEG; el texto se ajusta con `fitDips` (L3319). 2 diplomas (Eje y Tanques) se «recrean» con texto sobre un fondo en blanco (`DIP_TXT` L3300). Imprimir todos o uno. |
| 10 | **Sorteo premios / Deportividad** (`prem`) | `vPrem` L3030 | Orden aleatorio de elección de premios y votación de deportividad (`voteCard` L3281). |
| 11 | **Histórico** (`hist`) | `vHist` L3155 / `vHistDetail` L3141 | Filtro por año; KPIs, último torneo, lista, palmarés, ejércitos, gráficas, premios acumulados; detalle editable (nombre, fecha) y eliminar. Exportar/importar. Máx. 60 jugadores en el palmarés. |
| 12 | **Preferencias** (`cfg`) | `vCfg` L3351 | Tema; nombre/fecha; puntos; enlace del formulario con **QR** (SVG y PNG); evitar mismo club y clubes exentos; sistema de misiones, nº de rondas (1–15), selección y CSV (subir/descargar/restaurar); datos de las hojas (fecha, organizador, lema, condiciones, mostrar misiones ocultas); sorteo de premios; premios activos; título y logo del club. |
| 13 | **Ayuda** (`ayuda`) | `vAyuda` L3227 | Guía de 12 pasos que se marca sola y 23 preguntas frecuentes (`FAQ` L3202). |

**Acciones globales** (cabecera, L128–L129): cambio de tema, Exportar, Importar, **Nuevo torneo** (pregunta si guardar en histórico y confirma el borrado del actual).

### Guía de 12 pasos (`guideSteps`, L3185)
Preferencias → Inscribir jugadores (≥ 2) → Ejércitos y listas → Sortear escenarios → Sortear ronda 1 → Imprimir hoja de inicio y estadísticas (manual) → Resultados de la ronda → Rondas siguientes → Revisar final (manual) → Sorteo de premios (opcional) → Imprimir diplomas (manual) → Guardar en histórico. Útil como **flujo de trabajo objetivo** de la versión web.

### Funciones transversales
- **Impresión**: `paper()`/`pHead()` (L3047–L3048) crean hojas A4 con tamaños en mm; `fitPapers` (L3109) escala el contenido (mín. 0,45) para que quepa en una página; `setPageCss` (L3121) fija `@page` según pestaña (apaisado: diplomas y estadísticas; vertical: hoja de inicio). El PDF se obtiene con «Guardar como PDF» del navegador.
- **QR**: `qrSvg`/`qrPngURL` (L3249–L3250), nivel de corrección M.
- **Compartir**: `shareLink`, `sharePoster`, `shareTo`, `copyText` (L3247–L3260).
- **Imágenes**: `readImage` (L3245) redimensiona y recodifica en canvas.
- **Tema**: `getTheme/effectiveTheme/setTheme/applyTheme` (L3235–L3238), por `prefers-color-scheme` o manual. Las hojas impresas siempre en claro.

## 6. Importaciones y exportaciones

| Operación | Formato | Validación actual |
|---|---|---|
| Exportar/Importar torneo | JSON del estado `S` completo (incluye cartel base64) | Solo comprueba que existan `players` y `rounds`; **sin versión de esquema** |
| Exportar/Importar histórico | JSON `{app:'gestor-torneos', version:1, torneos[]}` | Cada registro con `id`, `standings[]`, `rounds[]`; fusiona por `id` |
| Importar respuestas del formulario | CSV | Cabeceras por regex; por nombre |
| Misiones | CSV `;` UTF-8 con BOM | `validateMissions`; sustituye solo los sistemas incluidos |
| QR inscripción | PNG | — |

## 7. El Excel original (`GESTOR_DE_LIGAS_V3_2.ods`)

16 hojas. **Nivel de análisis**: leídas en detalle `CLASIFICACION`, `INSTRUCIONES`, `CLASIFICACION LIGA`, `SORTEO PREMIOS` y la cabecera de `RESULTADOS`; vistas por estructura y recuento de fórmulas el resto. Cualquier «coincide» sobre hojas no leídas es **[S]**.

| Hoja del Excel | Pestaña del prototipo | Estado |
|---|---|---|
| `REGISTRO JUGADORES`, `FORM_REG_JUG` | Jugadores + importar CSV | [S] no leída en detalle |
| `INFO INICIO`, `INICIO ESTADISTICAS`, `ESTADISTICAS POR EJER` | Hoja de inicio / Estadísticas de inicio | [S] no leída en detalle |
| `S. ESCENARIOS BAS`, `S. ESCENARIOS HISP` | Escenarios (SPAIN, HISPANIA) | [S] no leída en detalle |
| `RESULTADOS` | Rondas | [V] cabecera: ronda, misión, zona, tipo, mesa, J1/J2, resultado (VICTORIA/EMPATE/DERROTA espejado), dados, oficiales, blindados, FUBAR, secundario |
| `CLASIFICACION` | Clasificación | [V] ver abajo |
| `SORTEO PREMIOS` | Sorteo premios | [V] `RAND()` + `RANK` = barajado; equivale a `drawRaffle` |
| `HISTORICO` | Histórico | [S] 196 filas, 25 fórmulas |
| `INSTRUCIONES` | Guía de 12 pasos | [V] 8 pasos manuales con botones (reiniciar, sortear, copiar…) |
| `CLASIFICACION LIGA` | **No existe** | [V] |
| `CALENDARIO LIGA TvsT`, `CLASIFICACION LIGA TvsT` | **No existe** | [V] |
| `TIER-LIST` | **No existe** | [V] |

### Reglas confirmadas en el Excel
- **COEF** (`CLASIFICACION`, col. P): `1 + PUNTOS + DIF.DADOS/100 + T/1000`, donde **T** (col. `T`, tras `R1..R15`) suma, por cada rival vencido, nº de jugadores ÷ posición. Mismo criterio que el prototipo (3.er desempate).
- Puntos: victoria 3, empate 1, derrota 0, **abandono (derrota) 0**, secundario +1, BYE 3 «sin control de objetivo central, 0 dados a favor/en contra».
- Capacidad: tablas de **16 jugadores** y **15 rondas** (8 mesas por ronda).
- Estadísticas por jugador: dados a favor/contra, oficiales, blindados, FUBAR, secundario.

### Funcionalidad del Excel que el prototipo no tiene
1. **Liga multi-torneo** (`CLASIFICACION LIGA`): hasta 6 torneos con puesto, puntos, victorias, dif. de dados, oficiales, blindados, FUBAR y ejército por torneo. Opción «Escoger mejores resultados» (`SI`, N = 4) que suma solo los N mejores. COEF de liga: `puntos + victorias/100 + difDados/10000`. Puntos por torneo con fórmula `11 + 8 − puesto` (con una variante `+1` en una fila) **[S]: no confirmado el baremo**. La lectura de la fórmula de «mejores N» fue parcial.
2. **Liga todos contra todos** (`CALENDARIO LIGA TvsT`, `CLASIFICACION LIGA TvsT`): jornadas, semanas, clasificación por torneo.
3. **Tier-list** (`TIER-LIST`): índice «IEPC» sobre 100 = Operativa /30 + Ofensiva /40 + Resiliencia /30 → tier S/A/B. Valores tecleados a mano; **método de cálculo desconocido**.
4. **Abandono** como resultado.

### Diferencias de comportamiento a decidir
- **Orden de clasificación**: el prototipo ordena lexicográficamente (pts, dif, coef). El Excel funde todo en un número (`pts + dif/100 + T/1000`). **No son equivalentes** cuando T difiere en más de 10 por cada punto de diferencia de dados (p. ej. con 16 jugadores, 3 victorias sobre los mejores sumarían T ≈ 29 = 0,029, más que 2 puntos de dif.). Hay que decidir cuál es la regla oficial y escribirla con ejemplos.
- **Posición usada para T**: el prototipo usa la posición de la 1.ª pasada (pts, dif, nombre); el Excel parece usar una posición propia **[S]**.
- **Límites**: el Excel limita a 16 jugadores/15 rondas; el prototipo no tiene límite de jugadores (el emparejamiento exacto sí se vuelve costoso, ver H8).

### Defectos del Excel (para no heredarlos)
- Fórmulas con `#REF!` en columnas de coeficiente de rondas posteriores (`CLASIFICACION`, `CLASIFICACION LIGA TvsT`).
- Restos de Google Sheets (`__xludf.dummyfunction`, `SPARKLINE`, funciones en español minúscula): el fichero ha pasado por Sheets.
- Los botones «REINICIAR/ORDENAR» no tienen macros en el `.ods` (probablemente Apps Script, no conservado): **la lógica de «copiar siguiente ronda» no es recuperable** de este fichero.
- Pasos manuales de copiar/pegar entre hojas (INSTRUCIONES 2.3, 2.4, 5.3).

## 8. Hallazgos y deuda técnica del prototipo

| # | Hallazgo | Impacto en la web |
|---|---|---|
| H1 | **Datos del club hardcodeados**: nombre, título, organizador, logo, club exento `LUDUS` y enlace del formulario. | Parametrizar por organización. |
| H2 | **`innerHTML` con datos sin escapar**: `S.poster` (L3265), `r.poster` (histórico) y `p.id` (atributos `data-id`, `value`) se insertan sin `esc()`. Un JSON importado malicioso podría inyectar HTML/JS. Riesgo bajo en local, **crítico en una web multiusuario**. | Render con framework que escape por defecto; validar esquemas en servidor. |
| H3 | **Importación sin esquema**: solo se comprueba `players` y `rounds`; no hay versión del formato del torneo. | Versionado y validación (p. ej. con un esquema). |
| H4 | **Identidad por nombre** en `importPlayers` y en el histórico/palmarés (`_norm(name)`). Dos jugadores homónimos se fusionan; renombrar rompe el palmarés. | Entidad `Jugador` persistente con id propio. |
| H5 | **Edición manual de mesas sin validación**: se puede poner a un jugador en dos mesas, contra sí mismo, o cambiar a BYE sin limpiar el resultado. | Reglas de integridad. |
| H6 | **Acciones muertas**: `rfNext`, `rfAll` (L3438–L3439, ningún botón las emite) y la rama `theme` del manejador `change`. `raffle.shown` solo existe para ellas. | Eliminar. |
| H7 | **Textos con valores fijos**: la FAQ y la hoja dicen «BYE = 3 puntos» aunque es configurable (`byePts`). | Generar textos desde la configuración. |
| H8 | **Escalabilidad del emparejamiento**: ramificación y poda con tope de 400 000 nodos; con muchos jugadores devuelve solución aproximada con aviso. **[S]** a partir de ~20–30 jugadores; no medido. | **Mitigado por la decisión de ≤ 16 jugadores**; conservar el tope y comprobarlo con un test de 16. |
| H9 | **Límite de `localStorage` (~5 MB)** frente a carteles en base64; `save()` puede fallar y solo se avisa en la importación del cartel. | Almacenamiento de ficheros aparte. |
| H10 | **Pérdida de datos**: todo vive en un navegador; sin copia automática. | Persistencia en servidor. |
| H11 | **Podio sin desempate**: `podium = standings.slice(0,3)`; un empate total (pts, dif y coef) se resuelve por orden alfabético. | Definir regla oficial. |
| H12 | **Tercer criterio sin confirmar** (L2483) y diferente en el Excel (§7). | Cerrar en el Paso 2. |
| H13 | **Sin autenticación ni roles**: cualquiera con el fichero edita todo. | Decidir modelo de usuarios (§10). |
| H14 | **Resultados parciales cuentan**: dados, secundario y estadísticas suman antes de elegir resultado (§4.2). | Decidir si es intencionado. |
| H15 | **Ayuda y reglas incrustadas en JS** (23 FAQ, textos de premios). | Contenido editable/versionado. |
| H16 | **`importPlayers` confunde «blindados» con «dados»** (L2740): la regex `/dados/` también coincide con «bli**ndados**». Si «Número de blindados» aparece en el CSV antes que «Dados de órdenes», `dados` toma la columna de blindados y la otra se pierde. Fijado por el test `QUIRK` de `packages/engine/test/import.test.mjs`. [V] | **Decidido (31/12/2026): corregir al portar** (p. ej. `/\bdados\b/`); el test `QUIRK` del prototipo se conserva y el caso corregido va aparte. |
| H17 | **`matchNation` devuelve miembros heredados de `Object`** (L2441): los alias se buscan con `NATION_ALIASES[k]` en un objeto normal, así que una nación escrita como «constructor» o «__proto__» devuelve una función/objeto en vez de `''`; en `importPlayers` acabaría en `p.nacion`. [V] (probado) | **Decidido (31/12/2026): corregir en el port** (solo propiedades propias). Test: `test-ts/divergences.test.ts`. |

## 9. Licencias y terceros (a verificar; sin licencia verificada no se copia)

| Elemento | Dato | Estado |
|---|---|---|
| `qrcode-generator` (Kazuhiko Arase) | Cabecera declara MIT (L145–L146) | [V] MIT; conservar el aviso |
| Banderas SVG | 24 de 28 llevan `id="flag-icons-xx"` → probablemente el proyecto *flag-icons* (MIT) | [S] confirmar; `es`, `esr`, `par` y `su` no llevan ese id: origen desconocido |
| Fuentes `DipRye`, `DipLora` | Renombradas; probablemente Rye y Lora (SIL OFL) | [S] confirmar licencia y si se pueden redistribuir/renombrar |
| Imágenes de diplomas (10 JPEG) y logo de LUDUS | Sin información de autoría | **Logo:** el usuario confirma (31/12/2026) que el club tiene derechos y autoriza usarlo en la web; extraído del prototipo (`LOGO_DEF`, L3243) a `frontend/public/logo-ludus.png`. **Diplomas:** [S] autoría y derechos: preguntar al club |
| Packs de misiones `SPAIN` y `HISPANIA` | El fichero no indica autor ni licencia | [S] preguntar origen y permiso de uso/publicación |
| Marcas (Bolt Action, nombres de facciones) | Marca de terceros | [S] revisar uso público |

## 10. Preguntas abiertas

**Decididas por el usuario (30/12/2026)**
| # | Pregunta | Decisión | Consecuencia |
|---|---|---|---|
| 1 | Liga multi-torneo, liga TvsT y tier-list | **No entran** en esta web; «ya veremos a futuro». | Fuera de alcance. Dejar el modelo de datos sin impedir añadirlas después. |
| 2 | Regla de desempate | **La lógica del Excel**: `COEF = 1 + pts + dif.dados/100 + T/1000`. | Sustituye al orden lexicográfico del prototipo (H12 cerrada en lo conceptual). Pendiente: fijar con el Excel qué posición se usa para T y qué pasa con valores extremos (ver «Pendiente de la decisión 2»). |
| 3 | Alta de jugadores | **Los da de alta el organizador a mano**, uno a uno desde una ventana de la web, o **por CSV en lote** (misma funcionalidad). | No hay autoinscripción ni formulario externo en la web. Falta definir el formato del CSV. |
| 4 | Votaciones | **Las teclea el organizador.** | Sin pantalla de voto por jugador. |
| 5 | Vista en vivo para jugadores | **Sí** (solo lectura): emparejamientos y clasificación. | Hace falta una vista pública o con enlace, distinta del panel del organizador. Falta decidir cómo se accede (ver abiertas). |
| 6 | Otros juegos | **No**, solo Bolt Action. | Naciones, bandos y estadísticas pueden seguir específicos de Bolt Action. |
| 7 | Idiomas | **Solo español.** | `nombre_en` de las misiones es opcional/informativo. |

**Pendiente de la decisión 2** (para el Paso 2): el prototipo usa la posición de la 1.ª pasada (pts, dif, nombre) para calcular T; el Excel calcula T con su propia posición (columnas `R1..R15`, fórmulas con `#REF!` en rondas altas). Hay que leer la fórmula completa del Excel, resolver los `#REF!` y escribir casos de prueba con ejemplos numéricos. **Estado (31/12/2026): abierta por decisión del usuario**; requiere acceso al `.ods`. «Abandono = derrota (0 pts)» queda decidido (ver 3.ª tanda).

**Decididas (2.ª tanda, 30/12/2026)**
| Tema | Decisión | Consecuencia |
|---|---|---|
| Acceso a la vista en vivo | **Sin login: la propia URL de la web.** | Lectura pública. Todo lo que muestre es público (ver abiertas: RGPD y qué torneo se muestra). |
| Datos visibles | **Todos los de los emparejamientos** (mesas, jugadores, resultados capturados). | La vista pública no tiene versión reducida; la privacidad pasa a depender de qué datos se guardan (nombre completo, club, ejército). |
| Qué torneo muestra la URL pública | **El torneo activo.** El **histórico es solo para el organizador** (requiere sesión). | Hay que modelar «torneo activo» (uno a la vez) y dos zonas: pública (solo lectura) y organizador. El organizador necesita autenticación (pregunta 11). |
| Máximo de jugadores | **Hasta 16 por torneo.** | El emparejamiento exacto (H8) es viable sin optimizar; validar el tope en alta y CSV. |
| RGPD | **No es una preocupación**: club pequeño y privado (decisión del usuario). | Riesgo aceptado: cualquiera con la URL ve nombres, club y ejército. Se puede revisar si el uso crece. |
| Formato del CSV de jugadores | **Se mantiene el actual**: cabeceras tipo formulario (nombre, nación/ejército, club, dados, pelotones, infantería, ingenieros, blindados, artillería, armas pesadas, reconocimiento, comandantes), detectadas por regex (`importPlayers`, L2740). | El importador se porta con su lógica de detección de columnas. |
| Jugador que ya existe | **Se rechaza** (no se actualiza como hoy). | Cambia el comportamiento actual (actualizaba). Hay que definir qué es «ya existe» (hoy: mismo nombre sin distinguir mayúsculas, H4) y que el informe de importación liste las filas rechazadas. |

**Decididas (3.ª tanda, 31/12/2026)**
| Tema | Decisión | Consecuencia |
|---|---|---|
| Abandono | **Resultado válido; cuenta como derrota (0 pts)** para quien abandona (como el Excel). | Nuevo resultado respecto al prototipo. Falta definir qué puntúa el rival (victoria normal) y si dados/secundario cuentan. |
| Criterio de «ya existe» | **Mismo nombre**, normalizado (sin distinguir mayúsculas, acentos ni espacios sobrantes). | Los homónimos (H4) no se pueden dar de alta; la identidad interna sigue siendo un id propio, no el nombre. |
| Máximo de rondas | **15** (Excel y prototipo). | Validar el tope en servidor. |
| Stack | **Angular 22** (front), **Node + Express en TypeScript** (backend), **PostgreSQL**. | Se valoró Spring Boot y se descartó por decisión del usuario. Detalle en `docs/arquitectura.md` (por crear). |
| Despliegue | **Abierto.** | El diseño se mantiene en contenedores Docker para no atarse a un proveedor. |
| Desempate: posición para T | **Se deja abierta** (el `.ods` no está disponible). | Ver «Pendiente de la decisión 2». No se porta el desempate hasta cerrarla. |

**Datos y migración**
8. ¿Se migran los JSON exportados y el histórico actual? ¿Cuántos torneos hay?
9. ~~RGPD~~ — decidido: no preocupa (club privado).
10. Volumen: jugadores por torneo **≤ 16** (decidido); faltan torneos al año y nº de clubes.

**Técnicas y de despliegue**
11. Autenticación: ¿cuentas propias, Google u otra? ¿Cuántos organizadores por torneo?
12. Despliegue: ¿nube (cuál), servidor propio o hosting de CIC? ¿Presupuesto y dominio?
13. ~~¿Stack?~~ — decidido: Angular 22 + Express (TypeScript) + PostgreSQL.
14. Autoría y licencias de misiones, diplomas, logo y fuentes (§9).

## 11. Siguientes pasos propuestos

1. **Paso 2**: cerrar la regla de desempate del Excel (§10, «Pendiente de la decisión 2») con casos de prueba sintéticos, y las abiertas de producto.
2. **Paso 3**: documento de diseño del proyecto web (enfoques de arquitectura con trade-offs, modelo relacional, roles, despliegue), una vez respondidas las abiertas de producto y las preguntas 8–14.
3. **Paso 4**: extraer el motor (§4) a un módulo con **tests de caracterización escritos antes de portar** y luego rehacer la UI.
   - **4a (hecho, 31/12/2026)**: `packages/engine` con 117 tests contra el motor del prototipo (carga por `node:vm`, sin copiarlo) y 4 golden files sintéticos. Detalle en `docs/arquitectura.md` §7. Los tests fijan el comportamiento **actual** (desempate lexicográfico, sin abandono, jugador existente actualizado).
   - **4b (pendiente de plan y aprobación)**: port a TypeScript pasando los mismos golden files, y casos aparte para las divergencias decididas (desempate del Excel, abandono, rechazo de duplicados, topes 16/15, H16 si se corrige).

Ninguno de estos pasos se inicia sin tu confirmación.
