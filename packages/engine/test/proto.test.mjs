// Runner del motor del PROTOTIPO: ejecuta todas las suites de caracterización contra el HTML original.
// El port a TypeScript ejecuta las mismas suites desde `test-ts/` (Vitest).
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadMotor } from '../tools/load-motor.mjs';
import { SUITES } from '../suites/index.mjs';

const M = loadMotor();
for (const suite of Object.values(SUITES)) suite(M, test, assert);
