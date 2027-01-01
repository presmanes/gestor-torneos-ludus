import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { Migas } from './migas';
import { routes } from '../../app.routes';
import { TorneoApi } from '../../core/api/torneo-api';
import { TorneoApiMemoria } from '../../core/api/torneo-api.memoria';
import { AuthApi } from '../../core/api/auth-api';
import { AuthApiMemoria } from '../../core/api/auth-api.memoria';

/** Los tests de estas rutas navegan a la zona de organizador: se parte con la sesión ya iniciada (datos sintéticos). */
const SESION_INICIADA = { provide: AuthApi, useFactory: () => Object.assign(new AuthApiMemoria(), { usuario: 'organizador' }) };

describe('Migas (componente)', () => {
  const crear = async (url: string) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideRouter(routes, withComponentInputBinding()), { provide: TorneoApi, useClass: TorneoApiMemoria }, SESION_INICIADA],
    });
    const router = TestBed.inject(Router);
    await router.navigateByUrl(url);
    const fixture = TestBed.createComponent(Migas);
    await fixture.whenStable();
    return { fixture, router, el: fixture.nativeElement as HTMLElement };
  };
  const items = (el: HTMLElement) => Array.from(el.querySelectorAll('li')).map(li => li.textContent?.trim());

  it('es un <nav> con nombre accesible y una lista ordenada', async () => {
    const { el } = await crear('/cartel');
    expect(el.querySelector('nav')?.getAttribute('aria-label')).toBe('Migas de pan');
    expect(el.querySelector('nav ol')).not.toBeNull();
  });

  it('muestra los niveles de la página actual', async () => {
    const { el } = await crear('/org/jugadores');
    expect(items(el)).toEqual(['Inicio', 'Organizador', 'Jugadores']);
  });

  it('los niveles intermedios son enlaces y el último es la página actual, sin enlace', async () => {
    const { el } = await crear('/org/jugadores');
    const hrefs = Array.from(el.querySelectorAll('li a')).map(a => a.getAttribute('href'));
    expect(hrefs).toEqual(['/', '/org']);
    const ultimo = el.querySelector('li:last-child');
    expect(ultimo?.querySelector('a')).toBeNull();
    expect(ultimo?.getAttribute('aria-current')).toBe('page');
  });

  it('en la portada solo hay «Inicio», como página actual', async () => {
    const { el } = await crear('/');
    expect(items(el)).toEqual(['Inicio']);
    expect(el.querySelector('li a')).toBeNull();
    expect(el.querySelector('li')?.getAttribute('aria-current')).toBe('page');
  });

  it('se actualiza al navegar', async () => {
    const { fixture, router, el } = await crear('/');
    await router.navigateByUrl('/rondas/3');
    await fixture.whenStable();
    expect(items(el)).toEqual(['Inicio', 'Ronda 3']);
  });
});
