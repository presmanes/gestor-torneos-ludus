import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { crearRepositorioOrganizadoresMemoria } from '../src/auth/organizadores.repositorio';
import { CONTRASENA, USUARIO, agenteAutenticado, crearAppDePrueba } from './ayuda-auth';

const login = (app: Parameters<typeof request>[0], usuario: unknown, contrasena: unknown) =>
  request(app).post('/api/v1/auth/login').send({ usuario, contrasena });
const CREDENCIALES = { error: { codigo: 'CREDENCIALES', mensaje: 'Usuario o contraseña incorrectos.' } };

describe('POST /api/v1/auth/login', () => {
  it('con credenciales correctas responde 200 con el usuario y una cookie de sesión HttpOnly y SameSite=Lax', async () => {
    const r = await login(await crearAppDePrueba(), USUARIO, CONTRASENA);
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ usuario: USUARIO });
    const cookie = (r.headers['set-cookie'] as unknown as string[]).find(c => c.startsWith('sid='))!;
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Path=\//i);
    expect(cookie).not.toMatch(/Secure/i);
  });

  it('el usuario no distingue mayúsculas ni espacios alrededor', async () => {
    expect((await login(await crearAppDePrueba(), '  ORGANIZADOR ', CONTRASENA)).status).toBe(200);
  });

  it('usuario inexistente y contraseña errónea dan exactamente el mismo 401', async () => {
    const app = await crearAppDePrueba();
    const malUsuario = await login(app, 'no-existe', CONTRASENA);
    const malClave = await login(app, USUARIO, 'clave-equivocada');
    expect([malUsuario.status, malClave.status]).toEqual([401, 401]);
    expect(malUsuario.body).toEqual(CREDENCIALES);
    expect(malClave.body).toEqual(CREDENCIALES);
    expect(malUsuario.headers['set-cookie']).toBeUndefined();
  });

  it('un cuerpo con campos que faltan o de tipo erróneo da 400 VALIDACION', async () => {
    const app = await crearAppDePrueba();
    for (const [u, c] of [[USUARIO, undefined], [undefined, CONTRASENA], [5, CONTRASENA], [USUARIO, 123]]) {
      const r = await login(app, u, c);
      expect([r.status, r.body.error.codigo]).toEqual([400, 'VALIDACION']);
    }
  });

  it('tras superar el límite de intentos fallidos responde 429 DEMASIADOS_INTENTOS', async () => {
    const app = await crearAppDePrueba({ limiteLogin: { max: 3, ventanaMs: 60_000 } });
    for (let i = 0; i < 3; i++) expect((await login(app, USUARIO, 'mal')).status).toBe(401);
    const r = await login(app, USUARIO, 'mal');
    expect([r.status, r.body.error.codigo]).toEqual([429, 'DEMASIADOS_INTENTOS']);
    expect(typeof r.body.error.mensaje).toBe('string');
  });

  it('los inicios de sesión correctos no cuentan para el límite', async () => {
    const app = await crearAppDePrueba({ limiteLogin: { max: 2, ventanaMs: 60_000 } });
    for (let i = 0; i < 5; i++) expect((await login(app, USUARIO, CONTRASENA)).status).toBe(200);
  });
});

describe('sesión: GET /auth/sesion y POST /auth/logout', () => {
  it('sin cookie: 401 NO_AUTENTICADO', async () => {
    const r = await request(await crearAppDePrueba()).get('/api/v1/auth/sesion');
    expect([r.status, r.body.error.codigo]).toEqual([401, 'NO_AUTENTICADO']);
  });

  it('con la cookie del login: 200 con el usuario', async () => {
    const agente = await agenteAutenticado();
    const r = await agente.get('/api/v1/auth/sesion');
    expect([r.status, r.body]).toEqual([200, { usuario: USUARIO }]);
  });

  it('logout responde 204 y la cookie anterior deja de valer', async () => {
    const app = await crearAppDePrueba();
    const entrada = await login(app, USUARIO, CONTRASENA);
    const cookie = (entrada.headers['set-cookie'] as unknown as string[]).map(c => c.split(';')[0]!).join('; ');
    expect((await request(app).get('/api/v1/auth/sesion').set('Cookie', cookie)).status).toBe(200);
    expect((await request(app).post('/api/v1/auth/logout').set('Cookie', cookie)).status).toBe(204);
    expect((await request(app).get('/api/v1/auth/sesion').set('Cookie', cookie)).status).toBe(401);
  });

  it('logout sin sesión también responde 204 (idempotente)', async () => {
    expect((await request(await crearAppDePrueba()).post('/api/v1/auth/logout')).status).toBe(204);
  });

  it('si la cuenta desaparece del repositorio, su sesión deja de valer', async () => {
    const organizadores = crearRepositorioOrganizadoresMemoria();
    const agente = await agenteAutenticado({ organizadores });
    await organizadores.eliminar(USUARIO);
    expect((await agente.get('/api/v1/auth/sesion')).status).toBe(401);
  });
});

describe('guard de sesión en la zona de organizador', () => {
  it('sin sesión: jugadores y torneo dan 401 NO_AUTENTICADO (lectura y escritura)', async () => {
    const app = await crearAppDePrueba();
    const llamadas = [
      request(app).get('/api/v1/jugadores'),
      request(app).post('/api/v1/jugadores').send({ nombre: 'Ana', club: '', ejercito: '' }),
      request(app).put('/api/v1/jugadores/p1').send({ nombre: 'Ana', club: '', ejercito: '' }),
      request(app).delete('/api/v1/jugadores/p1'),
      request(app).put('/api/v1/jugadores/p1/baja').send({ baja: true }),
      request(app).post('/api/v1/jugadores/importar-csv').send({ texto: 'Nombre\nAna' }),
      request(app).get('/api/v1/torneo/estado'),
    ];
    for (const r of await Promise.all(llamadas)) expect([r.status, r.body.error.codigo]).toEqual([401, 'NO_AUTENTICADO']);
  });

  it('un 401 por falta de sesión no modifica el estado', async () => {
    const app = await crearAppDePrueba();
    expect((await request(app).post('/api/v1/jugadores').send({ nombre: 'Ana', club: '', ejercito: '' })).status).toBe(401);
    const agente = request.agent(app);
    await agente.post('/api/v1/auth/login').send({ usuario: USUARIO, contrasena: CONTRASENA });
    expect((await agente.get('/api/v1/jugadores')).body).toEqual([]);
  });

  it('con sesión las mismas rutas funcionan', async () => {
    const agente = await agenteAutenticado();
    expect((await agente.get('/api/v1/jugadores')).status).toBe(200);
    expect((await agente.get('/api/v1/torneo/estado')).status).toBe(200);
  });

  it('salud, login y sesión siguen siendo públicos', async () => {
    const app = await crearAppDePrueba();
    expect((await request(app).get('/api/v1/salud')).status).toBe(200);
  });
});
