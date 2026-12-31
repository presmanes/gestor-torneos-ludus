// Runner del port TypeScript: ejecuta las MISMAS suites de caracterización que el prototipo (`suites/`).
// Se añade una suite a PORTADAS al portar su módulo.
import { test } from 'vitest';
import { assert } from '../suites/node-assert.mjs';
import { SUITES } from '../suites/index.mjs';
import * as M from '../src/index';

const PORTADAS = ['nations', 'synthetic', 'standings', 'matching', 'missions', 'awards', 'import', 'history', 'golden', 'load'] as const;

// Tests de las suites compartidas que describen comportamiento del PROTOTIPO ya SUSTITUIDO por una decisión del usuario.
// No se editan ni se borran: siguen activos en el runner del prototipo (test/proto.test.mjs). Aquí se omiten solo para
// el port, y su sustituto está en divergences.test.ts. Cada entrada cita la decisión.
const SUSTITUIDOS: Record<string, string> = {
  'importPlayers (comportamiento actual): un jugador existente se ACTUALIZA; nombre sin distinguir mayúsculas; celdas vacías no pisan':
    'duplicados: se rechaza al existente (AF §10, 3.ª tanda) → divergences.test.ts «duplicados…»',
  'QUIRK: "blindados" contiene "dados"; si esa columna precede a "Dados de órdenes", se toma como dados':
    'H16: se corrige la detección de «dados» (decidido) → divergences.test.ts «H16…»',
};
const testPort: typeof test = Object.assign(
  (nombre: string, fn: () => void) => (nombre in SUSTITUIDOS ? test.skip(nombre, fn) : test(nombre, fn)),
  test,
) as typeof test;

for (const nombre of PORTADAS) SUITES[nombre](M, testPort, assert);
