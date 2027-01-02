import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from './app.routes';
import { TorneoApi } from './core/api/torneo-api';
import { TorneoApiMemoria } from './core/api/torneo-api.memoria';
import { JugadoresApi } from './core/api/jugadores-api';
import { JugadoresApiMemoria } from './core/api/jugadores-api.memoria';
import { ClasificacionApi } from './core/api/clasificacion-api';
import { ClasificacionApiMemoria } from './core/api/clasificacion-api.memoria';
import { EstadisticasApi } from './core/api/estadisticas-api';
import { EstadisticasApiMemoria } from './core/api/estadisticas-api.memoria';
import { HistoricoApi } from './core/api/historico-api';
import { HistoricoApiMemoria } from './core/api/historico-api.memoria';
import { PremiosApi } from './core/api/premios-api';
import { PremiosApiMemoria } from './core/api/premios-api.memoria';
import { RondasApi } from './core/api/rondas-api';
import { RondasApiMemoria } from './core/api/rondas-api.memoria';
import { PreferenciasApi } from './core/api/preferencias-api';
import { PreferenciasApiMemoria } from './core/api/preferencias-api.memoria';
import { AuthApi } from './core/api/auth-api';
import { AuthApiMemoria } from './core/api/auth-api.memoria';
import { appConfig } from './app.config';

describe('rutas', () => {
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes, withComponentInputBinding()), { provide: TorneoApi, useClass: TorneoApiMemoria }, { provide: PremiosApi, useClass: PremiosApiMemoria }, { provide: JugadoresApi, useClass: JugadoresApiMemoria }, { provide: PreferenciasApi, useClass: PreferenciasApiMemoria }, { provide: RondasApi, useClass: RondasApiMemoria }, { provide: ClasificacionApi, useClass: ClasificacionApiMemoria }, { provide: EstadisticasApi, useClass: EstadisticasApiMemoria }, { provide: HistoricoApi, useClass: HistoricoApiMemoria }, { provide: AuthApi, useClass: AuthApiMemoria }] });
    (TestBed.inject(AuthApi) as AuthApiMemoria).usuario = 'organizador';   // la mayoría de las rutas de este bloque son de organizador
    harness = await RouterTestingHarness.create();
  });

  const h1 = (): string => harness.routeNativeElement?.querySelector('h1')?.textContent?.trim() ?? '';

  it('/ es la vista pública del torneo activo', async () => {
    await harness.navigateByUrl('/');
    expect(h1()).toBe('Torneo activo');
  });

  it('/rondas/:n recibe el número de ronda como parámetro', async () => {
    await harness.navigateByUrl('/rondas/2');
    expect(h1()).toBe('Ronda 2');
  });

  it('/org es la zona de organizador (carga diferida)', async () => {
    await harness.navigateByUrl('/org');
    expect(h1()).toBe('Zona de organizador');
  });

  const PUBLICAS: [string, string][] = [
    ['/cartel', 'Cartel del torneo'],
    ['/escenarios', 'Escenarios'],
  ];

  it.each(PUBLICAS)('%s es una página con su título y el aviso «Próximamente»', async (url, titulo) => {
    await harness.navigateByUrl(url);
    expect(h1()).toBe(titulo);
    expect(harness.routeNativeElement?.textContent).toContain('Próximamente');
  });

  it('/ayuda es la página de ayuda pública (no un «Próximamente»)', async () => {
    (TestBed.inject(AuthApi) as AuthApiMemoria).usuario = null;
    await harness.navigateByUrl('/ayuda');
    expect(h1()).toBe('Ayuda');
    expect(harness.routeNativeElement?.textContent).not.toContain('Próximamente');
  });

  it('/org/estadisticas es la pantalla de estadísticas del organizador (no un «Próximamente»)', async () => {
    await harness.navigateByUrl('/org/estadisticas');
    expect(h1()).toBe('Estadísticas de inicio');
    expect(harness.routeNativeElement?.textContent).not.toContain('Próximamente');
  });

  it('/org/diplomas es la pantalla de diplomas del organizador (no un «Próximamente»)', async () => {
    await harness.navigateByUrl('/org/diplomas');
    expect(h1()).toBe('Diplomas');
    expect(harness.routeNativeElement?.textContent).not.toContain('Próximamente');
  });

  it('/org/jugadores es la pantalla de jugadores del organizador (no un «Próximamente»)', async () => {
    await harness.navigateByUrl('/org/jugadores');
    expect(h1()).toBe('Jugadores');
    expect(harness.routeNativeElement?.textContent).not.toContain('Próximamente');
    expect(harness.routeNativeElement?.querySelectorAll('tbody tr').length).toBe(5);
  });

  it('/org/hoja-inicio es la hoja de inicio del organizador (no un «Próximamente»)', async () => {
    await harness.navigateByUrl('/org/hoja-inicio');
    expect(h1()).toBe('Hoja de inicio');
    expect(harness.routeNativeElement?.textContent).not.toContain('Próximamente');
  });

  it('/org/clasificacion es la clasificación completa del organizador (no un «Próximamente»)', async () => {
    await harness.navigateByUrl('/org/clasificacion');
    expect(h1()).toBe('Clasificación completa');
    expect(harness.routeNativeElement?.textContent).not.toContain('Próximamente');
  });

  it('/org/historico es la pantalla del histórico del organizador (no un «Próximamente»)', async () => {
    await harness.navigateByUrl('/org/historico');
    expect(h1()).toBe('Histórico');
    expect(harness.routeNativeElement?.textContent).not.toContain('Próximamente');
  });

  it('/org/final es la hoja de resultados finales del organizador (no un «Próximamente»)', async () => {
    await harness.navigateByUrl('/org/final');
    expect(h1()).toBe('Final');
    expect(harness.routeNativeElement?.textContent).not.toContain('Próximamente');
  });

  it('/org/rondas es la pantalla de rondas del organizador (no un «Próximamente»)', async () => {
    await harness.navigateByUrl('/org/rondas');
    expect(h1()).toBe('Rondas');
  });

  it('/org/preferencias es la pantalla de preferencias del organizador (no un «Próximamente»)', async () => {
    await harness.navigateByUrl('/org/preferencias');
    expect(h1()).toBe('Preferencias');
  });

  it('sin sesión, /org/jugadores redirige a /login recordando la ruta en «volver»', async () => {
    (TestBed.inject(AuthApi) as AuthApiMemoria).usuario = null;
    await harness.navigateByUrl('/org/jugadores');
    const router = TestBed.inject(Router);
    expect(router.parseUrl(router.url).queryParams['volver']).toBe('/org/jugadores');
    expect(h1()).toBe('Acceso de organizador');
  });

  it.each(['/org/estadisticas', '/org'])('sin sesión, %s también pide iniciar sesión', async url => {
    (TestBed.inject(AuthApi) as AuthApiMemoria).usuario = null;
    await harness.navigateByUrl(url);
    expect(TestBed.inject(Router).url.startsWith('/login')).toBe(true);
  });

  it('/login muestra el formulario de acceso y no exige sesión', async () => {
    (TestBed.inject(AuthApi) as AuthApiMemoria).usuario = null;
    await harness.navigateByUrl('/login');
    expect(h1()).toBe('Acceso de organizador');
    expect(harness.routeNativeElement?.querySelector('input[name="usuario"]')).not.toBeNull();
  });

  it('las rutas públicas no piden sesión', async () => {
    (TestBed.inject(AuthApi) as AuthApiMemoria).usuario = null;
    for (const url of ['/', '/rondas/1', '/cartel', '/escenarios', '/ayuda']) {
      await harness.navigateByUrl(url);
      expect(TestBed.inject(Router).url).toBe(url);
    }
  });

  it('una ruta desconocida redirige a /', async () => {
    await harness.navigateByUrl('/no-existe');
    expect(TestBed.inject(Router).url).toBe('/');
    expect(h1()).toBe('Torneo activo');
  });
});

describe('configuración real de la aplicación (appConfig)', () => {
  it('/rondas/:n funciona con los providers de producción', async () => {
    TestBed.configureTestingModule({ providers: appConfig.providers });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/rondas/3');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent?.trim()).toBe('Ronda 3');
  });
});
