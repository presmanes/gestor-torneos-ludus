import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { leerMigraciones } from '../src/db/migrar';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'migraciones-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });
const fichero = (nombre: string, sql = 'SELECT 1;') => writeFileSync(join(dir, nombre), sql);

describe('leerMigraciones (sin base de datos)', () => {
  it('devuelve los ficheros .sql ordenados por versión numérica', () => {
    fichero('010_diez.sql'); fichero('002_dos.sql', 'SELECT 2;'); fichero('001_uno.sql');
    expect(leerMigraciones(dir).map(m => [m.version, m.nombre])).toEqual([[1, '001_uno.sql'], [2, '002_dos.sql'], [10, '010_diez.sql']]);
    expect(leerMigraciones(dir)[1]?.sql).toBe('SELECT 2;');
  });

  it('ignora lo que no es .sql (README, carpetas)', () => {
    fichero('001_uno.sql'); fichero('LEEME.md', '# nada'); mkdirSync(join(dir, 'subcarpeta'));
    expect(leerMigraciones(dir).map(m => m.nombre)).toEqual(['001_uno.sql']);
  });

  it('rechaza un nombre .sql que no sigue NNN_nombre.sql', () => {
    fichero('uno.sql');
    expect(() => leerMigraciones(dir)).toThrow(/uno\.sql/);
  });

  it('rechaza dos ficheros con la misma versión', () => {
    fichero('001_a.sql'); fichero('001_b.sql');
    expect(() => leerMigraciones(dir)).toThrow(/001/);
  });

  it('una carpeta vacía no tiene migraciones', () => {
    expect(leerMigraciones(dir)).toEqual([]);
  });
});
