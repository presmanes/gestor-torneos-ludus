import { OverlayContainer } from '@angular/cdk/overlay';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject, firstValueFrom } from 'rxjs';
import { JugadoresApi } from '../../../core/api/jugadores-api';
import { JugadoresApiMemoria } from '../../../core/api/jugadores-api.memoria';
import { ResultadoSorteo, RondasApi } from '../../../core/api/rondas-api';
import { RondasApiMemoria } from '../../../core/api/rondas-api.memoria';
import { Ronda, SIN_RESULTADO } from '../../../core/models/ronda';
import { RondasPagina } from './rondas';

const n = (id: string, nombre: string) => ({ id, nombre });
const RONDA_1: Ronda = {
  numero: 1,
  mesas: [
    { mesa: 1, a: n('j1', 'Aldo Pruebas'), b: n('j2', 'Berta Pruebas'), forzada: true, ...SIN_RESULTADO },
    { mesa: 2, a: n('j3', 'Carlos Pruebas'), b: n('j4', 'Diana Pruebas'), forzada: false, ...SIN_RESULTADO },
    { mesa: 3, a: n('j5', 'Elena Pruebas'), b: null, forzada: false, ...SIN_RESULTADO },
  ],
};
const RONDA_2: Ronda = { numero: 2, mesas: [{ mesa: 1, a: n('j2', 'Berta Pruebas'), b: n('j3', 'Carlos Pruebas'), forzada: false, ...SIN_RESULTADO }] };

describe('RondasPagina', () => {
  let rondas: RondasApiMemoria;
  let jugadores: JugadoresApiMemoria;

  const abrir = async (opciones: { rondas?: Ronda[]; bajas?: number; antes?: (api: RondasApiMemoria) => void } = {}) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: RondasApi, useClass: RondasApiMemoria }, { provide: JugadoresApi, useClass: JugadoresApiMemoria }] });
    rondas = TestBed.inject(RondasApi) as RondasApiMemoria;
    jugadores = TestBed.inject(JugadoresApi) as JugadoresApiMemoria;
    rondas.rondas = structuredClone(opciones.rondas ?? []);
    const todos = await firstValueFrom(jugadores.listar());
    for (const j of todos.slice(0, opciones.bajas ?? 0)) await firstValueFrom(jugadores.marcarBaja(j.id, true));
    opciones.antes?.(rondas);
    return { ...(await montar()), todos };
  };

  const montar = async () => {
    const fixture = TestBed.createComponent(RondasPagina);
    const app = TestBed.inject(ApplicationRef);
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const overlay = TestBed.inject(OverlayContainer).getContainerElement();
    const estabilizar = async () => { await app.whenStable(); fixture.detectChanges(); };
    const botones = (raiz: ParentNode = el) => Array.from(raiz.querySelectorAll('button'));
    const boton = (texto: string, raiz: ParentNode = el) => botones(raiz).find(b => b.textContent?.trim() === texto) as HTMLButtonElement;
    const pulsar = async (texto: string, raiz: ParentNode = el) => {
      const b = boton(texto, raiz);
      if (!b) throw new Error(`No hay botón «${texto}»: ${botones(raiz).map(x => x.textContent?.trim()).join(' | ')}`);
      b.click();
      await estabilizar();
    };
    const elegir = async (nombre: string, valor: string) => {
      const s = el.querySelector(`select[name="${nombre}"]`) as HTMLSelectElement;
      s.value = valor;
      s.dispatchEvent(new Event('change'));
      await estabilizar();
    };
    const secciones = () => Array.from(el.querySelectorAll('section.ronda'));
    return { fixture, el, overlay, estabilizar, boton, botones, pulsar, elegir, secciones };
  };

  it('es la página «Rondas»; sin rondas lo dice y ofrece sortear la ronda 1 con los jugadores activos', async () => {
    const { el, boton, todos } = await abrir();
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Rondas');
    expect(el.textContent).toContain('Todavía no hay rondas.');
    expect(el.querySelector('h2.sorteo')?.textContent?.trim()).toBe('Sortear ronda 1');
    expect(boton('Sortear ronda 1').disabled).toBe(false);
    expect(el.textContent).toContain(`${todos.length} jugadores activos`);
  });

  it('muestra cada ronda con sus mesas, el descanso como «Descansa (BYE)» y las mesas fijadas marcadas', async () => {
    const { el, secciones } = await abrir({ rondas: [RONDA_1, RONDA_2] });
    expect(secciones().map(s => s.querySelector('h2')?.textContent?.trim())).toEqual(['Ronda 1', 'Ronda 2']);
    const filas = Array.from(secciones()[0]!.querySelectorAll('ol.mesas > li')).map(f => Array.from(f.querySelectorAll(':scope > *')).map(c => c.textContent?.replace(/\s+/g, ' ').trim()));
    // Las tres primeras celdas son el emparejamiento; el resto son los campos de resultado (ver rondas-resultados.spec.ts).
    expect(filas[0]!.slice(0, 3)).toEqual(['1 fijado', 'Aldo Pruebas', 'Berta Pruebas']);
    expect(filas[1]!.slice(0, 3)).toEqual(['2', 'Carlos Pruebas', 'Diana Pruebas']);
    expect(filas[2]![1]).toBe('Elena Pruebas');
    expect(filas[2]![2]).toContain('Descansa (BYE)');
    expect(filas.map(f => f.length)).toEqual([10, 10, 4]);
    expect(secciones()[0]!.querySelectorAll('.fijado')).toHaveLength(1);
    expect(el.querySelector('h2.sorteo')?.textContent?.trim()).toBe('Generar ronda 3');
  });

  it('solo la última ronda ofrece «Volver a sortear» y «Borrar ronda»', async () => {
    const { secciones } = await abrir({ rondas: [RONDA_1, RONDA_2] });
    // Solo los botones de la cabecera de la ronda: cada mesa con rival lleva además su «Guardar».
    const textos = (i: number) => Array.from(secciones()[i]!.querySelectorAll('.cabecera-ronda button')).map(b => b.textContent?.trim());
    expect(textos(0)).toEqual([]);
    expect(textos(1)).toEqual(['Volver a sortear', 'Borrar ronda']);
  });

  it('sortear: envía los datos, añade la ronda y muestra los avisos del sorteo', async () => {
    const { secciones, pulsar, el } = await abrir({ antes: a => { a.avisos = ['Mismo club (Club Alfa): Aldo Pruebas vs Berta Pruebas.']; } });
    await pulsar('Sortear ronda 1');
    expect(rondas.llamadas.sortear).toEqual([{ fijados: [], confirmarSinResultados: false }]);
    expect(secciones()).toHaveLength(1);
    const aviso = el.querySelector('[role="status"]');
    expect(aviso?.textContent).toContain('Avisos del último sorteo');
    expect(aviso?.querySelectorAll('li')[0]?.textContent?.trim()).toBe('Mismo club (Club Alfa): Aldo Pruebas vs Berta Pruebas.');
    expect(el.querySelector('h2.sorteo')?.textContent?.trim()).toBe('Generar ronda 2');
  });

  it('sin avisos no aparece el recuadro de avisos', async () => {
    const { el, pulsar } = await abrir();
    await pulsar('Sortear ronda 1');
    expect(el.querySelector('[role="status"]')).toBeNull();
  });

  it('fijar dos jugadores: aparece en la lista, se envía en el sorteo y se limpia al terminar', async () => {
    const { el, todos, elegir, pulsar } = await abrir();
    const [a, b] = todos;
    await elegir('fijarA', a!.id);
    await elegir('fijarB', b!.id);
    await pulsar('Fijar');
    expect(el.querySelectorAll('.fijados li')).toHaveLength(1);
    expect(el.querySelector('.fijados li')?.textContent).toContain(`${a!.nombre} vs ${b!.nombre}`);
    await pulsar('Sortear ronda 1');
    expect(rondas.llamadas.sortear[0]!.fijados).toEqual([[a!.id, b!.id]]);
    expect(el.querySelectorAll('.fijados li')).toHaveLength(0);
  });

  it('fijar un descanso se envía con null', async () => {
    const { todos, elegir, pulsar } = await abrir();
    await elegir('fijarA', todos[0]!.id);
    await elegir('fijarB', 'descansa');
    await pulsar('Fijar');
    await pulsar('Sortear ronda 1');
    expect(rondas.llamadas.sortear[0]!.fijados).toEqual([[todos[0]!.id, null]]);
  });

  it('quitar un fijado lo elimina de la lista', async () => {
    const { el, todos, elegir, pulsar, estabilizar } = await abrir();
    await elegir('fijarA', todos[0]!.id);
    await elegir('fijarB', todos[1]!.id);
    await pulsar('Fijar');
    (el.querySelector('.fijados li button') as HTMLButtonElement).click();
    await estabilizar();
    expect(el.querySelectorAll('.fijados li')).toHaveLength(0);
  });

  it.each([
    ['sin elegir ningún jugador', () => [], 'Elige dos jugadores.'],
    ['con el mismo jugador dos veces', (t: string[]) => [t[0]!, t[0]!], 'Elige dos jugadores distintos.'],
  ])('fijar %s no se añade y avisa', async (_caso, eleccion, mensaje) => {
    const { el, todos, elegir, pulsar } = await abrir();
    const [a, b] = eleccion(todos.map(j => j.id));
    if (a) await elegir('fijarA', a);
    if (b) await elegir('fijarB', b);
    await pulsar('Fijar');
    expect(el.querySelectorAll('.fijados li')).toHaveLength(0);
    expect(el.querySelector('p.error[role="alert"]')?.textContent?.trim()).toBe(mensaje);
  });

  it('un jugador que ya está en un fijado no se puede fijar otra vez', async () => {
    const { el, todos, elegir, pulsar } = await abrir();
    await elegir('fijarA', todos[0]!.id);
    await elegir('fijarB', todos[1]!.id);
    await pulsar('Fijar');
    await elegir('fijarA', todos[0]!.id);
    await elegir('fijarB', todos[2]!.id);
    await pulsar('Fijar');
    expect(el.querySelectorAll('.fijados li')).toHaveLength(1);
    expect(el.querySelector('p.error[role="alert"]')?.textContent?.trim()).toBe('Alguno de ellos ya está en un emparejamiento fijado.');
  });

  it('los jugadores de baja no se pueden elegir para fijar', async () => {
    const { el, todos } = await abrir({ bajas: 2 });
    const opciones = Array.from(el.querySelectorAll('select[name="fijarA"] option')).map(o => (o as HTMLOptionElement).value).filter(Boolean);
    expect(opciones).toEqual(todos.slice(2).map(j => j.id));
    expect(el.textContent).toContain(`${todos.length - 2} jugadores activos`);
  });

  it('un error del servidor se muestra en un aviso accesible y no añade la ronda', async () => {
    const { el, secciones, pulsar } = await abrir({ antes: a => { a.fallo = 'Hacen falta al menos 2 jugadores activos.'; } });
    await pulsar('Sortear ronda 1');
    expect(el.querySelector('p.error[role="alert"]')?.textContent?.trim()).toBe('Hacen falta al menos 2 jugadores activos.');
    expect(secciones()).toHaveLength(0);
  });

  it('con la ronda anterior sin resultados pide confirmación; Cancelar no sortea', async () => {
    const { overlay, secciones, pulsar } = await abrir({ rondas: [RONDA_1], antes: a => { a.exigeConfirmacion = true; } });
    await pulsar('Generar ronda 2');
    expect(overlay.querySelector('[role="alertdialog"]')?.textContent).toContain('sin resultado');
    await pulsar('Cancelar', overlay);
    expect(rondas.llamadas.sortear).toHaveLength(1);
    expect(secciones()).toHaveLength(1);
  });

  it('confirmar vuelve a sortear con confirmarSinResultados y añade la ronda', async () => {
    const { overlay, secciones, pulsar } = await abrir({ rondas: [RONDA_1], antes: a => { a.exigeConfirmacion = true; } });
    await pulsar('Generar ronda 2');
    await pulsar('Sortear igualmente', overlay);
    expect(rondas.llamadas.sortear.map(o => o.confirmarSinResultados)).toEqual([false, true]);
    expect(secciones()).toHaveLength(2);
  });

  it('Volver a sortear pide otra ronda a la API, conserva el número y muestra los avisos', async () => {
    const { el, secciones, pulsar } = await abrir({ rondas: [RONDA_1, RONDA_2], antes: a => { a.avisos = ['REPETIDO: aviso de prueba']; } });
    await pulsar('Volver a sortear');
    expect(rondas.llamadas.resortear).toBe(1);
    expect(secciones()).toHaveLength(2);
    expect(secciones()[1]!.querySelector('h2')?.textContent?.trim()).toBe('Ronda 2');
    expect(el.querySelector('[role="status"]')?.textContent).toContain('REPETIDO: aviso de prueba');
  });

  it('Volver a sortear con error del servidor lo muestra y deja la ronda como estaba', async () => {
    const { el, secciones, pulsar } = await abrir({ rondas: [RONDA_1], antes: a => { a.fallo = 'La ronda ya tiene resultados.'; } });
    await pulsar('Volver a sortear');
    expect(el.querySelector('p.error[role="alert"]')?.textContent?.trim()).toBe('La ronda ya tiene resultados.');
    expect(secciones()).toHaveLength(1);
  });

  it('Borrar ronda pide confirmación nombrando la ronda; Cancelar no borra', async () => {
    const { overlay, secciones, pulsar } = await abrir({ rondas: [RONDA_1, RONDA_2] });
    await pulsar('Borrar ronda');
    expect(overlay.querySelector('[role="alertdialog"]')?.textContent).toContain('¿Borrar la ronda 2?');
    await pulsar('Cancelar', overlay);
    expect(rondas.llamadas.borrar).toBe(0);
    expect(secciones()).toHaveLength(2);
  });

  it('confirmar el borrado quita la última ronda', async () => {
    const { overlay, secciones, pulsar, el } = await abrir({ rondas: [RONDA_1, RONDA_2] });
    await pulsar('Borrar ronda');
    await pulsar('Borrar', overlay);
    expect(rondas.llamadas.borrar).toBe(1);
    expect(secciones()).toHaveLength(1);
    expect(el.querySelector('h2.sorteo')?.textContent?.trim()).toBe('Generar ronda 2');
  });

  it('si el servidor rechaza el borrado, lo muestra y la ronda sigue ahí', async () => {
    const { overlay, secciones, pulsar, el } = await abrir({ rondas: [RONDA_1], antes: a => { a.fallo = 'La ronda ya tiene resultados.'; } });
    await pulsar('Borrar ronda');
    await pulsar('Borrar', overlay);
    expect(el.querySelector('p.error[role="alert"]')?.textContent?.trim()).toBe('La ronda ya tiene resultados.');
    expect(secciones()).toHaveLength(1);
  });

  it('con menos de 2 jugadores activos no deja sortear y lo explica', async () => {
    const { el, boton } = await abrir({ bajas: 8 });
    expect(el.textContent).toContain('1 jugador activo');
    expect(boton('Sortear ronda 1').disabled).toBe(true);
    expect(el.textContent).toContain('Hacen falta al menos 2 jugadores activos.');
  });

  it('con 15 rondas no deja sortear y lo explica', async () => {
    const quince = Array.from({ length: 15 }, (_, i) => ({ ...RONDA_2, numero: i + 1 }));
    const { el, boton } = await abrir({ rondas: quince });
    expect(boton('Generar ronda 16').disabled).toBe(true);
    expect(el.textContent).toContain('Se ha alcanzado el máximo de 15 rondas.');
  });

  it('el botón queda desactivado mientras se sortea y se reactiva al terminar', async () => {
    const { fixture, boton } = await abrir();
    const respuesta = new Subject<ResultadoSorteo>();
    vi.spyOn(rondas, 'sortear').mockReturnValue(respuesta);
    boton('Sortear ronda 1').click();
    fixture.detectChanges();
    expect(boton('Sortear ronda 1').disabled).toBe(true);
    respuesta.next({ ok: false, error: 'x' });
    respuesta.complete();
    fixture.detectChanges();
    expect(boton('Sortear ronda 1').disabled).toBe(false);
  });

  it('si no se pueden cargar las rondas, lo dice en un aviso y no deja sortear', async () => {
    const { el, boton } = await abrir({ antes: a => { a.cargaFalla = true; } });
    expect(el.querySelector('p.error[role="alert"]')?.textContent).toContain('No se pudieron cargar');
    expect(boton('Sortear ronda 1').disabled).toBe(true);
  });
});
