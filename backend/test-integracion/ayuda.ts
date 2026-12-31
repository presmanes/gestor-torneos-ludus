import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';

/** Falla con un mensaje claro si no hay base de datos de test: estos tests nunca se omiten en silencio. */
export function urlTest(): string {
  const url = process.env['DATABASE_URL_TEST'];
  if (!url) throw new Error('Falta DATABASE_URL_TEST (ver .env.example y `docker compose up -d`). Los tests de integración no se omiten.');
  return url;
}

/**
 * Ejecuta `fn` con un pool cuyo `search_path` apunta a un esquema recién creado y lo borra al terminar: los tests no
 * se pisan entre sí ni dejan basura en la base de datos.
 */
export async function conEsquemaAislado<T>(fn: (pool: Pool) => Promise<T>): Promise<T> {
  const esquema = `t_${randomUUID().replaceAll('-', '')}`;
  const admin = new Pool({ connectionString: urlTest(), max: 1 });
  await admin.query(`CREATE SCHEMA ${esquema}`);
  const pool = new Pool({ connectionString: urlTest(), options: `-c search_path=${esquema}`, max: 4 });
  try {
    return await fn(pool);
  } finally {
    await pool.end();
    await admin.query(`DROP SCHEMA ${esquema} CASCADE`);
    await admin.end();
  }
}

/** Como `conEsquemaAislado`, pero con las migraciones del proyecto ya aplicadas. */
export async function conEsquemaMigrado<T>(fn: (pool: Pool) => Promise<T>): Promise<T> {
  const { fileURLToPath } = await import('node:url');
  const { migrar } = await import('../src/db/migrar');
  const dir = fileURLToPath(new URL('../../db/migrations', import.meta.url));
  return conEsquemaAislado(async pool => { await migrar(pool, dir); return fn(pool); });
}
