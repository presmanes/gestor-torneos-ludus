import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Tests que necesitan PostgreSQL (`DATABASE_URL_TEST`). Se lanzan aparte de `npm test`: ver package.json.
export default defineConfig({
  resolve: {
    alias: {
      '@gestor-torneos/engine': fileURLToPath(new URL('../packages/engine/src/index.ts', import.meta.url)),
    },
  },
  test: {
    include: ['test-integracion/**/*.test.ts'],
    environment: 'node',
    // Cada test usa su propio esquema; en serie para no competir por el mismo servidor.
    fileParallelism: false,
  },
});
