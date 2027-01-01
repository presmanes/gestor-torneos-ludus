// Build de producción del backend: agrupa el servidor y sus dos comandos en dist/ con esbuild.
// El motor (`@gestor-torneos/engine`, alias de tsconfig) y el código propio se incluyen en el paquete;
// las dependencias de package.json se quedan como `import` y se resuelven desde node_modules.
import { readFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const { dependencies = {} } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

await rm(new URL('../dist', import.meta.url), { recursive: true, force: true });
await build({
  absWorkingDir: raiz,
  entryPoints: {
    server: 'src/server.ts',
    'migrar-cli': 'src/db/migrar-cli.ts',
    'crear-organizador-cli': 'src/auth/crear-organizador-cli.ts',
  },
  outdir: 'dist',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  external: Object.keys(dependencies),
  sourcemap: true,
  logLevel: 'info',
});
