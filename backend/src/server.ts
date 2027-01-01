import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';
import { crearApp } from './app';
import { migracionesPendientes } from './db/migrar';
import { crearRepositorioMemoria, type RepositorioTorneo } from './jugadores/jugadores.repositorio';
import { crearRepositorioPostgres } from './jugadores/jugadores.repositorio.postgres';

const puerto = Number(process.env['PORT'] ?? 3000);
const MIGRACIONES = fileURLToPath(new URL('../../db/migrations', import.meta.url));

// Con DATABASE_URL se usa PostgreSQL; sin ella, memoria: los datos se pierden al parar.
const url = process.env['DATABASE_URL'];
let repositorio: RepositorioTorneo;
if (url) {
  const pool = new Pool({ connectionString: url });
  // El esquema no se crea solo (`npm run migrar`): si faltan migraciones o no hay base de datos, se falla al arrancar
  // con un mensaje claro en vez de responder 500 en cada petición.
  try {
    const pendientes = await migracionesPendientes(pool, MIGRACIONES);
    if (pendientes.length > 0) {
      console.error(`Faltan migraciones: ${pendientes.join(', ')}. Ejecuta \`npm run migrar\` y vuelve a arrancar.`);
      await pool.end();
      process.exit(1);
    }
  } catch (e) {
    // Algunos errores de conexión (AggregateError IPv4/IPv6) llegan con el mensaje vacío: se cae al código o al nombre.
    const detalle = e instanceof Error ? (e.message || (e as { code?: string }).code || e.name) : String(e);
    console.error(`No se pudo comprobar la base de datos: ${detalle}. ¿Está arrancada (docker compose up -d) y es correcta DATABASE_URL?`);
    await pool.end().catch(() => undefined);
    process.exit(1);
  }
  repositorio = crearRepositorioPostgres(pool);
  console.log('Repositorio: PostgreSQL (migraciones al día).');
} else {
  repositorio = crearRepositorioMemoria();
  console.warn('AVISO: sin DATABASE_URL se usa el repositorio EN MEMORIA; los datos se pierden al parar el servidor.');
}

crearApp({ repositorio }).listen(puerto, () => {
  console.log(`API escuchando en el puerto ${puerto}`);
});
