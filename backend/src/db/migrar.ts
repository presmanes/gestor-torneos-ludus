import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Pool } from 'pg';

export interface Migracion {
  version: number;
  nombre: string;
  sql: string;
}

const NOMBRE_VALIDO = /^(\d{3})_[a-z0-9_]+\.sql$/;
/** Clave del bloqueo consultivo que serializa las ejecuciones simultáneas del runner. */
const CLAVE_BLOQUEO = 7_450_001;

/** Lee `NNN_nombre.sql` de una carpeta, ordenadas por versión. Un `.sql` con otro nombre o una versión repetida es un error. */
export function leerMigraciones(dir: string): Migracion[] {
  const migraciones: Migracion[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (!e.isFile() || !e.name.endsWith('.sql')) continue;
    const m = NOMBRE_VALIDO.exec(e.name);
    if (!m) throw new Error(`Nombre de migración no válido: ${e.name} (se espera NNN_nombre.sql en minúsculas).`);
    const version = Number(m[1]);
    const repetida = migraciones.find(x => x.version === version);
    if (repetida) throw new Error(`Versión ${m[1]} repetida: ${repetida.nombre} y ${e.name}.`);
    migraciones.push({ version, nombre: e.name, sql: readFileSync(join(dir, e.name), 'utf8') });
  }
  return migraciones.sort((a, b) => a.version - b.version);
}

/**
 * Aplica las migraciones pendientes, cada una en su propia transacción, y devuelve los nombres aplicados.
 * Si una falla, se deshace solo esa y se lanza el error; las anteriores quedan aplicadas.
 */
export async function migrar(pool: Pool, dir: string): Promise<string[]> {
  const migraciones = leerMigraciones(dir);
  const cliente = await pool.connect();
  const aplicadas: string[] = [];
  try {
    // El bloqueo va antes de crear la tabla: dos ejecuciones simultáneas no deben competir por ella.
    await cliente.query('SELECT pg_advisory_lock($1)', [CLAVE_BLOQUEO]);
    await cliente.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      version integer PRIMARY KEY, nombre text NOT NULL, aplicada_en timestamptz NOT NULL DEFAULT now())`);
    const hechas = new Set((await cliente.query<{ version: number }>('SELECT version FROM schema_migrations')).rows.map(r => r.version));
    for (const m of migraciones) {
      if (hechas.has(m.version)) continue;
      try {
        await cliente.query('BEGIN');
        await cliente.query(m.sql);
        await cliente.query('INSERT INTO schema_migrations (version, nombre) VALUES ($1, $2)', [m.version, m.nombre]);
        await cliente.query('COMMIT');
      } catch (e) {
        await cliente.query('ROLLBACK');
        throw new Error(`La migración ${m.nombre} falló: ${e instanceof Error ? e.message : String(e)}`, { cause: e });
      }
      aplicadas.push(m.nombre);
    }
    return aplicadas;
  } finally {
    await cliente.query('SELECT pg_advisory_unlock($1)', [CLAVE_BLOQUEO]).catch(() => undefined);
    cliente.release();
  }
}

/** Nombres de las migraciones del disco que aún no están aplicadas. Solo lee: no crea tablas ni aplica nada. */
export async function migracionesPendientes(pool: Pool, dir: string): Promise<string[]> {
  const existe = (await pool.query<{ t: string | null }>("SELECT to_regclass('schema_migrations') AS t")).rows[0]?.t != null;
  const hechas = existe
    ? new Set((await pool.query<{ version: number }>('SELECT version FROM schema_migrations')).rows.map(r => r.version))
    : new Set<number>();
  return leerMigraciones(dir).filter(m => !hechas.has(m.version)).map(m => m.nombre);
}
