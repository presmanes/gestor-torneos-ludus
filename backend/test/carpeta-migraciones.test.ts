import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { carpetaMigraciones } from '../src/db/carpeta-migraciones';

describe('carpetaMigraciones', () => {
  const original = process.env['MIGRACIONES_DIR'];
  afterEach(() => {
    if (original === undefined) delete process.env['MIGRACIONES_DIR'];
    else process.env['MIGRACIONES_DIR'] = original;
  });

  it('por defecto es ../db/migrations respecto al directorio de trabajo (backend/) y existe en el repo', () => {
    delete process.env['MIGRACIONES_DIR'];
    const carpeta = carpetaMigraciones();
    expect(carpeta).toBe(resolve(process.cwd(), '..', 'db', 'migrations'));
    expect(existsSync(resolve(carpeta, '001_esquema_inicial.sql'))).toBe(true);
  });

  it('MIGRACIONES_DIR la sustituye (despliegues con otra estructura de carpetas)', () => {
    process.env['MIGRACIONES_DIR'] = '/app/db/migrations';
    expect(carpetaMigraciones()).toBe(resolve('/app/db/migrations'));
  });

  it('una MIGRACIONES_DIR vacía se ignora', () => {
    process.env['MIGRACIONES_DIR'] = '  ';
    expect(carpetaMigraciones()).toBe(resolve(process.cwd(), '..', 'db', 'migrations'));
  });
});
