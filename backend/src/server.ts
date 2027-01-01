import { randomBytes } from 'node:crypto';
import session from 'express-session';
import { Pool } from 'pg';
import { crearApp, type Autenticacion } from './app';
import { crearRepositorioOrganizadoresMemoria } from './auth/organizadores.repositorio';
import { crearRepositorioOrganizadoresPostgres } from './auth/organizadores.repositorio.postgres';
import { crearAlmacenSesionesPostgres } from './auth/sesion';
import { carpetaMigraciones } from './db/carpeta-migraciones';
import { carpetaFrontend } from './frontend-estatico';
import { migracionesPendientes } from './db/migrar';
import { leerProxiesDeConfianza } from './proxy';
import { crearRepositorioHistoricoMemoria, type RepositorioHistorico } from './historico/historico.repositorio';
import { crearRepositorioHistoricoPostgres } from './historico/historico.repositorio.postgres';
import { crearRepositorioPreferenciasMemoria, type RepositorioPreferencias } from './preferencias/preferencias.repositorio';
import { crearRepositorioPreferenciasPostgres } from './preferencias/preferencias.repositorio.postgres';
import { crearRepositorioMemoria, type RepositorioTorneo } from './jugadores/jugadores.repositorio';
import { crearRepositorioPostgres } from './jugadores/jugadores.repositorio.postgres';

const puerto = Number(process.env['PORT'] ?? 3000);
let proxiesDeConfianza: number;
let carpetaDelFront: string | undefined;
try {
  proxiesDeConfianza = leerProxiesDeConfianza(process.env['TRUST_PROXY']);
  carpetaDelFront = carpetaFrontend();
} catch (e) {
  console.error((e as Error).message);
  process.exit(1);
}

// Con DATABASE_URL se usa PostgreSQL; sin ella, memoria: los datos se pierden al parar.
const url = process.env['DATABASE_URL'];
let repositorio: RepositorioTorneo;
let preferencias: RepositorioPreferencias;
let historico: RepositorioHistorico;
let autenticacion: Autenticacion;
const cookieSegura = process.env['NODE_ENV'] === 'production';
if (url) {
  const secreto = process.env['SESSION_SECRET'];
  if (!secreto || secreto.length < 32) {
    console.error('Falta SESSION_SECRET o es demasiado corto (mínimo 32 caracteres). Ver .env.example.');
    process.exit(1);
  }
  const pool = new Pool({ connectionString: url });
  // El esquema no se crea solo (`npm run migrar`): si faltan migraciones o no hay base de datos, se falla al arrancar
  // con un mensaje claro en vez de responder 500 en cada petición.
  try {
    const pendientes = await migracionesPendientes(pool, carpetaMigraciones());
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
  preferencias = crearRepositorioPreferenciasPostgres(pool);
  historico = crearRepositorioHistoricoPostgres(pool);
  autenticacion = {
    organizadores: crearRepositorioOrganizadoresPostgres(pool),
    almacenSesiones: crearAlmacenSesionesPostgres(pool),
    secreto,
    cookieSegura,
  };
  console.log('Repositorio: PostgreSQL (migraciones al día).');
} else {
  repositorio = crearRepositorioMemoria();
  preferencias = crearRepositorioPreferenciasMemoria();
  historico = crearRepositorioHistoricoMemoria(repositorio, preferencias);
  // Sin base de datos no hay cuentas: la zona de organizador queda inaccesible (401). No hay credenciales por defecto.
  autenticacion = {
    organizadores: crearRepositorioOrganizadoresMemoria(),
    almacenSesiones: new session.MemoryStore(),
    secreto: randomBytes(32).toString('hex'),
    cookieSegura,
  };
  console.warn('AVISO: sin DATABASE_URL se usa el repositorio EN MEMORIA y no hay cuentas de organizador: la zona de organizador responde 401.');
}

crearApp({ repositorio, preferencias, historico, autenticacion, proxiesDeConfianza, carpetaFrontend: carpetaDelFront }).listen(puerto, () => {
  console.log(`API escuchando en el puerto ${puerto}`);
});
