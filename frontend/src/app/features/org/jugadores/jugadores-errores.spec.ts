import { OverlayContainer } from '@angular/cdk/overlay';
import { TestBed } from '@angular/core/testing';
import { MatPaginatorIntl } from '@angular/material/paginator';
import { Observable, throwError } from 'rxjs';
import { JugadoresApi } from '../../../core/api/jugadores-api';
import { JugadoresApiMemoria } from '../../../core/api/jugadores-api.memoria';
import { JugadorOrg } from '../../../core/models/jugador-org';
import { PaginadorEs } from '../../../core/i18n/paginador-es';
import { Jugadores } from './jugadores';

/** Un servidor que no responde: solo fallan las llamadas que no devuelven un rechazo como valor. */
class ApiSinServidor extends JugadoresApiMemoria {
  falloListar = false;
  falloBaja = false;
  falloRondas = false;
  override listar(): Observable<JugadorOrg[]> { return this.falloListar ? throwError(() => new Error('sin servidor')) : super.listar(); }
  override marcarBaja(id: string, baja: boolean): Observable<void> { return this.falloBaja ? throwError(() => new Error('sin servidor')) : super.marcarBaja(id, baja); }
  override hayRondas(): Observable<boolean> { return this.falloRondas ? throwError(() => new Error('sin servidor')) : super.hayRondas(); }
}

describe('Jugadores: fallos del servidor en las llamadas sin mensaje propio', () => {
  const crear = async (antes: (a: ApiSinServidor) => void) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: JugadoresApi, useClass: ApiSinServidor }, { provide: MatPaginatorIntl, useClass: PaginadorEs }] });
    const api = TestBed.inject(JugadoresApi) as ApiSinServidor;
    antes(api);
    const fixture = TestBed.createComponent(Jugadores);
    await fixture.whenStable();
    fixture.detectChanges();
    return { api, fixture, el: fixture.nativeElement as HTMLElement };
  };

  it('si falla listar, la pantalla no revienta: título visible y tabla sin filas', async () => {
    const { el } = await crear(a => { a.falloListar = true; });
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Jugadores');
    expect(el.querySelectorAll('tbody tr')).toHaveLength(0);
  });

  it('si falla marcarBaja, el jugador no cambia y no hay error sin tratar', async () => {
    const { api, fixture, el } = await crear(() => undefined);
    const antes = el.querySelector('tbody tr')!.textContent;
    api.falloBaja = true;
    (el.querySelector('tbody tr button[aria-label^="Dar de baja"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.querySelector('tbody tr')!.textContent).toBe(antes);
  });

  it('si falla hayRondas, el diálogo de borrado asume «con rondas» y no ofrece borrar', async () => {
    const { fixture, el } = await crear(a => { a.falloRondas = true; });
    (el.querySelector('tbody tr button[aria-label^="Borrar"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    const dialogo = TestBed.inject(OverlayContainer).getContainerElement();
    expect(dialogo.textContent).toContain('hay rondas generadas');
    expect(Array.from(dialogo.querySelectorAll('button')).map(b => b.textContent?.trim())).toEqual(['Entendido']);
  });
});
