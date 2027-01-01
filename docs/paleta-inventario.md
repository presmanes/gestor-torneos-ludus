# Inventario de colores (01/01/2027)

> **Actualización 01/01/2027: aplicada la paleta «A · Oliva sobrio»** (elegida por el usuario entre tres maquetas). Los valores de las secciones 1–3 son los **anteriores**; los vigentes están en `frontend/src/styles.scss`. Cambios: un solo oliva `#34421a` (barra, menú, botones y acentos; antes `#3f4e1f`, `#2f3a1b` y `#4b5a2a`); borde de tarjeta `#7f8a5c` (3,69:1 sobre blanco; antes 1,92:1) y separadores `#c9cfb0`; Aliados `#1b4b80` y Eje `#6b4307` **iguales en pantalla y en las hojas A4** (antes el Eje era rojo en la hoja); podio unificado; tokens nuevos `--app-error-*`, `--app-ok-*` y `--app-hoja-*` en lugar de los `#b3261e` y `#4b5a2a` sueltos. Contrastes calculados (texto ≥ 4,5:1, bordes ≥ 3:1); sin ver la aplicación en pantalla.

Punto de partida para revisar la paleta (pendiente #20 de `arquitectura.md`). **Solo describe lo que hay**: no propone colores todavía. Desde esta fecha la aplicación solo tiene **tema claro** (se quitó el oscuro a petición del usuario).

Los contrastes son cálculos WCAG 2.x sobre los valores hexadecimales escritos en el código; no he mirado la aplicación en pantalla.

## 1. Tokens (`frontend/src/styles.scss`)

**Material (`mat.theme-overrides`)**

| Token | Valor | Uso principal |
|---|---|---|
| `primary` / `on-primary` | `#3f4e1f` / `#ffffff` | botones, enlaces, acentos, migas |
| `primary-container` / `on-primary-container` | `#d4e3ae` / `#141d00` | encabezado de la tabla de Jugadores |
| `secondary` | `#6b5e3c` | — |
| `secondary-container` / `on-secondary-container` | `#f0e2b8` / `#231a00` | chips de jugadores fijados, número de mesa |
| `surface`, `background`, `surface-container-low` | `#ffffff` | fondo de página y tarjetas |
| `surface-container` | `#e8edd6` | filas alternas, KPIs, medallas de posición, cabecera de columnas |
| `surface-container-high` | `#dde4c5` | — |
| `on-surface` / `on-surface-variant` | `#1b1c15` / `#46483a` | texto principal / secundario |
| `outline` / `outline-variant` | `#76786a` / `#b6c092` | bordes de controles / bordes de tarjetas |
| `error`, `error-container` | **no se fijan**: los pone `mat.theme` | errores. Los componentes escriben como respaldo `#b3261e` y `#f9dedc` (12 veces) **[S]** sin comprobar que el valor real coincida |

**De la aplicación (`--app-*`)**

| Token | Valor | Uso |
|---|---|---|
| `lateral-fondo` / `-texto` / `-texto-suave` | `#2f3a1b` / `#f3efe2` / `#d9d3bd` | barra superior y menú lateral |
| `lateral-activo-fondo` / `-texto` | `#f3efe2` / `#2f3a1b` | opción activa del menú |
| `tarjeta-fondo` / `-borde` / `-sombra` | blanco / `#b6c092` / `0 3px 0 #a9b585` | tarjetas «cartón» |
| `info-fondo` / `-borde` / `-texto` | `#e3edf8` / `#9fbfdc` / `#17436b` | paneles `.info` |
| `bando-aliados-fondo` / `-texto` | `#dbe8f4` / `#1f4e79` | píldora de bando (azul) |
| `bando-eje-fondo` / `-texto` | `#f3e1c4` / `#6b4307` | píldora de bando (ocre-marrón) |
| `podio-1` / `-2` / `-3` | `#f3e6a8` / `#e3e5e8` / `#ecd2b6` | podio de la clasificación |
| `res-victoria-*` | `#d6ecd0` / `#1c4a16` | resultado de mesa pública |
| `res-empate-*` | `#f6e8bf` / `#5a4500` | resultado de mesa pública |

## 2. Por pantalla

| Pantalla | Qué colores usa |
|---|---|
| **Barra superior** | fondo `lateral-fondo`, texto `lateral-texto`, línea inferior `rgba(243,239,226,.2)` (suelto), logo con fondo `#f3efe2` (suelto) |
| **Menú lateral** | `lateral-*`; activa con `lateral-activo-*`; capas de estado `#ffffff` y separador `rgba(243,239,226,.25)` (sueltos); barra de desplazamiento `rgba(243,239,226,.35)` (suelto, `styles.scss`) |
| **Migas y pie** | enlaces `primary`, texto `on-surface-variant`, página actual `on-surface` |
| **Acceso** (`/login`) | solo el error (`error`) |
| **Panel `/org`** | `.caja` (tarjeta) y `.info` |
| **Jugadores** | `.caja`; encabezado `primary-container`; filas alternas `surface-container`; bajas `on-surface-variant` en cursiva; bandos `bando-*` |
| **Rondas** | tarjeta por ronda (`tarjeta-*`); número de mesa `secondary-container`; botón «Guardar» `primary`; «Guardada» `primary`; fijados `secondary-container`; errores `error` |
| **Clasificación completa** | tarjeta; cabecera de columnas `surface-container`; medalla `surface-container`, podio `podio-*`; bandos `bando-*`; bajas `on-surface-variant` |
| **Preferencias** | cada `fieldset` como tarjeta (`tarjeta-*`); error `error` |
| **Histórico** | `.caja`; KPIs con borde `outline-variant` `#c4c7c5` de respaldo; bajas `on-surface-variant` |
| **Final: pantalla** | botones; bloques `.caja`; aviso correcto con borde **`#4b5a2a` suelto**; pestañas de votación con borde `outline` y activa `lateral-fondo` con texto **`#fff` suelto** |
| **Final y Hoja de inicio: hoja A4** | «papel» con **colores fijos a propósito** (para que el papel salga igual que la pantalla): ver §3 |
| **Vista pública: inicio** | tarjeta del torneo (`tarjeta-*`), nombre `primary`, fecha y etiquetas `on-surface-variant`, cajas de datos `surface-container` |
| **Vista pública: clasificación y mesas** | como la clasificación del organizador; resultado con `res-*`; número de mesa `primary`; podio con medalla `rgba(255,255,255,.6)` (suelto) |
| **Avisos emergentes** | fondo `error-container`, texto `on-error-container`, borde `error`, sombra `rgb(0 0 0/.3)` (suelto) |
| **Diálogos** (jugador, borrar, importar CSV, editar registro, nuevo torneo) | Material por defecto; errores con `error` |

## 3. Colores fijos de la hoja A4 (`final.scss`, `hoja-inicio.scss`)

Papel `#fbfaf4`, texto `#1f2a1c`, oliva `#4b5a2a` (borde de cabecera, títulos, kicker, chips), gris `#46483a` (detalle), gris `#76786a` (marcas y bajas), líneas `#c6c8b4` y `#dcdccb`, chip neutro `#e4e3d5`, **Aliados `#2b5aa8`**, **Eje `#b3392f`**, podio: fila `#ece9d8`, oro `#f1e3a6` (medalla `#b08a12`), plata `#7d8088`, bronce `#8a5a2b`.

## 4. Contrastes

| Par | Colores | Ratio | ≥ 4,5:1 |
|---|---|---|---|
| Texto principal | `#1b1c15` sobre `#ffffff` | 17.16 | sí |
| Texto secundario sobre tarjeta | `#46483a` sobre `#ffffff` | 9.34 | sí |
| Texto secundario sobre gris-verde (filas alternas, KPIs) | `#46483a` sobre `#e8edd6` | 7.79 | sí |
| Enlaces y acentos (primario) sobre blanco | `#3f4e1f` sobre `#ffffff` | 9.05 | sí |
| Botón primario (blanco sobre primario) | `#ffffff` sobre `#3f4e1f` | 9.05 | sí |
| Menú lateral: texto sobre oliva | `#f3efe2` sobre `#2f3a1b` | 10.48 | sí |
| Menú lateral: texto suave sobre oliva | `#d9d3bd` sobre `#2f3a1b` | 8.04 | sí |
| Menú lateral: opción activa | `#2f3a1b` sobre `#f3efe2` | 10.48 | sí |
| Encabezado de tabla (texto sobre primary-container) | `#141d00` sobre `#d4e3ae` | 12.77 | sí |
| Bando Aliados | `#1f4e79` sobre `#dbe8f4` | 6.96 | sí |
| Bando Eje | `#6b4307` sobre `#f3e1c4` | 6.74 | sí |
| Resultado: victoria | `#1c4a16` sobre `#d6ecd0` | 8.22 | sí |
| Resultado: empate | `#5a4500` sobre `#f6e8bf` | 7.53 | sí |
| Panel de información | `#17436b` sobre `#e3edf8` | 8.64 | sí |
| Error (texto) sobre blanco | `#b3261e` sobre `#ffffff` | 6.54 | sí |
| Error: texto sobre su fondo | `#410e0b` sobre `#f9dedc` | 12.77 | sí |
| Borde de campo/tarjeta (outline-variant) sobre blanco — mínimo 3:1 para bordes de controles | `#b6c092` sobre `#ffffff` | 1.92 | NO |
| Borde fuerte (outline) sobre blanco | `#76786a` sobre `#ffffff` | 4.50 | sí |
| Hoja: chip Eje (blanco) | `#ffffff` sobre `#b3392f` | 5.93 | sí |
| Hoja: chip Aliados (blanco) | `#ffffff` sobre `#2b5aa8` | 6.71 | sí |
| Hoja: kicker oliva sobre papel | `#4b5a2a` sobre `#fbfaf4` | 7.18 | sí |
| Hoja: texto de detalle sobre papel | `#46483a` sobre `#fbfaf4` | 8.93 | sí |
| Hoja: texto de detalle sobre podio 1 | `#46483a` sobre `#f1e3a6` | 7.24 | sí |
| Hoja: «(baja)» gris sobre papel | `#76786a` sobre `#fbfaf4` | 4.30 | solo texto grande o bordes (≥3) |
| Podio 1 (fondo) con texto principal | `#1b1c15` sobre `#f3e6a8` | 13.64 | sí |
| Podio 2 (fondo) con texto principal | `#1b1c15` sobre `#e3e5e8` | 13.60 | sí |
| Podio 3 (fondo) con texto principal | `#1b1c15` sobre `#ecd2b6` | 11.82 | sí |

## 5. Hallazgos

1. **El bando Eje tiene dos colores distintos:** en la aplicación es ocre-marrón (`#6b4307` sobre `#f3e1c4`) y en la hoja impresa es rojo (`#b3392f`). Aliados es azul en ambos sitios, pero con dos azules distintos (`#1f4e79` y `#2b5aa8`). Es la incoherencia más visible.
2. **Tres verdes oliva distintos** en uso: `#3f4e1f` (primario), `#2f3a1b` (barra y menú) y `#4b5a2a` (hoja y avisos correctos).
3. **Los bordes de las tarjetas son casi invisibles:** `#b6c092` sobre blanco da 1,92:1. Como el fondo y la tarjeta son blancos, la tarjeta solo se distingue por ese borde y por la sombra `0 3px 0 #a9b585`. Para bordes de controles, WCAG pide al menos 3:1.
4. **Hay colores sin token:** el aviso correcto `#4b5a2a`, el blanco de la pestaña activa, varios `rgba` beige de la barra y el menú, la sombra de los avisos y el respaldo `#b3261e` repetido 12 veces.
5. **Podio duplicado:** `--app-podio-*` (`#f3e6a8`, `#e3e5e8`, `#ecd2b6`) en pantalla y otros tonos (`#f1e3a6`, `#7d8088`, `#8a5a2b`) en la hoja.
6. **Un par justo:** «(baja)» en gris `#76786a` sobre el papel de la hoja da 4,30:1.
7. **Lo que está bien:** todos los textos de pantalla pasan 4,5:1 con margen. El peor es el `outline` `#76786a` sobre blanco (4,50:1, justo en el límite), usado para bordes y no para texto.
8. **La paleta M3 se genera desde `mat.$green-palette` y se pisa con 17 valores a mano.** La paleta `tertiary` (`mat.$yellow-palette`) se declara, pero ningún componente de la aplicación la referencia (los componentes de Material podrían usarla por dentro **[S]**).
