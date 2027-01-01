import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { JugadoresApi } from '../../../core/api/jugadores-api';
import { JugadoresApiMemoria } from '../../../core/api/jugadores-api.memoria';
import { RondasApi } from '../../../core/api/rondas-api';
import { RondasApiMemoria } from '../../../core/api/rondas-api.memoria';
import { EstadisticasMesa, Ronda, SIN_RESULTADO } from '../../../core/models/ronda';
import { RondasPagina } from './rondas';

const n = (id: string, nombre: string) => ({ id, nombre });
const CON: EstadisticasMesa = { oficiales: { a: 3, b: 0 }, blindados: { a: 1, b: 2 }, fubar: { a: 0, b: 4 } };
const ronda = (estadisticas?: EstadisticasMesa): Ronda => ({
  numero: 1,
  mesas: [
    { mesa: 1, a: n('j1', 'Aldo Pruebas'), b: n('j2', 'Berta Pruebas'), forzada: false, ...SIN_RESULTADO, ...(estadisticas && { estadisticas }) },
    { mesa: 2, a: n('j3', 'Carlos Pruebas'), b: null, forzada: false, ...SIN_RESULTADO },
  ],
});

describe('RondasPagina: estadísticas opcionales de la mesa', () => {
  let api: RondasApiMemoria;

  const abrir = async (r: Ronda) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: RondasApi, useClass: RondasApiMemoria }, { provide: JugadoresApi, useClass: JugadoresApiMemoria }] });
    api = TestBed.inject(RondasApi) as RondasApiMemoria;
    api.rondas = structuredClone([r]);
    const fixture = TestBed.createComponent(RondasPagina);
    const app = TestBed.inject(ApplicationRef);
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const estabilizar = async () => { await app.whenStable(); fixture.detectChanges(); };
    const fila = (mesa: number) => el.querySelectorAll('ol.mesas > li')[mesa - 1] as HTMLLIElement;
    const campo = (f: HTMLElement, etiqueta: string) => f.querySelector(`[aria-label="${etiqueta}"]`) as HTMLInputElement;
    const escribir = async (c: HTMLInputElement, v: string) => { c.value = v; c.dispatchEvent(new Event('input')); await estabilizar(); };
    const guardar = async (f: HTMLElement) => { (Array.from(f.querySelectorAll('button')).find(b => b.textContent?.trim() === 'Guardar') as HTMLButtonElement).click(); await estabilizar(); };
    return { el, fila, campo, escribir, guardar };
  };

  const ETIQUETAS = [
    'Oficiales enemigos muertos por Aldo Pruebas', 'Oficiales enemigos muertos por Berta Pruebas',
    'Blindados destruidos por Aldo Pruebas', 'Blindados destruidos por Berta Pruebas',
    'Malas tiradas (FUBAR) de Aldo Pruebas', 'Malas tiradas (FUBAR) de Berta Pruebas',
  ];

  it('cada mesa con rival tiene un bloque plegado «Estadísticas opcionales» con seis campos con nombre accesible; el descanso no', async () => {
    const { fila, campo } = await abrir(ronda());
    const bloque = fila(1).querySelector('details.estadisticas') as HTMLDetailsElement;
    expect(bloque.open).toBe(false);
    expect(bloque.querySelector('summary')?.textContent?.trim()).toBe('Estadísticas opcionales');
    for (const e of ETIQUETAS) expect(campo(fila(1), e), e).not.toBeNull();
    expect(fila(2).querySelector('details.estadisticas')).toBeNull();
  });

  it('muestra lo ya guardado y, sin datos, los campos vacíos', async () => {
    const con = await abrir(ronda(CON));
    expect(ETIQUETAS.map(e => con.campo(con.fila(1), e).value)).toEqual(['3', '0', '1', '2', '0', '4']);
    const sin = await abrir(ronda());
    expect(ETIQUETAS.map(e => sin.campo(sin.fila(1), e).value)).toEqual(['', '', '', '', '', '']);
  });

  it('guardar envía las estadísticas junto con el resto de la mesa (vacío = null)', async () => {
    const { fila, campo, escribir, guardar } = await abrir(ronda());
    await escribir(campo(fila(1), ETIQUETAS[0]!), '3');
    await escribir(campo(fila(1), ETIQUETAS[5]!), '4');
    await guardar(fila(1));
    expect(api.llamadas.guardar[0]!.datos.estadisticas).toEqual({ oficiales: { a: 3, b: null }, blindados: { a: null, b: null }, fubar: { a: null, b: 4 } });
  });

  it.each([['100'], ['-1'], ['1.5']])('una cifra no válida («%s») no se envía y muestra un error en la fila', async valor => {
    const { fila, campo, escribir, guardar } = await abrir(ronda());
    await escribir(campo(fila(1), ETIQUETAS[2]!), valor);
    await guardar(fila(1));
    expect(api.llamadas.guardar).toHaveLength(0);
    expect(fila(1).querySelector('[role="alert"]')?.textContent?.trim()).toBe('Las estadísticas deben ser números enteros entre 0 y 99.');
  });

  it('tras guardar, los campos reflejan lo que devuelve el servidor', async () => {
    const { fila, campo, escribir, guardar } = await abrir(ronda());
    await escribir(campo(fila(1), ETIQUETAS[1]!), '7');
    await guardar(fila(1));
    expect(campo(fila(1), ETIQUETAS[1]!).value).toBe('7');
    expect(api.rondas[0]!.mesas[0]!.estadisticas.oficiales.b).toBe(7);
  });
});
