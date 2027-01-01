import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, throwError } from 'rxjs';
import { Inicio } from './inicio';
import { TorneoApi } from '../../../core/api/torneo-api';
import { TorneoApiMemoria } from '../../../core/api/torneo-api.memoria';
import { TorneoPublico } from '../../../core/models/torneo-publico';

describe('Inicio (vista pública)', () => {
  const crear = async (api: TorneoApi = new TorneoApiMemoria()) => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: TorneoApi, useValue: api }] });
    const fixture = TestBed.createComponent(Inicio);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  };

  it('muestra el título, el nombre del torneo, la fecha y la ronda actual', async () => {
    const el = await crear();
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Torneo activo');
    expect(el.textContent).toContain('Torneo de ejemplo');
    expect(el.textContent).toContain('17 de enero de 2026');
    expect(el.querySelector('p.resumen')?.textContent?.replace(/\s+/g, ' ').trim()).toBe('Torneo de ejemplo · 17 de enero de 2026 · Ronda 3 de 5');
  });

  it('la card del torneo muestra tres datos (ronda actual, jugadores y mesas) y las rondas generadas', async () => {
    const el = await crear();
    const datos = Array.from(el.querySelectorAll('section.torneo .dato')).map(d => [d.querySelector('.etiqueta')?.textContent?.trim(), d.querySelector('.valor')?.textContent?.trim()]);
    expect(datos).toEqual([['Ronda actual', '3 de 5'], ['Jugadores', '9'], ['Mesas', '5']]);
    expect(el.querySelector('section.torneo p.resumen')).not.toBeNull();
    expect(el.querySelectorAll('section.torneo nav a').length).toBe(3);
  });

  it('muestra la ronda actual sobre el total previsto («3 de 5») en la caja y en el resumen', async () => {
    const el = await crear();
    expect(el.querySelector('section.torneo .dato .valor')?.textContent?.trim()).toBe('3 de 5');
    expect(el.querySelector('section.torneo .resumen .ronda')?.textContent?.trim()).toBe('Ronda 3 de 5');
  });

  it('muestra los emparejamientos de la ronda actual con enlace a su página', async () => {
    const el = await crear();
    const h2s = Array.from(el.querySelectorAll('h2')).map(h => h.textContent?.trim());
    expect(h2s).toContain('Emparejamientos de la ronda 3');
    expect(el.querySelectorAll('app-mesas-tabla ol > li').length).toBe(5);
    expect(el.querySelector('a[href="/rondas/3"]')).not.toBeNull();
  });

  it('muestra la clasificación completa', async () => {
    const el = await crear();
    expect(Array.from(el.querySelectorAll('h2')).map(h => h.textContent?.trim())).toContain('Clasificación');
    expect(el.querySelectorAll('app-clasificacion-tabla ol > li').length).toBe(9);
  });

  it('enlaza a las rondas ya generadas', async () => {
    const el = await crear();
    for (const n of [1, 2, 3]) expect(el.querySelector(`nav a[href="/rondas/${n}"]`)).not.toBeNull();
    expect(el.querySelector('nav a[href="/rondas/4"]')).toBeNull();
  });

  it('sin rondas generadas, avisa en vez de mostrar una tabla vacía', async () => {
    const vacio = (d: TorneoPublico): TorneoPublico => ({ ...d, torneo: { ...d.torneo, rondaActual: 0 }, rondas: [] });
    const base = new TorneoApiMemoria();
    const api = { torneoActivo: () => new Observable<TorneoPublico>(s => base.torneoActivo().subscribe(d => { s.next(vacio(d)); s.complete(); })) } as TorneoApi;
    const el = await crear(api);
    expect(el.textContent).toContain('Todavía no se ha generado ninguna ronda');
    expect(el.querySelector('app-mesas-tabla')).toBeNull();
  });

  it('si falla la carga, muestra un mensaje de error accesible', async () => {
    const el = await crear({ torneoActivo: () => throwError(() => new Error('fallo')) } as TorneoApi);
    const aviso = el.querySelector('[role="alert"]');
    expect(aviso?.textContent).toContain('No se han podido cargar los datos');
  });
});
