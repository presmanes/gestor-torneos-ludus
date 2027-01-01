import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { AuthApi } from './auth-api';
import { AuthApiHttp } from './auth-api.http';

const BASE = '/api/v1/auth';
const SIN_SERVIDOR = 'No se pudo contactar con el servidor. Inténtalo de nuevo.';
const errorApi = (codigo: string, mensaje: string) => ({ error: { codigo, mensaje } });

describe('AuthApiHttp', () => {
  let api: AuthApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: AuthApi, useClass: AuthApiHttp }] });
    api = TestBed.inject(AuthApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  describe('sesion', () => {
    it('GET /auth/sesion: 200 → el usuario', async () => {
      const p = firstValueFrom(api.sesion());
      const req = http.expectOne(`${BASE}/sesion`);
      expect(req.request.method).toBe('GET');
      req.flush({ usuario: 'ana' });
      expect(await p).toBe('ana');
    });

    it('401 → null (no hay sesión; no es un error)', async () => {
      const p = firstValueFrom(api.sesion());
      http.expectOne(`${BASE}/sesion`).flush(errorApi('NO_AUTENTICADO', 'Hace falta iniciar sesión.'), { status: 401, statusText: 'Unauthorized' });
      expect(await p).toBeNull();
    });

    it('un 500 o un fallo de red se propagan como error del Observable', async () => {
      const p1 = firstValueFrom(api.sesion());
      http.expectOne(`${BASE}/sesion`).flush(errorApi('INTERNO', 'Error interno del servidor.'), { status: 500, statusText: 'Server Error' });
      await expect(p1).rejects.toBeTruthy();
      const p2 = firstValueFrom(api.sesion());
      http.expectOne(`${BASE}/sesion`).error(new ProgressEvent('error'));
      await expect(p2).rejects.toBeTruthy();
    });
  });

  describe('login', () => {
    it('POST /auth/login con usuario y contraseña; 200 → { ok: true, usuario }', async () => {
      const p = firstValueFrom(api.login('ana', 'frase de prueba'));
      const req = http.expectOne(`${BASE}/login`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ usuario: 'ana', contrasena: 'frase de prueba' });
      req.flush({ usuario: 'ana' });
      expect(await p).toEqual({ ok: true, usuario: 'ana' });
    });

    it.each([
      [401, 'CREDENCIALES', 'Usuario o contraseña incorrectos.'],
      [429, 'DEMASIADOS_INTENTOS', 'Demasiados intentos fallidos. Inténtalo de nuevo más tarde.'],
      [400, 'VALIDACION', 'Datos no válidos.'],
    ])('%i (%s) → { ok: false, error: mensaje del servidor }', async (status, codigo, mensaje) => {
      const p = firstValueFrom(api.login('ana', 'mal'));
      http.expectOne(`${BASE}/login`).flush(errorApi(codigo, mensaje), { status, statusText: 'Error' });
      expect(await p).toEqual({ ok: false, error: mensaje });
    });

    it('500 o sin red → mensaje genérico', async () => {
      const p1 = firstValueFrom(api.login('ana', 'x'));
      http.expectOne(`${BASE}/login`).flush(errorApi('INTERNO', 'Error interno del servidor.'), { status: 500, statusText: 'Server Error' });
      expect(await p1).toEqual({ ok: false, error: SIN_SERVIDOR });
      const p2 = firstValueFrom(api.login('ana', 'x'));
      http.expectOne(`${BASE}/login`).error(new ProgressEvent('error'));
      expect(await p2).toEqual({ ok: false, error: SIN_SERVIDOR });
    });

    it('un 401 sin el cuerpo esperado (p. ej. un proxy) también cae en el mensaje genérico', async () => {
      const p = firstValueFrom(api.login('ana', 'x'));
      http.expectOne(`${BASE}/login`).flush('<html>proxy</html>', { status: 401, statusText: 'Unauthorized' });
      expect(await p).toEqual({ ok: false, error: SIN_SERVIDOR });
    });
  });

  describe('logout', () => {
    it('POST /auth/logout; 204 → completa con undefined', async () => {
      const p = firstValueFrom(api.logout());
      const req = http.expectOne(`${BASE}/logout`);
      expect(req.request.method).toBe('POST');
      req.flush(null, { status: 204, statusText: 'No Content' });
      expect(await p).toBeUndefined();
    });

    it('un fallo se propaga como error del Observable', async () => {
      const p = firstValueFrom(api.logout());
      http.expectOne(`${BASE}/logout`).error(new ProgressEvent('error'));
      await expect(p).rejects.toBeTruthy();
    });
  });
});
