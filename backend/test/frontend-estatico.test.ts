import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import session from 'express-session';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearApp } from '../src/app';
import { crearRepositorioOrganizadoresMemoria } from '../src/auth/organizadores.repositorio';
import { crearRepositorioHistoricoMemoria } from '../src/historico/historico.repositorio';
import { crearRepositorioMemoria } from '../src/jugadores/jugadores.repositorio';
import { crearRepositorioPreferenciasMemoria } from '../src/preferencias/preferencias.repositorio';

const INDEX = '<!doctype html><title>Gestor de prueba</title><app-root></app-root>';
let carpeta: string;
let secretoFuera: string;

beforeAll(() => {
  const base = mkdtempSync(join(tmpdir(), 'front-estatico-'));
  carpeta = join(base, 'browser');
  mkdirSync(carpeta);
  writeFileSync(join(carpeta, 'index.html'), INDEX);
  writeFileSync(join(carpeta, 'main-WFMISRCU.js'), 'console.log("principal");');
  writeFileSync(join(carpeta, 'styles-UX663BW7.css'), 'body{margin:0}');
  writeFileSync(join(carpeta, 'favicon.ico'), 'icono');
  writeFileSync(join(carpeta, '.oculto'), 'dato-que-no-se-sirve');
  secretoFuera = join(base, 'secreto.json');
  writeFileSync(secretoFuera, '{"clave":"no-debe-salir"}');
});
afterAll(() => rmSync(join(carpeta, '..'), { recursive: true, force: true }));

const abrir = (carpetaFrontend?: string) => {
  const repositorio = crearRepositorioMemoria();
  const preferencias = crearRepositorioPreferenciasMemoria();
  return crearApp({
    repositorio,
    preferencias,
    historico: crearRepositorioHistoricoMemoria(repositorio, preferencias),
    autenticacion: { organizadores: crearRepositorioOrganizadoresMemoria(), almacenSesiones: new session.MemoryStore(), secreto: 'secreto-solo-para-tests', cookieSegura: false },
    ...(carpetaFrontend && { carpetaFrontend }),
  });
};

describe('el backend sirve la aplicación Angular (mismo origen)', () => {
  it('/ devuelve index.html y que no se guarde sin revalidar', async () => {
    const r = await request(abrir(carpeta)).get('/');
    expect([r.status, r.type, r.text]).toEqual([200, 'text/html', INDEX]);
    expect(r.headers['cache-control']).toBe('no-cache');
  });

  it('una ruta de Angular (/org/jugadores) recibe index.html para que la resuelva el router', async () => {
    const r = await request(abrir(carpeta)).get('/org/jugadores').set('Accept', 'text/html');
    expect([r.status, r.text]).toEqual([200, INDEX]);
  });

  it('los ficheros con hash (js, css) se guardan un año como inmutables', async () => {
    const app = abrir(carpeta);
    for (const [ruta, tipo] of [['/main-WFMISRCU.js', 'text/javascript'], ['/styles-UX663BW7.css', 'text/css']] as const) {
      const r = await request(app).get(ruta);
      expect([r.status, r.type]).toEqual([200, tipo]);
      expect(r.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    }
  });

  it('los demás ficheros (favicon) se revalidan', async () => {
    const r = await request(abrir(carpeta)).get('/favicon.ico');
    expect([r.status, r.headers['cache-control']]).toEqual([200, 'no-cache']);
  });

  it('la API no cambia: /api/v1/salud responde ok y un /api/... desconocido sigue dando el 404 JSON', async () => {
    const app = abrir(carpeta);
    expect((await request(app).get('/api/v1/salud')).body).toEqual({ estado: 'ok' });
    const r = await request(app).get('/api/v1/no-existe').set('Accept', 'text/html');
    expect([r.status, r.body.error.codigo]).toEqual([404, 'NO_ENCONTRADO']);
  });

  it('un fichero con extensión que no existe da 404 y no el index.html', async () => {
    const r = await request(abrir(carpeta)).get('/chunk-inexistente.js');
    expect(r.status).toBe(404);
    expect(r.text).not.toContain('app-root');
  });

  it('solo GET recibe el index.html: un POST a una ruta de Angular da 404', async () => {
    expect((await request(abrir(carpeta)).post('/org/jugadores').send({})).status).toBe(404);
  });

  it('no sirve ficheros ocultos ni sale de la carpeta (../)', async () => {
    const app = abrir(carpeta);
    const oculto = await request(app).get('/.oculto');
    expect(oculto.text).not.toContain('dato-que-no-se-sirve');
    const fuera = await request(app).get('/..%2fsecreto.json');
    expect(fuera.text).not.toContain('no-debe-salir');
    expect(fuera.status).not.toBe(200);
  });

  it('sin carpeta del front (desarrollo) no se sirve nada: / da el 404 JSON de siempre', async () => {
    const r = await request(abrir()).get('/');
    expect([r.status, r.body.error.codigo]).toEqual([404, 'NO_ENCONTRADO']);
  });
});
