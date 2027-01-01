import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { carpetaFrontend } from '../src/frontend-estatico';

describe('carpetaFrontend (FRONTEND_DIR / NODE_ENV)', () => {
  const guardado = { dir: process.env['FRONTEND_DIR'], env: process.env['NODE_ENV'] };
  let base: string;
  beforeEach(() => {
    base = mkdtempSync(join(tmpdir(), 'carpeta-front-'));
    delete process.env['FRONTEND_DIR'];
    delete process.env['NODE_ENV'];
  });
  afterEach(() => {
    rmSync(base, { recursive: true, force: true });
    for (const [k, v] of [['FRONTEND_DIR', guardado.dir], ['NODE_ENV', guardado.env]] as const) {
      if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
  });
  const conIndex = (dir: string) => { mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, 'index.html'), '<title>x</title>'); return dir; };

  it('sin variables no se sirve el front (desarrollo: lo sirve ng serve)', () => {
    expect(carpetaFrontend()).toBeUndefined();
  });

  it('FRONTEND_DIR con un index.html válido se usa, en cualquier entorno', () => {
    process.env['FRONTEND_DIR'] = conIndex(join(base, 'web'));
    expect(carpetaFrontend()).toBe(resolve(base, 'web'));
  });

  it('FRONTEND_DIR sin index.html es un error claro (no arrancar sirviendo nada)', () => {
    process.env['FRONTEND_DIR'] = join(base, 'vacia');
    expect(() => carpetaFrontend()).toThrow(/FRONTEND_DIR/);
  });

  it('en producción, sin FRONTEND_DIR, busca ../frontend/dist/frontend/browser respecto a backend/ y, si falta, lo dice', () => {
    process.env['NODE_ENV'] = 'production';
    const previo = process.cwd();
    mkdirSync(join(base, 'backend'), { recursive: true });
    process.chdir(join(base, 'backend'));
    try {
      expect(() => carpetaFrontend()).toThrow(/index\.html/);
    } finally {
      process.chdir(previo);
    }
  });

  it('en producción el valor por defecto es ../frontend/dist/frontend/browser respecto al directorio de trabajo', () => {
    process.env['NODE_ENV'] = 'production';
    const previo = process.cwd();
    const raiz = join(base, 'repo');
    conIndex(join(raiz, 'frontend', 'dist', 'frontend', 'browser'));
    mkdirSync(join(raiz, 'backend'), { recursive: true });
    process.chdir(join(raiz, 'backend'));
    try {
      expect(carpetaFrontend()).toBe(resolve(raiz, 'frontend', 'dist', 'frontend', 'browser'));
    } finally {
      process.chdir(previo);
    }
  });
});
