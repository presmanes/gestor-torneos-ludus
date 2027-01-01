import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { throwError } from 'rxjs';
import { MenuLateral } from './menu-lateral';
import { routes } from '../../app.routes';
import { TorneoApi } from '../../core/api/torneo-api';
import { TorneoApiMemoria } from '../../core/api/torneo-api.memoria';
import { AuthApi } from '../../core/api/auth-api';
import { AuthApiMemoria } from '../../core/api/auth-api.memoria';

/** Los tests de estas rutas navegan a la zona de organizador: se parte con la sesión ya iniciada (datos sintéticos). */
const SESION_INICIADA = { provide: AuthApi, useFactory: () => Object.assign(new AuthApiMemoria(), { usuario: 'organizador' }) };

describe('MenuLateral', () => {
  const crear = async (api: Partial<TorneoApi> = new TorneoApiMemoria()) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideRouter(routes, withComponentInputBinding()), { provide: TorneoApi, useValue: api }, SESION_INICIADA],
    });
    const fixture = TestBed.createComponent(MenuLateral);
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  };
  const enlaces = (el: HTMLElement) =>
    Array.from(el.querySelectorAll('nav a')).map(a => [a.textContent?.trim(), a.getAttribute('href')]);

  it('es un <nav> con nombre accesible', async () => {
    const { el } = await crear();
    expect(el.querySelector('nav')?.getAttribute('aria-label')).toBe('Menú principal');
  });

  it('lista las opciones públicas, las rondas generadas y, al final, las del organizador', async () => {
    const { el } = await crear();
    expect(enlaces(el)).toEqual([
      ['Clasificación', '/'],
      ['Cartel del torneo', '/cartel'],
      ['Escenarios', '/escenarios'],
      ['Ayuda', '/ayuda'],
      ['Ronda 1', '/rondas/1'],
      ['Ronda 2', '/rondas/2'],
      ['Ronda 3', '/rondas/3'],
      ['Acceso de organizador', '/org'],
      ['Jugadores', '/org/jugadores'],
      ['Rondas', '/org/rondas'],
      ['Clasificación completa', '/org/clasificacion'],
      ['Estadísticas de inicio', '/org/estadisticas'],
      ['Hoja de inicio', '/org/hoja-inicio'],
      ['Final', '/org/final'],
      ['Diplomas', '/org/diplomas'],
      ['Sorteo de premios', '/org/premios'],
      ['Histórico', '/org/historico'],
      ['Preferencias', '/org/preferencias'],
    ]);
  });

  it('agrupa con encabezados «Rondas» y «Organizador», separados por un divisor', async () => {
    const { el } = await crear();
    const encabezados = Array.from(el.querySelectorAll('nav h2')).map(h => h.textContent?.trim());
    expect(encabezados).toEqual(['Rondas', 'Organizador']);
    expect(el.querySelectorAll('nav mat-divider').length).toBe(1);
  });

  it('marca con aria-current="page" solo la página actual', async () => {
    const { fixture, el } = await crear();
    const router = TestBed.inject(Router);
    const actual = () => Array.from(el.querySelectorAll('nav a[aria-current="page"]')).map(a => a.textContent?.trim());
    await router.navigateByUrl('/');
    await fixture.whenStable();
    expect(actual()).toEqual(['Clasificación']);
    await router.navigateByUrl('/rondas/2');
    await fixture.whenStable();
    expect(actual()).toEqual(['Ronda 2']);
    await router.navigateByUrl('/org');
    await fixture.whenStable();
    expect(actual()).toEqual(['Acceso de organizador']);
    await router.navigateByUrl('/org/jugadores');
    await fixture.whenStable();
    expect(actual()).toEqual(['Jugadores']);
  });

  it('emite «navegado» al pulsar un enlace (para cerrar el cajón en móvil)', async () => {
    const { fixture, el } = await crear();
    let veces = 0;
    fixture.componentInstance.navegado.subscribe(() => veces++);
    (el.querySelector('nav a[href="/rondas/1"]') as HTMLAnchorElement).click();
    expect(veces).toBe(1);
  });

  it('si falla la carga, el menú sigue ofreciendo Clasificación y organizador, sin rondas', async () => {
    const { el } = await crear({ torneoActivo: () => throwError(() => new Error('fallo')) });
    expect(enlaces(el).filter(([, h]) => h?.startsWith('/rondas'))).toEqual([]);
    expect(enlaces(el).length).toBe(15);
  });

  it('cada opción lleva un icono decorativo (oculto a lectores de pantalla)', async () => {
    const { el } = await crear();
    const enl = Array.from(el.querySelectorAll('nav a'));
    expect(enl.length).toBe(18);
    for (const a of enl) {
      const icono = a.querySelector('svg');
      expect(icono, a.textContent ?? '').not.toBeNull();
      expect(icono?.getAttribute('aria-hidden')).toBe('true');
      expect(icono?.getAttribute('focusable')).toBe('false');
    }
  });
});
