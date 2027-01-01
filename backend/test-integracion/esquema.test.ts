import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { Pool } from 'pg';
import { migrar } from '../src/db/migrar';
import { conEsquemaAislado } from './ayuda';

const MIGRACIONES = fileURLToPath(new URL('../../db/migrations', import.meta.url));
const conEsquema = (fn: (pool: Pool) => Promise<void>) => conEsquemaAislado(async pool => { await migrar(pool, MIGRACIONES); await fn(pool); });
const codigo = (p: Promise<unknown>) => p.then(() => 'ok', (e: { code?: string }) => e.code);

describe('001_esquema_inicial', () => {
  it('crea las tablas torneo, participante y ronda', () =>
    conEsquema(async pool => {
      const r = await pool.query("SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema() ORDER BY table_name");
      expect(r.rows.map(x => x.table_name)).toEqual(expect.arrayContaining(['participante', 'ronda', 'schema_migrations', 'torneo']));
    }));

  it('solo puede haber un torneo activo', () =>
    conEsquema(async pool => {
      await pool.query('INSERT INTO torneo (activo) VALUES (true)');
      expect(await codigo(pool.query('INSERT INTO torneo (activo) VALUES (true)'))).toBe('23505');
      expect(await codigo(pool.query('INSERT INTO torneo (activo) VALUES (false)'))).toBe('ok');
    }));

  it('el nombre normalizado es único dentro de un torneo pero puede repetirse en otro', () =>
    conEsquema(async pool => {
      const t1 = (await pool.query('INSERT INTO torneo (activo) VALUES (false) RETURNING id')).rows[0].id;
      const t2 = (await pool.query('INSERT INTO torneo (activo) VALUES (false) RETURNING id')).rows[0].id;
      const ins = (t: number, id: string) => pool.query(
        "INSERT INTO participante (torneo_id, id, orden, nombre, nombre_norm) VALUES ($1, $2, 1, 'Ana', 'ana')", [t, id]);
      await ins(t1, 'p1');
      expect(await codigo(ins(t1, 'p2'))).toBe('23505');
      expect(await codigo(ins(t2, 'p1'))).toBe('ok');
    }));

  it('el número de ronda debe estar entre 1 y 15', () =>
    conEsquema(async pool => {
      const t = (await pool.query('INSERT INTO torneo (activo) VALUES (true) RETURNING id')).rows[0].id;
      const ronda = (n: number) => pool.query("INSERT INTO ronda (torneo_id, numero, datos) VALUES ($1, $2, '{}')", [t, n]);
      expect(await codigo(ronda(0))).toBe('23514');
      expect(await codigo(ronda(16))).toBe('23514');
      expect(await codigo(ronda(1))).toBe('ok');
      expect(await codigo(ronda(15))).toBe('ok');
    }));

  it('borrar un torneo borra sus participantes y rondas', () =>
    conEsquema(async pool => {
      const t = (await pool.query('INSERT INTO torneo (activo) VALUES (true) RETURNING id')).rows[0].id;
      await pool.query("INSERT INTO participante (torneo_id, id, orden, nombre, nombre_norm) VALUES ($1, 'p1', 1, 'Ana', 'ana')", [t]);
      await pool.query("INSERT INTO ronda (torneo_id, numero, datos) VALUES ($1, 1, '{}')", [t]);
      await pool.query('DELETE FROM torneo WHERE id = $1', [t]);
      expect((await pool.query('SELECT count(*)::int AS n FROM participante')).rows[0]).toEqual({ n: 0 });
      expect((await pool.query('SELECT count(*)::int AS n FROM ronda')).rows[0]).toEqual({ n: 0 });
    }));
});

describe('002_autenticacion', () => {
  it('crea las tablas organizador y sesion', () =>
    conEsquema(async pool => {
      const r = await pool.query("SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema()");
      expect(r.rows.map(x => x.table_name)).toEqual(expect.arrayContaining(['organizador', 'sesion']));
    }));

  it('el usuario del organizador es único', () =>
    conEsquema(async pool => {
      const ins = () => pool.query("INSERT INTO organizador (usuario, hash) VALUES ('ana', 'h')");
      expect(await codigo(ins())).toBe('ok');
      expect(await codigo(ins())).toBe('23505');
    }));

  it('el usuario debe estar en minúsculas y no vacío (CHECK)', () =>
    conEsquema(async pool => {
      expect(await codigo(pool.query("INSERT INTO organizador (usuario, hash) VALUES ('Ana', 'h')"))).toBe('23514');
      expect(await codigo(pool.query("INSERT INTO organizador (usuario, hash) VALUES ('', 'h')"))).toBe('23514');
    }));
});

describe('003_preferencias', () => {
  it('un torneo nuevo nace con los valores por defecto (sin fecha, ajustes y hoja vacíos, sin clubes exentos)', () =>
    conEsquema(async pool => {
      await pool.query('INSERT INTO torneo (activo) VALUES (true)');
      const r = await pool.query("SELECT to_char(fecha, 'YYYY-MM-DD') AS fecha, ajustes, clubes_exentos, hoja FROM torneo");
      expect(r.rows[0]).toEqual({ fecha: null, ajustes: {}, clubes_exentos: [], hoja: {} });
    }));

  it('guarda la fecha como fecha real (rechaza una que no existe)', () =>
    conEsquema(async pool => {
      expect(await codigo(pool.query("INSERT INTO torneo (activo, fecha) VALUES (false, '2027-03-06')"))).toBe('ok');
      expect(await codigo(pool.query("INSERT INTO torneo (activo, fecha) VALUES (false, '2027-02-30')"))).toBe('22008');
    }));
});
