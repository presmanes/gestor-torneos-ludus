import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Ronda } from './ronda';
import { TorneoApi } from '../../../core/api/torneo-api';
import { TorneoApiMemoria } from '../../../core/api/torneo-api.memoria';

describe('Ronda (vista pública)', () => {
  const crear = async (n: string) => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: TorneoApi, useClass: TorneoApiMemoria }] });
    const fixture = TestBed.createComponent(Ronda);
    fixture.componentRef.setInput('n', n);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  };

  it('muestra el título y las mesas de la ronda pedida', async () => {
    const el = await crear('2');
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Ronda 2');
    expect(el.querySelectorAll('app-mesas-tabla tbody tr').length).toBe(5);
    expect(el.textContent).toContain('Victoria de Aldo Pruebas');
  });

  it('enlaza a la ronda anterior y a la siguiente cuando existen', async () => {
    const el = await crear('2');
    expect(el.querySelector('a[href="/rondas/1"]')?.textContent).toContain('Ronda anterior');
    expect(el.querySelector('a[href="/rondas/3"]')?.textContent).toContain('Ronda siguiente');
  });

  it('en la primera ronda no hay «anterior»; en la última generada no hay «siguiente»', async () => {
    const primera = await crear('1');
    expect(primera.textContent).not.toContain('Ronda anterior');
    TestBed.resetTestingModule();
    const ultima = await crear('3');
    expect(ultima.textContent).not.toContain('Ronda siguiente');
  });

  it('una ronda que no existe (o un valor no numérico) muestra un aviso con enlace al inicio', async () => {
    for (const n of ['9', '0', 'abc', '1.5']) {
      TestBed.resetTestingModule();
      const el = await crear(n);
      expect(el.querySelector('[role="alert"]')?.textContent, n).toContain('no existe');
      expect(el.querySelector('a[href="/"]'), n).not.toBeNull();
    }
  });
});
