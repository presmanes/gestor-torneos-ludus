import { execFile, spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { resolve } from 'node:path';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vitest';

const ejecutar = promisify(execFile);
const RAIZ = resolve(__dirname, '..');
const DIST = resolve(RAIZ, 'dist');

const puertoLibre = () => new Promise<number>((ok, ko) => {
  const s = createServer();
  s.once('error', ko);
  s.listen(0, () => { const { port } = s.address() as { port: number }; s.close(() => ok(port)); });
});

const esperarSalud = async (puerto: number) => {
  for (let i = 0; i < 50; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${puerto}/api/v1/salud`);
      if (r.ok) return r;
    } catch { /* aún no escucha */ }
    await new Promise(r => setTimeout(r, 100));
  }
  throw new Error('El servidor compilado no respondió a /api/v1/salud');
};

describe('build de producción (dist/)', () => {
  it('genera el servidor y los dos comandos con el motor incluido y sin alias sin resolver', async () => {
    await ejecutar(process.execPath, [resolve(RAIZ, 'scripts', 'build.mjs')], { cwd: RAIZ });
    for (const f of ['server.js', 'migrar-cli.js', 'crear-organizador-cli.js']) expect(existsSync(resolve(DIST, f)), f).toBe(true);
    const servidor = readFileSync(resolve(DIST, 'server.js'), 'utf8');
    expect(servidor).not.toContain('@gestor-torneos/engine');
    expect(servidor).not.toMatch(/from\s+["'][^"']*packages\/engine/);
  }, 60_000);

  it('arranca con node dist/server.js: /salud responde ok y la zona de organizador sin cuentas da 401', async () => {
    const puerto = await puertoLibre();
    const { DATABASE_URL: _u, SESSION_SECRET: _s, ...entorno } = process.env;
    const hijo = spawn(process.execPath, [resolve(DIST, 'server.js')], { cwd: RAIZ, env: { ...entorno, PORT: String(puerto) }, stdio: 'ignore' });
    try {
      const salud = await esperarSalud(puerto);
      expect(await salud.json()).toEqual({ estado: 'ok' });
      expect((await fetch(`http://127.0.0.1:${puerto}/api/v1/jugadores`)).status).toBe(401);
    } finally {
      hijo.kill();
    }
  }, 30_000);

  it('migrar-cli.js compilado se ejecuta y, sin DATABASE_URL, falla con un mensaje claro', async () => {
    const { DATABASE_URL: _u, ...entorno } = process.env;
    const r = await ejecutar(process.execPath, [resolve(DIST, 'migrar-cli.js')], { cwd: RAIZ, env: entorno }).then(
      () => ({ code: 0, stderr: '' }),
      (e: { code: number; stderr: string }) => ({ code: e.code, stderr: e.stderr }),
    );
    expect(r.code).toBe(1);
    expect(r.stderr).toMatch(/DATABASE_URL/);
  }, 30_000);

  it('con TRUST_PROXY inválido sale con código 1 y un mensaje claro', async () => {
    const { DATABASE_URL: _u, ...entorno } = process.env;
    const r = await ejecutar(process.execPath, [resolve(DIST, 'server.js')], { cwd: RAIZ, env: { ...entorno, TRUST_PROXY: 'muchos' } }).then(
      () => ({ code: 0, stderr: '' }),
      (e: { code: number; stderr: string }) => ({ code: e.code, stderr: e.stderr }),
    );
    expect(r.code).toBe(1);
    expect(r.stderr).toMatch(/TRUST_PROXY/);
  }, 30_000);
});
