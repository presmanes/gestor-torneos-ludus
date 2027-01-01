// Restaura una copia: `DATABASE_URL=<url de DESTINO> node scripts/restaurar-copia.mjs <fichero.dump>`.
// Solo sobre una base de datos VACÍA (sin tablas): nunca pisa datos existentes.
import { createReadStream, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { enContenedor, terminar, urlObligatoria } from './copias-comun.mjs';

const url = urlObligatoria();
if (!process.argv[2]) {
  console.error('Uso: DATABASE_URL=<url de destino> node scripts/restaurar-copia.mjs <fichero.dump>');
  process.exit(1);
}
const fichero = resolve(process.argv[2]);
if (!existsSync(fichero)) {
  console.error(`El fichero «${fichero}» no existe.`);
  process.exit(1);
}

const sonda = enContenedor(url, `psql -tA -c "SELECT count(*) FROM information_schema.tables WHERE table_schema NOT IN ('pg_catalog','information_schema')" "$DATABASE_URL_CONTENEDOR"`);
let salida = '';
sonda.stdout.on('data', d => { salida += d; });
const sondeo = await terminar(sonda, url);
if (sondeo.code !== 0) {
  console.error(`No se pudo comprobar la base de datos de destino.${sondeo.stderr ? `\n${sondeo.stderr}` : ''}`);
  process.exit(1);
}
const tablas = Number(salida.trim());
if (!Number.isInteger(tablas) || tablas > 0) {
  console.error(`La base de datos de destino no está vacía (${salida.trim()} tablas): la restauración solo se hace sobre una base vacía.`);
  process.exit(1);
}

const restauracion = enContenedor(url, 'pg_restore --no-owner --no-privileges --exit-on-error --dbname="$DATABASE_URL_CONTENEDOR"', 'pipe');
const fin = terminar(restauracion, url);
createReadStream(fichero).pipe(restauracion.stdin);
restauracion.stdin.on('error', () => undefined);
const { code, stderr } = await fin;
if (code !== 0) {
  console.error(`La restauración ha fallado (código ${code}); la base de datos de destino puede haber quedado a medias: vacíala y repite.${stderr ? `\n${stderr}` : ''}`);
  process.exit(1);
}
console.log(`Restauración completada desde ${fichero}.`);
