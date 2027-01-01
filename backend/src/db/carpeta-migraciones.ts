import { resolve } from 'node:path';

/**
 * Carpeta de las migraciones `.sql`. Por defecto `../db/migrations` respecto al directorio de trabajo (`backend/`),
 * igual en desarrollo (`tsx`) y en producción (`dist/`); `MIGRACIONES_DIR` la sustituye si el despliegue usa otra estructura.
 */
export function carpetaMigraciones(): string {
  const indicada = (process.env['MIGRACIONES_DIR'] ?? '').trim();
  return indicada !== '' ? resolve(indicada) : resolve(process.cwd(), '..', 'db', 'migrations');
}
