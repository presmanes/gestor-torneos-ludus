import { OverlayContainer } from '@angular/cdk/overlay';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { JugadoresApi } from '../../../core/api/jugadores-api';
import { JugadoresApiMemoria } from '../../../core/api/jugadores-api.memoria';
import { RondasApi } from '../../../core/api/rondas-api';
import { RondasApiMemoria } from '../../../core/api/rondas-api.memoria';
import { Ronda, SIN_RESULTADO } from '../../../core/models/ronda';
import { RondasPagina } from './rondas';

const n = (id: string, nombre: string) => ({ id, nombre });
const RONDA_1: Ronda = {
  numero: 1,
  mesas: [
    { mesa: 1, a: n('j1', 'Aldo Pruebas'), b: n('j2', 'Berta Pruebas'), forzada: false, ...SIN_RESULTADO, resultado: 'A' },
    { mesa: 2, a: n('j3', 'Carlos Pruebas'), b: n('j4', 'Diana Pruebas'), forzada: false, ...SIN_RESULTADO },
    { mesa: 3, a: n('j5', 'Elena Pruebas'), b: null, forzada: false, ...SIN_RESULTADO },
  ],
};
const RONDA_2: Ronda = { numero: 2, mesas: [{ mesa: 1, a: n('j2', 'Berta Pruebas'), b: n('j3', 'Carlos Pruebas'), forzada: false, ...SIN_RESULTADO }] };

describe('RondasPagina: bloques colapsables', () => {
  const abrir = async (rondas: Ronda[]) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: RondasApi, useClass: RondasApiMemoria }, { provide: JugadoresApi, useClass: JugadoresApiMemoria }] });
    (TestBed.inject(RondasApi) as RondasApiMemoria).rondas = structuredClone(rondas);
    const fixture = TestBed.createComponent(RondasPagina);
    const app = TestBed.inject(ApplicationRef);
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const estabilizar = async () => { await app.whenStable(); fixture.detectChanges(); };
    const bloques = () => Array.from(el.querySelectorAll('section.ronda details.bloque')) as HTMLDetailsElement[];
    return { el, estabilizar, bloques, overlay: TestBed.inject(OverlayContainer).getContainerElement() };
  };

  it('cada ronda es un bloque desplegable cuyo resumen contiene el título «Ronda N»', async () => {
    const { bloques } = await abrir([RONDA_1, RONDA_2]);
    expect(bloques()).toHaveLength(2);
    expect(bloques().map(b => b.querySelector(':scope > summary h2')?.textContent?.trim())).toEqual(['Ronda 1', 'Ronda 2']);
  });

  it('solo la última ronda aparece abierta; las anteriores, plegadas', async () => {
    const { bloques } = await abrir([RONDA_1, RONDA_2]);
    expect(bloques().map(b => b.open)).toEqual([false, true]);
  });

  it('la nota de una ronda con resultados es un panel de información destacado', async () => {
    const { bloques } = await abrir([RONDA_1]);
    const nota = bloques()[0]!.querySelector('p.nota-ronda');
    expect(nota?.classList.contains('info')).toBe(true);
    expect(nota?.textContent).toContain('no se puede volver a sortear ni borrar');
  });

  it('con una sola ronda, está abierta', async () => {
    const { bloques } = await abrir([RONDA_1]);
    expect(bloques().map(b => b.open)).toEqual([true]);
  });

  it('el resumen indica cuántas mesas hay y cuántas de las que tienen rival ya tienen resultado', async () => {
    const { bloques } = await abrir([RONDA_1, RONDA_2]);
    const resumen = (b: HTMLDetailsElement) => b.querySelector(':scope > summary .resumen')?.textContent?.replace(/\s+/g, ' ').trim();
    expect(resumen(bloques()[0]!)).toBe('3 mesas · 1 de 2 con resultado');
    expect(resumen(bloques()[1]!)).toBe('1 mesa · 0 de 1 con resultado');
  });

  it('los botones de la última ronda están dentro del bloque y no dentro del resumen', async () => {
    const { bloques } = await abrir([RONDA_1, RONDA_2]);
    expect(bloques()[1]!.querySelectorAll(':scope > summary button')).toHaveLength(0);
    expect(Array.from(bloques()[1]!.querySelectorAll(':scope > .cabecera-ronda button')).map(b => b.textContent?.trim())).toEqual(['Volver a sortear', 'Borrar ronda']);
    expect(bloques()[0]!.querySelectorAll('.cabecera-ronda button')).toHaveLength(0);
  });

  it('al sortear una ronda nueva, la nueva queda abierta y la anterior se pliega', async () => {
    const { bloques, estabilizar, el } = await abrir([{ ...RONDA_1, mesas: RONDA_1.mesas.map(m => (m.b ? { ...m, resultado: 'A' as const } : m)) }]);
    expect(bloques().map(b => b.open)).toEqual([true]);
    (Array.from(el.querySelectorAll('button')).find(b => b.textContent?.trim() === 'Generar ronda 2') as HTMLButtonElement).click();
    await estabilizar();
    expect(bloques().map(b => b.open)).toEqual([false, true]);
  });
});
