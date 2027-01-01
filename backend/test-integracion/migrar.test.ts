import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { migracionesPendientes, migrar } from '../src/db/migrar';
import { conEsquemaAislado } from './ayuda';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'migrar-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });
const fichero = (nombre: string, sql: string) => writeFileSync(join(dir, nombre), sql);

describe('migrar', () => {
  it('aplica las migraciones en orden de versión y lo registra en schema_migrations', () =>
    conEsquemaAislado(async pool => {
      fichero('002_b.sql', 'CREATE TABLE b (x int REFERENCES a(x));');
      fichero('001_a.sql', 'CREATE TABLE a (x int PRIMARY KEY);');
      expect(await migrar(pool, dir)).toEqual(['001_a.sql', '002_b.sql']);
      const r = await pool.query('SELECT version, nombre FROM schema_migrations ORDER BY version');
      expect(r.rows).toEqual([{ version: 1, nombre: '001_a.sql' }, { version: 2, nombre: '002_b.sql' }]);
    }));

  it('es idempotente: una segunda ejecución no aplica nada', () =>
    conEsquemaAislado(async pool => {
      fichero('001_a.sql', 'CREATE TABLE a (x int);');
      await migrar(pool, dir);
      expect(await migrar(pool, dir)).toEqual([]);
    }));

  it('aplica solo las nuevas cuando se añade una migración', () =>
    conEsquemaAislado(async pool => {
      fichero('001_a.sql', 'CREATE TABLE a (x int);');
      await migrar(pool, dir);
      fichero('002_b.sql', 'CREATE TABLE b (x int);');
      expect(await migrar(pool, dir)).toEqual(['002_b.sql']);
    }));

  it('si un fichero falla, deshace ese fichero, no lo registra y deja intactos los anteriores', () =>
    conEsquemaAislado(async pool => {
      fichero('001_a.sql', 'CREATE TABLE a (x int);');
      fichero('002_mala.sql', 'CREATE TABLE b (x int); SELECT columna_que_no_existe FROM a;');
      await expect(migrar(pool, dir)).rejects.toThrow(/002_mala\.sql/);
      expect((await pool.query('SELECT version FROM schema_migrations')).rows).toEqual([{ version: 1 }]);
      expect((await pool.query("SELECT to_regclass('b') AS b, to_regclass('a') AS a")).rows[0]).toEqual({ b: null, a: 'a' });
    }));

  it('dos ejecuciones simultáneas aplican cada migración una sola vez', () =>
    conEsquemaAislado(async pool => {
      fichero('001_a.sql', 'CREATE TABLE a (x int);');
      fichero('002_b.sql', 'CREATE TABLE b (x int);');
      const [r1, r2] = await Promise.all([migrar(pool, dir), migrar(pool, dir)]);
      expect([...r1, ...r2].sort()).toEqual(['001_a.sql', '002_b.sql']);
      expect((await pool.query('SELECT count(*)::int AS n FROM schema_migrations')).rows[0]).toEqual({ n: 2 });
    }));
});

describe('migracionesPendientes', () => {
  it('sin tabla schema_migrations devuelve todas y no la crea', () =>
    conEsquemaAislado(async pool => {
      fichero('001_a.sql', 'CREATE TABLE a (x int);');
      fichero('002_b.sql', 'CREATE TABLE b (x int);');
      expect(await migracionesPendientes(pool, dir)).toEqual(['001_a.sql', '002_b.sql']);
      expect((await pool.query("SELECT to_regclass('schema_migrations') AS t")).rows[0]).toEqual({ t: null });
    }));

  it('tras migrar no queda ninguna', () =>
    conEsquemaAislado(async pool => {
      fichero('001_a.sql', 'CREATE TABLE a (x int);');
      await migrar(pool, dir);
      expect(await migracionesPendientes(pool, dir)).toEqual([]);
    }));

  it('con un fichero nuevo devuelve solo ese, sin aplicarlo', () =>
    conEsquemaAislado(async pool => {
      fichero('001_a.sql', 'CREATE TABLE a (x int);');
      await migrar(pool, dir);
      fichero('002_b.sql', 'CREATE TABLE b (x int);');
      expect(await migracionesPendientes(pool, dir)).toEqual(['002_b.sql']);
      expect((await pool.query("SELECT to_regclass('b') AS t")).rows[0]).toEqual({ t: null });
    }));

  it('una base con migraciones que el código no conoce no cuenta como pendiente', () =>
    conEsquemaAislado(async pool => {
      fichero('001_a.sql', 'CREATE TABLE a (x int);');
      fichero('002_b.sql', 'CREATE TABLE b (x int);');
      await migrar(pool, dir);
      rmSync(join(dir, '002_b.sql'));
      expect(await migracionesPendientes(pool, dir)).toEqual([]);
    }));
});
