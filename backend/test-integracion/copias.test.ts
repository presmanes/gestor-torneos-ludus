import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { urlTest } from './ayuda';

// Copia de seguridad y restauración contra el PostgreSQL local (`docker compose up -d`): los scripts ejecutan
// `pg_dump`/`pg_restore` dentro del contenedor, así que el contenedor tiene que estar arrancado.
const ejecutar = promisify(execFile);
const RAIZ = resolve(__dirname, '..');
const COPIA = join(RAIZ, 'scripts', 'copia-seguridad.mjs');
const RESTAURAR = join(RAIZ, 'scripts', 'restaurar-copia.mjs');

const correr = (script: string, args: string[], env: Record<string, string | undefined>) =>
  ejecutar(process.execPath, [script, ...args], { cwd: RAIZ, env: { ...process.env, DATABASE_URL: undefined, ...env } }).then(
    r => ({ code: 0, stdout: r.stdout, stderr: r.stderr }),
    (e: { code: number; stdout: string; stderr: string }) => ({ code: e.code, stdout: e.stdout, stderr: e.stderr }),
  );

const sufijo = randomUUID().replaceAll('-', '').slice(0, 12);
const ORIGEN = `copia_origen_${sufijo}`;
const DESTINO = `copia_destino_${sufijo}`;
const urlDe = (bd: string) => { const u = new URL(urlTest()); u.pathname = `/${bd}`; return u.toString(); };
let admin: Pool;
let carpeta: string;

const consultar = async (bd: string, sql: string) => {
  const p = new Pool({ connectionString: urlDe(bd), max: 1 });
  try { return (await p.query(sql)).rows; } finally { await p.end(); }
};

beforeAll(async () => {
  carpeta = mkdtempSync(join(tmpdir(), 'copias-'));
  admin = new Pool({ connectionString: urlTest(), max: 1 });
  await admin.query(`CREATE DATABASE ${ORIGEN}`);
  await admin.query(`CREATE DATABASE ${DESTINO}`);
  await consultar(ORIGEN, "CREATE TABLE jugador_prueba (nombre text); INSERT INTO jugador_prueba VALUES ('Ana Sintética'), ('Beto Sintético')");
}, 60_000);

afterAll(async () => {
  rmSync(carpeta, { recursive: true, force: true });
  await admin.query(`DROP DATABASE IF EXISTS ${ORIGEN} WITH (FORCE)`);
  await admin.query(`DROP DATABASE IF EXISTS ${DESTINO} WITH (FORCE)`);
  await admin.end();
});

describe('copia de seguridad', () => {
  it('sin DATABASE_URL falla con un mensaje claro y no crea nada', async () => {
    const r = await correr(COPIA, [carpeta], {});
    expect(r.code).toBe(1);
    expect(r.stderr).toMatch(/DATABASE_URL/);
    expect(readdirSync(carpeta)).toEqual([]);
  });

  it('crea gestor-AAAAMMDD-HHMMSS.dump (formato personalizado de pg_dump), informa y no imprime la URL ni la contraseña', async () => {
    const url = urlDe(ORIGEN);
    const r = await correr(COPIA, [carpeta], { DATABASE_URL: url });
    expect(r.code, r.stderr).toBe(0);
    const ficheros = readdirSync(carpeta);
    expect(ficheros).toHaveLength(1);
    expect(ficheros[0]).toMatch(/^gestor-\d{8}-\d{6}\.dump$/);
    expect(readFileSync(join(carpeta, ficheros[0]!)).subarray(0, 5).toString('latin1')).toBe('PGDMP');
    expect(r.stdout).toContain('Copia creada');
    const { password } = new URL(url);
    if (password) expect(r.stdout + r.stderr).not.toContain(`:${password}@`);
    expect(r.stdout + r.stderr).not.toContain(url);
  }, 60_000);

  it('si pg_dump falla (base de datos inexistente) sale con 1 y no deja un fichero a medias', async () => {
    const vacia = mkdtempSync(join(tmpdir(), 'copias-vacia-'));
    try {
      const r = await correr(COPIA, [vacia], { DATABASE_URL: urlDe(`no_existe_${sufijo}`) });
      expect(r.code).toBe(1);
      expect(readdirSync(vacia)).toEqual([]);
    } finally {
      rmSync(vacia, { recursive: true, force: true });
    }
  }, 60_000);
});

describe('restauración', () => {
  const copia = () => join(carpeta, readdirSync(carpeta).find(f => f.endsWith('.dump'))!);

  it('rechaza una base de datos que ya tiene tablas y no la modifica', async () => {
    const r = await correr(RESTAURAR, [copia()], { DATABASE_URL: urlDe(ORIGEN) });
    expect(r.code).toBe(1);
    expect(r.stderr).toMatch(/no está vacía/);
    expect(await consultar(ORIGEN, 'SELECT count(*)::int AS n FROM jugador_prueba')).toEqual([{ n: 2 }]);
  }, 60_000);

  it('rechaza un fichero que no existe', async () => {
    const r = await correr(RESTAURAR, [join(carpeta, 'no-existe.dump')], { DATABASE_URL: urlDe(DESTINO) });
    expect(r.code).toBe(1);
    expect(r.stderr).toMatch(/no existe/);
    expect(existsSync(join(carpeta, 'no-existe.dump'))).toBe(false);
  }, 60_000);

  it('restaura la copia sobre una base de datos vacía: vuelven los datos', async () => {
    const r = await correr(RESTAURAR, [copia()], { DATABASE_URL: urlDe(DESTINO) });
    expect(r.code, r.stderr).toBe(0);
    expect(r.stdout).toContain('Restauración completada');
    expect(await consultar(DESTINO, 'SELECT nombre FROM jugador_prueba ORDER BY nombre')).toEqual([{ nombre: 'Ana Sintética' }, { nombre: 'Beto Sintético' }]);
  }, 60_000);
});
