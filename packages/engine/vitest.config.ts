import { defineConfig } from 'vitest/config';

// Solo los tests del port TypeScript. Los de `test/*.test.mjs` (motor del prototipo) los ejecuta `node --test`.
export default defineConfig({
  test: {
    include: ['test-ts/**/*.test.ts'],
    environment: 'node',
  },
});
