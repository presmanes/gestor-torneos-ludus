import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthApi } from '../api/auth-api';
import { AuthApiMemoria } from '../api/auth-api.memoria';
import { interceptorSesion } from './interceptor-sesion';
import { Sesion } from './sesion';

@Component({ template: '' })
class Vacia {}

describe('interceptorSesion', () => {
  let http: HttpClient;
  let control: HttpTestingController;
  let sesion: Sesion;
  let router: Router;

  beforeEach(async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([interceptorSesion])),
        provideHttpClientTesting(),
        provideRouter([{ path: 'login', component: Vacia }, { path: 'org/jugadores', component: Vacia }]),
        { provide: AuthApi, useClass: AuthApiMemoria },
      ],
    });
    http = TestBed.inject(HttpClient);
    control = TestBed.inject(HttpTestingController);
    sesion = TestBed.inject(Sesion);
    router = TestBed.inject(Router);
    await firstValueFrom(sesion.iniciar('organizador', 'clave-de-prueba'));
    await router.navigateByUrl('/org/jugadores');
  });
  afterEach(() => control.verify());

  const fallar = async (url: string, status: number) => {
    const p = firstValueFrom(http.get(url)).catch(e => e);
    control.expectOne(url).flush({ error: { codigo: 'X', mensaje: 'x' } }, { status, statusText: 'Error' });
    return p;
  };

  it('un 401 de la API marca la sesión como caducada y lleva al login con «volver»', async () => {
    const e = await fallar('/api/v1/jugadores', 401);
    expect(e.status).toBe(401);                      // el error se sigue propagando al llamador
    expect(sesion.usuario()).toBeNull();
    await new Promise(r => setTimeout(r));
    const url = router.parseUrl(router.url);
    expect(url.root.children['primary']?.segments.map(s => s.path)).toEqual(['login']);
    expect(url.queryParams['volver']).toBe('/org/jugadores');
  });

  it.each(['/api/v1/auth/login', '/api/v1/auth/sesion'])('un 401 de %s no se trata como sesión caducada', async url => {
    await fallar(url, 401);
    expect(sesion.usuario()).toBe('organizador');
    expect(router.url).toBe('/org/jugadores');
  });

  it.each([400, 404, 409, 429, 500])('un %i no toca la sesión ni redirige', async status => {
    await fallar('/api/v1/jugadores', status);
    expect(sesion.usuario()).toBe('organizador');
    expect(router.url).toBe('/org/jugadores');
  });

  it('un 401 de una URL que no es de la API no se interpreta', async () => {
    await fallar('https://otro.example/recurso', 401);
    expect(sesion.usuario()).toBe('organizador');
  });

  it('estando ya en /login no vuelve a navegar (sin bucles)', async () => {
    await router.navigateByUrl('/login?volver=%2Forg');
    const navegar = vi.spyOn(router, 'navigate');
    await fallar('/api/v1/jugadores', 401);
    expect(navegar).not.toHaveBeenCalled();
  });
});
