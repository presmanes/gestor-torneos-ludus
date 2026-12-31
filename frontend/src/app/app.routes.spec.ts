import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from './app.routes';
import { TorneoApi } from './core/api/torneo-api';
import { TorneoApiMemoria } from './core/api/torneo-api.memoria';
import { JugadoresApi } from './core/api/jugadores-api';
import { JugadoresApiMemoria } from './core/api/jugadores-api.memoria';
import { appConfig } from './app.config';

describe('rutas', () => {
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes, withComponentInputBinding()), { provide: TorneoApi, useClass: TorneoApiMemoria }, { provide: JugadoresApi, useClass: JugadoresApiMemoria }] });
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
    ['/ayuda', 'Ayuda'],
  ];
  const ORGANIZADOR: [string, string][] = [
    ['/org/estadisticas', 'Estadísticas de inicio'],
    ['/org/hoja-inicio', 'Hoja de inicio'],
    ['/org/final', 'Final'],
    ['/org/diplomas', 'Diplomas'],
    ['/org/premios', 'Sorteo de premios y deportividad'],
    ['/org/historico', 'Histórico'],
    ['/org/preferencias', 'Preferencias'],
  ];

  it.each([...PUBLICAS, ...ORGANIZADOR])('%s es una página con su título y el aviso «Próximamente»', async (url, titulo) => {
    await harness.navigateByUrl(url);
    expect(h1()).toBe(titulo);
    expect(harness.routeNativeElement?.textContent).toContain('Próximamente');
  });

  it('/org/jugadores es la pantalla de jugadores del organizador (no un «Próximamente»)', async () => {
    await harness.navigateByUrl('/org/jugadores');
    expect(h1()).toBe('Jugadores');
    expect(harness.routeNativeElement?.textContent).not.toContain('Próximamente');
    expect(harness.routeNativeElement?.querySelectorAll('tbody tr').length).toBe(5);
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
