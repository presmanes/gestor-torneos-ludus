import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { JugadoresApi } from '../../../core/api/jugadores-api';
import { JugadoresApiMemoria } from '../../../core/api/jugadores-api.memoria';
import { RondasApi } from '../../../core/api/rondas-api';
import { RondasApiMemoria } from '../../../core/api/rondas-api.memoria';
import { DatosMesa, Ronda, SIN_ESTADISTICAS, SIN_RESULTADO } from '../../../core/models/ronda';
import { RondasPagina } from './rondas';

const n = (id: string, nombre: string) => ({ id, nombre });
const conResultado: DatosMesa = { resultado: 'A', dados: { a: 12, b: 7 }, secundario: { a: true, b: false }, estadisticas: { oficiales: { a: null, b: null }, blindados: { a: null, b: null }, fubar: { a: null, b: null } } };
const ronda = (numero: number, ...datos: DatosMesa[]): Ronda => ({
  numero,
  mesas: [
    { mesa: 1, a: n('j1', 'Aldo Pruebas'), b: n('j2', 'Berta Pruebas'), forzada: false, ...(datos[0] ?? SIN_RESULTADO) },
    { mesa: 2, a: n('j3', 'Carlos Pruebas'), b: n('j4', 'Diana Pruebas'), forzada: false, ...(datos[1] ?? SIN_RESULTADO) },
    { mesa: 3, a: n('j5', 'Elena Pruebas'), b: null, forzada: false, ...SIN_RESULTADO },
  ],
});

describe('RondasPagina: resultados de las mesas', () => {
  let api: RondasApiMemoria;

  const abrir = async (rondas: Ronda[], antes?: (a: RondasApiMemoria) => void) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: RondasApi, useClass: RondasApiMemoria }, { provide: JugadoresApi, useClass: JugadoresApiMemoria }] });
    api = TestBed.inject(RondasApi) as RondasApiMemoria;
    api.rondas = structuredClone(rondas);
    antes?.(api);
    const fixture = TestBed.createComponent(RondasPagina);
    const app = TestBed.inject(ApplicationRef);
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const estabilizar = async () => { await app.whenStable(); fixture.detectChanges(); };
    /** Fila de la mesa `mesa` de la ronda `ronda` (las filas de cada ronda van en su `section.ronda`). */
    const fila = (ronda: number, mesa: number) => el.querySelectorAll('section.ronda')[ronda - 1]!.querySelectorAll('ol.mesas > li')[mesa - 1] as HTMLLIElement;
    const campo = (f: HTMLElement, etiqueta: string) => f.querySelector(`[aria-label="${etiqueta}"]`) as HTMLInputElement & HTMLSelectElement;
    const escribir = async (c: HTMLInputElement, v: string) => { c.value = v; c.dispatchEvent(new Event('input')); await estabilizar(); };
    const elegir = async (c: HTMLSelectElement, v: string) => { c.value = v; c.dispatchEvent(new Event('change')); await estabilizar(); };
    const marcar = async (c: HTMLInputElement, v: boolean) => { c.checked = v; c.dispatchEvent(new Event('change')); await estabilizar(); };
    const guardar = async (f: HTMLElement) => { (Array.from(f.querySelectorAll('button')).find(b => b.textContent?.trim() === 'Guardar') as HTMLButtonElement).click(); await estabilizar(); };
    const boton = (texto: string) => Array.from(el.querySelectorAll('button')).find(b => b.textContent?.trim() === texto) as HTMLButtonElement;
    return { fixture, el, estabilizar, fila, campo, escribir, elegir, marcar, guardar, boton };
  };

  it('cada mesa con rival tiene resultado, dados y secundario con nombre accesible; el descanso no tiene controles', async () => {
    const { fila, campo } = await abrir([ronda(1)]);
    const f = fila(1, 1);
    expect(campo(f, 'Resultado de la mesa 1')).not.toBeNull();
    expect(Array.from(campo(f, 'Resultado de la mesa 1').querySelectorAll('option')).map(o => o.textContent?.trim())).toEqual(['Sin resultado', 'Gana Aldo Pruebas', 'Empate', 'Gana Berta Pruebas']);
    for (const e of ['Dados de Aldo Pruebas', 'Dados de Berta Pruebas', 'Objetivo secundario de Aldo Pruebas', 'Objetivo secundario de Berta Pruebas']) expect(campo(f, e), e).not.toBeNull();
    expect(Array.from(f.querySelectorAll('button')).map(b => b.textContent?.trim())).toEqual(['Guardar']);
    const descanso = fila(1, 3);
    expect(descanso.querySelectorAll('input, select, button')).toHaveLength(0);
    expect(descanso.textContent).toContain('Descansa (BYE)');
  });

  it('muestra lo ya guardado en cada campo', async () => {
    const { fila, campo } = await abrir([ronda(1, conResultado)]);
    const f = fila(1, 1);
    expect(campo(f, 'Resultado de la mesa 1').value).toBe('A');
    expect(campo(f, 'Dados de Aldo Pruebas').value).toBe('12');
    expect(campo(f, 'Dados de Berta Pruebas').value).toBe('7');
    expect(campo(f, 'Objetivo secundario de Aldo Pruebas').checked).toBe(true);
    expect(campo(f, 'Objetivo secundario de Berta Pruebas').checked).toBe(false);
  });

  it('guardar envía la ronda, la mesa y los datos completos, y confirma con un aviso de estado en la fila', async () => {
    const { fila, campo, elegir, escribir, marcar, guardar } = await abrir([ronda(1)]);
    const f = fila(1, 1);
    await elegir(campo(f, 'Resultado de la mesa 1'), 'B');
    await escribir(campo(f, 'Dados de Aldo Pruebas'), '10');
    await escribir(campo(f, 'Dados de Berta Pruebas'), '5');
    await marcar(campo(f, 'Objetivo secundario de Aldo Pruebas'), true);
    await guardar(f);
    expect(api.llamadas.guardar).toEqual([{ ronda: 1, mesa: 1, datos: { resultado: 'B', dados: { a: 10, b: 5 }, secundario: { a: true, b: false }, estadisticas: { oficiales: { a: null, b: null }, blindados: { a: null, b: null }, fubar: { a: null, b: null } } } }]);
    expect(f.querySelector('[role="status"]')?.textContent?.trim()).toBe('Mesa guardada.');
    expect(campo(fila(1, 1), 'Dados de Aldo Pruebas').value).toBe('10');
  });

  it('los dados vacíos se envían como null', async () => {
    const { fila, campo, elegir, guardar } = await abrir([ronda(1)]);
    await elegir(campo(fila(1, 2), 'Resultado de la mesa 2'), 'E');
    await guardar(fila(1, 2));
    expect(api.llamadas.guardar[0]!.datos).toEqual({ resultado: 'E', dados: { a: null, b: null }, secundario: { a: false, b: false }, estadisticas: { oficiales: { a: null, b: null }, blindados: { a: null, b: null }, fubar: { a: null, b: null } } });
  });

  it.each([['-1'], ['100'], ['1.5']])('dados no válidos («%s»): no se envía y se avisa', async valor => {
    const { fila, campo, escribir, guardar } = await abrir([ronda(1)]);
    const f = fila(1, 1);
    await escribir(campo(f, 'Dados de Aldo Pruebas'), valor);
    await guardar(f);
    expect(api.llamadas.guardar).toHaveLength(0);
    expect(f.querySelector('p.error[role="alert"]')?.textContent?.trim()).toBe('Los dados deben ser números enteros entre 0 y 99.');
    expect(f.querySelector('[role="status"]')).toBeNull();
  });

  it('un error del servidor se muestra en la fila, conserva lo escrito y no confirma', async () => {
    const { fila, campo, escribir, guardar } = await abrir([ronda(1)], a => { a.fallo = 'La mesa no existe.'; });
    const f = fila(1, 1);
    await escribir(campo(f, 'Dados de Aldo Pruebas'), '8');
    await guardar(f);
    expect(f.querySelector('p.error[role="alert"]')?.textContent?.trim()).toBe('La mesa no existe.');
    expect(campo(f, 'Dados de Aldo Pruebas').value).toBe('8');
    expect(f.querySelector('[role="status"]')).toBeNull();
  });

  it('el botón de la fila queda desactivado mientras se guarda', async () => {
    const { fixture, fila } = await abrir([ronda(1)]);
    const respuesta = new Subject<never>();
    vi.spyOn(api, 'guardarMesa').mockReturnValue(respuesta);
    const b = fila(1, 1).querySelector('button') as HTMLButtonElement;
    b.click();
    fixture.detectChanges();
    expect(b.disabled).toBe(true);
  });

  it('editar después de guardar retira el aviso de «guardada»', async () => {
    const { fila, campo, escribir, guardar } = await abrir([ronda(1)]);
    const f = fila(1, 1);
    await guardar(f);
    expect(f.querySelector('[role="status"]')).not.toBeNull();
    await escribir(campo(f, 'Dados de Aldo Pruebas'), '3');
    expect(f.querySelector('[role="status"]')).toBeNull();
  });

  it('cualquier ronda es editable, no solo la última', async () => {
    const { fila, campo, elegir, guardar } = await abrir([ronda(1, conResultado), ronda(2)]);
    await elegir(campo(fila(1, 1), 'Resultado de la mesa 1'), 'E');
    await guardar(fila(1, 1));
    expect(api.llamadas.guardar.map(l => [l.ronda, l.mesa])).toEqual([[1, 1]]);
  });

  it('«Volver a sortear» y «Borrar ronda» están activos si la última ronda no tiene resultados', async () => {
    const { el, boton } = await abrir([ronda(1)]);
    expect(boton('Volver a sortear').disabled).toBe(false);
    expect(boton('Borrar ronda').disabled).toBe(false);
    expect(el.textContent).not.toContain('ya tiene resultados');
  });

  it('si la última ronda ya tiene resultados, ambos botones están desactivados y se explica', async () => {
    const { el, boton } = await abrir([ronda(1, conResultado)]);
    expect(boton('Volver a sortear').disabled).toBe(true);
    expect(boton('Borrar ronda').disabled).toBe(true);
    expect(el.textContent).toContain('Esta ronda ya tiene resultados: no se puede volver a sortear ni borrar.');
  });

  it('guardar el primer resultado desactiva los botones y quitar el último los vuelve a activar', async () => {
    const { fila, campo, elegir, guardar, boton } = await abrir([ronda(1)]);
    await elegir(campo(fila(1, 1), 'Resultado de la mesa 1'), 'A');
    await guardar(fila(1, 1));
    expect(boton('Volver a sortear').disabled).toBe(true);
    await elegir(campo(fila(1, 1), 'Resultado de la mesa 1'), '');
    await guardar(fila(1, 1));
    expect(boton('Volver a sortear').disabled).toBe(false);
    expect(boton('Borrar ronda').disabled).toBe(false);
  });

  it('solo cuentan los resultados de la última ronda: una ronda anterior con resultados no bloquea', async () => {
    const { boton } = await abrir([ronda(1, conResultado), ronda(2)]);
    expect(boton('Volver a sortear').disabled).toBe(false);
  });

  it('dados y secundario sin resultado no bloquean el resorteo (solo cuenta el resultado)', async () => {
    const soloDados: DatosMesa = { resultado: '', dados: { a: 3, b: null }, secundario: { a: true, b: false }, estadisticas: SIN_ESTADISTICAS };
    const { boton } = await abrir([ronda(1, soloDados)]);
    expect(boton('Volver a sortear').disabled).toBe(false);
  });
});
