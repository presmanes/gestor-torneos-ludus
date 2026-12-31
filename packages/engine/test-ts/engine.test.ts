// Runner del port TypeScript: ejecuta las MISMAS suites de caracterización que el prototipo (`suites/`).
// Se añade una suite a PORTADAS al portar su módulo.
import { test } from 'vitest';
import { assert } from '../suites/node-assert.mjs';
import { SUITES } from '../suites/index.mjs';
import * as M from '../src/index';

const PORTADAS = ['nations', 'synthetic', 'standings', 'matching', 'missions', 'awards', 'import'] as const;

for (const nombre of PORTADAS) SUITES[nombre](M, test, assert);
