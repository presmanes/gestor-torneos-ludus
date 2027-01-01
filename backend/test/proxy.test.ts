import session from 'express-session';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearApp } from '../src/app';
import { crearOrganizador } from '../src/auth/crear-organizador';
import { crearRepositorioOrganizadoresMemoria } from '../src/auth/organizadores.repositorio';
import { crearRepositorioHistoricoMemoria } from '../src/historico/historico.repositorio';
import { crearRepositorioMemoria } from '../src/jugadores/jugadores.repositorio';
import { crearRepositorioPreferenciasMemoria } from '../src/preferencias/preferencias.repositorio';
import { leerProxiesDeConfianza } from '../src/proxy';
import { CONTRASENA, COSTE_TEST, USUARIO } from './ayuda-auth';

const abrir = async (opciones: { proxiesDeConfianza?: number; cookieSegura?: boolean; limitePublico?: { max: number; ventanaMs: number } }) => {
  const organizadores = crearRepositorioOrganizadoresMemoria();
  await crearOrganizador(organizadores, USUARIO, CONTRASENA, COSTE_TEST);
  const repositorio = crearRepositorioMemoria();
  const preferencias = crearRepositorioPreferenciasMemoria();
  return crearApp({
    repositorio,
    preferencias,
    historico: crearRepositorioHistoricoMemoria(repositorio, preferencias),
    autenticacion: { organizadores, almacenSesiones: new session.MemoryStore(), secreto: 'secreto-solo-para-tests', cookieSegura: opciones.cookieSegura ?? false },
    ...(opciones.limitePublico && { limitePublico: opciones.limitePublico }),
    ...(opciones.proxiesDeConfianza !== undefined && { proxiesDeConfianza: opciones.proxiesDeConfianza }),
  });
};

describe('leerProxiesDeConfianza (variable TRUST_PROXY)', () => {
  it.each([[undefined, 0], ['', 0], ['0', 0], ['1', 1], [' 2 ', 2]])('%j → %i', (valor, esperado) => {
    expect(leerProxiesDeConfianza(valor)).toBe(esperado);
  });

  it.each(['abc', '-1', '1.5', 'true', '1e2'])('%j se rechaza con un mensaje claro', valor => {
    expect(() => leerProxiesDeConfianza(valor)).toThrow(/TRUST_PROXY/);
  });
});

describe('trust proxy y límite por IP de la vista pública', () => {
  const URL = '/api/v1/publico/torneo';
  const limite = { max: 1, ventanaMs: 60_000 };

  it('por defecto se ignora X-Forwarded-For: dos «clientes» distintos comparten el contador', async () => {
    const app = await abrir({ limitePublico: limite });
    expect((await request(app).get(URL).set('X-Forwarded-For', '203.0.113.1')).status).toBe(200);
    expect((await request(app).get(URL).set('X-Forwarded-For', '203.0.113.2')).status).toBe(429);
  });

  it('con un proxy de confianza cada IP reenviada tiene su contador', async () => {
    const app = await abrir({ proxiesDeConfianza: 1, limitePublico: limite });
    expect((await request(app).get(URL).set('X-Forwarded-For', '203.0.113.1')).status).toBe(200);
    expect((await request(app).get(URL).set('X-Forwarded-For', '203.0.113.2')).status).toBe(200);
    expect((await request(app).get(URL).set('X-Forwarded-For', '203.0.113.1')).status).toBe(429);
  });
});

describe('trust proxy y cookie Secure detrás de un proxy HTTPS', () => {
  const entrar = (app: Awaited<ReturnType<typeof abrir>>) =>
    request(app).post('/api/v1/auth/login').set('X-Forwarded-Proto', 'https').send({ usuario: USUARIO, contrasena: CONTRASENA });

  it('sin trust proxy la conexión se ve como HTTP y no se envía la cookie de sesión', async () => {
    const r = await entrar(await abrir({ cookieSegura: true }));
    expect(r.headers['set-cookie']).toBeUndefined();
  });

  it('con trust proxy la cookie se envía con Secure, HttpOnly y SameSite=Lax', async () => {
    const r = await entrar(await abrir({ cookieSegura: true, proxiesDeConfianza: 1 }));
    const cookie = (r.headers['set-cookie'] as unknown as string[]).find(c => c.startsWith('sid='))!;
    expect(cookie).toMatch(/; Secure/);
    expect(cookie).toMatch(/; HttpOnly/);
    expect(cookie).toMatch(/; SameSite=Lax/);
  });
});
