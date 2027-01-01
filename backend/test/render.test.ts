import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const RAIZ = resolve(__dirname, '..', '..');
const YAML = existsSync(resolve(RAIZ, 'render.yaml')) ? readFileSync(resolve(RAIZ, 'render.yaml'), 'utf8') : '';
const valor = (clave: string) => new RegExp(`^\\s*(?:-\\s+)?${clave}:\\s*(.+?)\\s*$`, 'm').exec(YAML)?.[1]?.replace(/^['"]|['"]$/g, '');
const scripts = (carpeta: string): Record<string, string> => JSON.parse(readFileSync(resolve(RAIZ, carpeta, 'package.json'), 'utf8')).scripts;

describe('render.yaml (Blueprint de Render, Node nativo, sin Docker)', () => {
  it('existe y declara un servicio web Node y una base de datos PostgreSQL', () => {
    expect(YAML).not.toBe('');
    expect(valor('type')).toBe('web');
    expect(valor('runtime')).toBe('node');
    expect(YAML).toMatch(/^databases:/m);
  });

  it('cada `npm run X --prefix Y` de los comandos existe como script en Y/package.json', () => {
    const usos = [...YAML.matchAll(/npm (?:run )?([\w:-]+) --prefix (\w+)/g)].filter(m => m[1] !== 'ci');
    expect(usos.length).toBeGreaterThanOrEqual(4);
    for (const [, script, carpeta] of usos) expect(scripts(carpeta!)[script!], `${carpeta}: ${script}`).toBeDefined();
  });

  it('el build instala también las dependencias de desarrollo (con NODE_ENV=production se omitirían y fallaría tsc/esbuild/ng)', () => {
    const instalaciones = [...YAML.matchAll(/npm ci [^&\n]*/g)].map(m => m[0]);
    expect(instalaciones).toHaveLength(2);
    for (const i of instalaciones) expect(i).toContain('--include=dev');
  });

  it('las migraciones se aplican al arrancar (con el script compilado, sin tsx ni .env) y antes de `npm start`', () => {
    const arranque = valor('startCommand')!;
    expect(arranque).toMatch(/migrar:produccion --prefix backend && npm start --prefix backend/);
    expect(scripts('backend')['migrar:produccion']).toMatch(/dist\/migrar-cli\.js/);
  });

  it('variables de entorno: Node 24.16.0, producción, un proxy de confianza, secreto generado y URL de la base de datos enlazada', () => {
    expect(YAML).toMatch(/key: NODE_VERSION\s+value: 24\.16\.0/);
    expect(YAML).toMatch(/key: NODE_ENV\s+value: production/);
    expect(YAML).toMatch(/key: TRUST_PROXY\s+value: '?1'?/);
    expect(YAML).toMatch(/key: SESSION_SECRET\s+generateValue: true/);
    expect(YAML).toMatch(/key: DATABASE_URL\s+fromDatabase:\s+name: [\w-]+\s+property: connectionString/);
  });

  it('salud, despliegue manual y ningún secreto escrito en el fichero', () => {
    expect(valor('healthCheckPath')).toBe('/api/v1/salud');
    expect(valor('autoDeployTrigger')).toBe('off');
    expect(YAML).not.toMatch(/postgres(ql)?:\/\//);
    expect(YAML).not.toMatch(/password/i);
  });
});
