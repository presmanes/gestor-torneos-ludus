import { Pool } from 'pg';
import { carpetaMigraciones } from './carpeta-migraciones';
import { migrar } from './migrar';

const url = process.env['DATABASE_URL'];
if (!url) {
  console.error('Falta DATABASE_URL (ver .env.example).');
  process.exit(1);
}

const pool = new Pool({ connectionString: url });
try {
  const aplicadas = await migrar(pool, carpetaMigraciones());
  console.log(aplicadas.length ? `Migraciones aplicadas: ${aplicadas.join(', ')}` : 'No hay migraciones pendientes.');
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
} finally {
  await pool.end();
}
