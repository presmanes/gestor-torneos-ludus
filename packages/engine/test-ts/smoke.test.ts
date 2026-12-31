// Comprobación de entorno de la unidad 1 (Vitest + TypeScript). Se sustituye por las suites reales en la unidad 2.
import { expect, test } from 'vitest';

test('Vitest ejecuta TypeScript estricto', () => {
  const doble = (n: number): number => n * 2;
  expect(doble(21)).toBe(42);
});
