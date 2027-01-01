import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Component } from '@angular/core';
import { throwError } from 'rxjs';
import { AuthApi } from '../api/auth-api';
import { AuthApiMemoria } from '../api/auth-api.memoria';
import { guardOrganizador } from './guard-organizador';

@Component({ template: '<h1>{{ titulo }}</h1>' })
class Pagina { titulo = 'pagina'; }
@Component({ template: '<h1>Acceso</h1>' })
class Acceso {}

describe('guardOrganizador', () => {
  let api: AuthApiMemoria;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'login', component: Acceso },
          { path: '', canActivateChild: [guardOrganizador], children: [{ path: 'org/jugadores', component: Pagina }, { path: 'org', component: Pagina }] },
          { path: 'publica', component: Pagina },
        ]),
        { provide: AuthApi, useClass: AuthApiMemoria },
      ],
    });
    api = TestBed.inject(AuthApi) as AuthApiMemoria;
    harness = await RouterTestingHarness.create();
  });

  it('con sesión deja pasar a las rutas protegidas', async () => {
    api.usuario = 'ana';
    await harness.navigateByUrl('/org/jugadores');
    expect(TestBed.inject(Router).url).toBe('/org/jugadores');
  });

  it('sin sesión redirige a /login con la URL pedida en «volver»', async () => {
    api.usuario = null;
    await harness.navigateByUrl('/org/jugadores?x=1');
    const url = TestBed.inject(Router).parseUrl(TestBed.inject(Router).url);
    expect(url.root.children['primary']?.segments.map(s => s.path)).toEqual(['login']);
    expect(url.queryParams['volver']).toBe('/org/jugadores?x=1');
  });

  it('si no se puede comprobar la sesión (servidor caído) también va al login', async () => {
    api.sesion = () => throwError(() => new Error('sin red'));
    await harness.navigateByUrl('/org');
    expect(TestBed.inject(Router).url.startsWith('/login')).toBe(true);
  });

  it('las rutas fuera del grupo protegido no piden sesión', async () => {
    api.usuario = null;
    await harness.navigateByUrl('/publica');
    expect(TestBed.inject(Router).url).toBe('/publica');
  });
});
