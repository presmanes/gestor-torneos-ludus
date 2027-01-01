// Copia de seguridad de la base de datos: `DATABASE_URL=<url> node scripts/copia-seguridad.mjs [carpeta]`.
// Crea `gestor-AAAAMMDD-HHMMSS.dump` (formato personalizado de pg_dump) en `carpeta` (por defecto `copias/` en la raíz del
// repositorio, fuera de git). No borra ninguna copia anterior.
import { createWriteStream, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { enContenedor, RAIZ_REPO, terminar, urlObligatoria } from './copias-comun.mjs';

const url = urlObligatoria();
const carpeta = resolve(process.argv[2] ?? join(RAIZ_REPO, 'copias'));
mkdirSync(carpeta, { recursive: true });

const d2 = n => String(n).padStart(2, '0');
const ahora = new Date();
const sello = `${ahora.getFullYear()}${d2(ahora.getMonth() + 1)}${d2(ahora.getDate())}-${d2(ahora.getHours())}${d2(ahora.getMinutes())}${d2(ahora.getSeconds())}`;
const fichero = join(carpeta, `gestor-${sello}.dump`);

const hijo = enContenedor(url, 'pg_dump --format=custom --no-owner --no-privileges "$DATABASE_URL_CONTENEDOR"');
const fin = terminar(hijo, url);
await pipeline(hijo.stdout, createWriteStream(fichero)).catch(() => undefined);
const { code, stderr } = await fin;
if (code !== 0) {
  rmSync(fichero, { force: true });
  console.error(`La copia ha fallado (código ${code}). ¿Está arrancado el contenedor (docker compose up -d) y es correcta DATABASE_URL?${stderr ? `\n${stderr}` : ''}`);
  process.exit(1);
}
const copias = readdirSync(carpeta).filter(f => /^gestor-\d{8}-\d{6}\.dump$/.test(f)).length;
console.log(`Copia creada: ${fichero} (${statSync(fichero).size} bytes). Copias en la carpeta: ${copias} (no se borra ninguna automáticamente).`);
