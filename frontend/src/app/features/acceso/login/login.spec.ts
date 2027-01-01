import { TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Subject } from 'rxjs';
import { AuthApi, ResultadoLogin } from '../../../core/api/auth-api';
import { AuthApiMemoria } from '../../../core/api/auth-api.memoria';
import { Login } from './login';

@Component({ template: '<h1>Destino</h1>' })
class Destino {}

describe('Login', () => {
  let api: AuthApiMemoria;
  let harness: RouterTestingHarness;
  let router: Router;

  const abrir = async (url = '/login', sesionPrevia: string | null = null) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'login', component: Login }, { path: 'org', component: Destino }, { path: 'org/jugadores', component: Destino }, { path: 'rondas/:n', component: Destino }, { path: '', component: Destino }], withComponentInputBinding()),
        { provide: AuthApi, useClass: AuthApiMemoria },
      ],
    });
    api = TestBed.inject(AuthApi) as AuthApiMemoria;
    api.usuario = sesionPrevia;
    router = TestBed.inject(Router);
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    harness.detectChanges();
  };

  const el = () => harness.routeNativeElement as HTMLElement;
  const campo = (nombre: string) => el().querySelector(`input[name="${nombre}"]`) as HTMLInputElement;
  const escribir = (nombre: string, valor: string) => { const c = campo(nombre); c.value = valor; c.dispatchEvent(new Event('input')); };
  const enviar = async () => {
    (el().querySelector('button[type="submit"]') as HTMLButtonElement).click();
    await harness.fixture.whenStable();
    harness.detectChanges();
  };

  it('muestra el título «Acceso de organizador» y los dos campos con su autocompletado', async () => {
    await abrir();
    expect(el().querySelector('h1')?.textContent?.trim()).toBe('Acceso de organizador');
    expect(campo('usuario').getAttribute('autocomplete')).toBe('username');
    expect(campo('contrasena').getAttribute('autocomplete')).toBe('current-password');
    expect(campo('contrasena').type).toBe('password');
  });

  it('con campos vacíos no envía nada y no muestra un error del servidor', async () => {
    await abrir();
    const login = vi.spyOn(api, 'login');
    await enviar();
    expect(login).not.toHaveBeenCalled();
    expect(el().querySelector('p.error')).toBeNull();
    expect(router.url).toBe('/login');
  });

  it('credenciales correctas: inicia sesión y va a /org por defecto', async () => {
    await abrir();
    escribir('usuario', 'organizador');
    escribir('contrasena', 'clave-de-prueba');
    await enviar();
    expect(api.usuario).toBe('organizador');
    expect(router.url).toBe('/org');
  });

  it('con «volver» interno va a esa ruta', async () => {
    await abrir('/login?volver=%2Forg%2Fjugadores');
    escribir('usuario', 'organizador');
    escribir('contrasena', 'clave-de-prueba');
    await enviar();
    expect(router.url).toBe('/org/jugadores');
  });

  it.each(['https://malo.example', '//malo.example', '/%5Cmalo.example', 'org'])('un «volver» no interno (%s) se ignora y va a /org', async volver => {
    await abrir(`/login?volver=${encodeURIComponent(volver)}`);
    escribir('usuario', 'organizador');
    escribir('contrasena', 'clave-de-prueba');
    await enviar();
    expect(router.url).toBe('/org');
  });

  it('credenciales incorrectas: muestra el error del servidor en un aviso accesible y se queda en /login', async () => {
    await abrir();
    escribir('usuario', 'organizador');
    escribir('contrasena', 'mala');
    await enviar();
    const error = el().querySelector('p.error');
    expect(error?.getAttribute('role')).toBe('alert');
    expect(error?.textContent?.trim()).toBe('Usuario o contraseña incorrectos.');
    expect(router.url).toBe('/login');
    expect(api.usuario).toBeNull();
  });

  it('el botón queda desactivado mientras se envía y se reactiva al terminar', async () => {
    await abrir();
    const respuesta = new Subject<ResultadoLogin>();
    vi.spyOn(api, 'login').mockReturnValue(respuesta);
    escribir('usuario', 'organizador');
    escribir('contrasena', 'mala');
    const boton = el().querySelector('button[type="submit"]') as HTMLButtonElement;
    boton.click();
    harness.detectChanges();
    expect(boton.disabled).toBe(true);
    respuesta.next({ ok: false, error: 'Usuario o contraseña incorrectos.' });
    respuesta.complete();
    harness.detectChanges();
    expect(boton.disabled).toBe(false);
  });

  it('si ya hay sesión, /login redirige directamente al destino', async () => {
    await abrir('/login?volver=%2Frondas%2F2', 'organizador');
    await harness.fixture.whenStable();
    expect(router.url).toBe('/rondas/2');
  });
});
