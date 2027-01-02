import { TestBed } from '@angular/core/testing';
import { EstadisticasApi } from '../../../core/api/estadisticas-api';
import { EstadisticasApiMemoria } from '../../../core/api/estadisticas-api.memoria';
import { PreferenciasApi } from '../../../core/api/preferencias-api';
import { PreferenciasApiMemoria } from '../../../core/api/preferencias-api.memoria';
import { Estadisticas, MetricaLista } from '../../../core/models/estadisticas';
import { PREFERENCIAS_POR_DEFECTO } from '../../../core/models/preferencias';
import { EstadisticasPagina } from './estadisticas';

const ETIQUETAS: Array<[string, string]> = [
  ['dados', 'Dados de órdenes'], ['pel', 'Nº de pelotones'], ['inf', 'Pelotones de infantería'], ['ing', 'Pelotones de ingenieros'],
  ['blp', 'Pelotones de blindados'], ['bln', 'Nº de blindados'], ['art', 'Pelotones de artillería'],
  ['pes', 'Pelotones de armas pesadas'], ['rec', 'Pelotones de reconocimiento'], ['cmd', 'Comandantes de compañía'],
];
const metrica = (clave: string, datos: Partial<MetricaLista> = {}): MetricaLista => ({
  clave, etiqueta: ETIQUETAS.find(([k]) => k === clave)![1], n: 0, histograma: [], total: 0, aliados: 0, eje: 0, media: 0, ...datos,
});
/** Caso calculado a mano (mismo que el del backend): 5 jugadores, 2 por bando y uno sin ejército. */
const CASO: Estadisticas = {
  jugadores: 5,
  bandos: { Aliados: 2, Eje: 2, 'Sin ejército': 1 },
  ejercitos: [{ nombre: 'Alemania', n: 2, bando: 'Eje' }, { nombre: 'USA', n: 2, bando: 'Aliados' }],
  metricas: ETIQUETAS.map(([k]) => metrica(k)).map(m =>
    m.clave === 'dados' ? metrica('dados', { n: 4, histograma: [[6, 1], [8, 2], [10, 1]], total: 32, aliados: 16, eje: 16, media: 8 })
    : m.clave === 'pel' ? metrica('pel', { n: 3, histograma: [[3, 1], [4, 1], [5, 1]], total: 12, aliados: 4, eje: 8, media: 4 })
    : m.clave === 'bln' ? metrica('bln', { n: 2, histograma: [[1, 1], [2, 1]], total: 3, aliados: 1, eje: 2, media: 1.5 })
    : m),
};

describe('EstadisticasPagina', () => {
  const abrir = async (datos: Estadisticas = CASO, ajustes: { falla?: boolean; nombre?: string; organizador?: string; fecha?: string; lema?: string; condiciones?: string[] } = {}) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: EstadisticasApi, useClass: EstadisticasApiMemoria }, { provide: PreferenciasApi, useClass: PreferenciasApiMemoria }] });
    const api = TestBed.inject(EstadisticasApi) as EstadisticasApiMemoria;
    api.valor = structuredClone(datos);
    api.cargaFalla = !!ajustes.falla;
    const prefs = {
      ...structuredClone(PREFERENCIAS_POR_DEFECTO),
      nombre: ajustes.nombre ?? 'Torneo de prueba',
      fecha: ajustes.fecha ?? '2027-03-06',
      hoja: {
        ...PREFERENCIAS_POR_DEFECTO.hoja,
        organizador: ajustes.organizador ?? 'Club de prueba',
        lema: ajustes.lema ?? 'Lema de prueba',
        condiciones: ajustes.condiciones ?? ['Listas de 1000 puntos', 'Sin aliados del mismo club'],
      },
    };
    (TestBed.inject(PreferenciasApi) as PreferenciasApiMemoria).valor = prefs as never;
    const fixture = TestBed.createComponent(EstadisticasPagina);
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const texto = (e: Element | null | undefined) => e?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
    const todos = (sel: string) => Array.from(el.querySelectorAll(sel));
    return { fixture, el, texto, todos };
  };

  it('tiene el título «Estadísticas de inicio» y el botón «Imprimir (A4 horizontal)», que llama a window.print; ninguno de los dos se imprime', async () => {
    const { el, texto } = await abrir();
    const h1 = el.querySelector('h1')!;
    expect([h1.textContent?.trim(), h1.classList.contains('noprint')]).toEqual(['Estadísticas de inicio', true]);
    const b = Array.from(el.querySelectorAll('button')).find(x => texto(x) === 'Imprimir (A4 horizontal)') as HTMLButtonElement;
    expect(b.disabled).toBe(false);
    expect(b.closest('.noprint')).not.toBeNull();
    const imprimir = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    b.click();
    expect(imprimir).toHaveBeenCalledTimes(1);
    imprimir.mockRestore();
  });

  it('la cabecera de la hoja lleva torneo, lema, organizador y fecha', async () => {
    const { el, texto } = await abrir();
    const h = el.querySelector('article.hoja header')!;
    expect(texto(h.querySelector('.kicker'))).toBe('INFORME DE INTELIGENCIA');
    expect(texto(h.querySelector('h2'))).toBe('Torneo de prueba');
    expect(texto(h.querySelector('.lema'))).toBe('Lema de prueba');
    expect(texto(h.querySelector('.datos'))).toBe('Club de prueba 06/03/2027');
  });

  it('muestra seis cifras clave: jugadores, bandos y los totales de dados, pelotones y blindados', async () => {
    const { todos, texto } = await abrir();
    expect(todos('ul.kpis li').map(li => [texto(li.querySelector('b')), texto(li.querySelector('span'))])).toEqual([
      ['5', 'Jugadores'], ['2', 'Aliados'], ['2', 'Eje'], ['32', 'Dados de órdenes'], ['12', 'Pelotones'], ['3', 'Blindados'],
    ]);
  });

  it('sin datos en las listas, los totales salen como «—» y no como 0', async () => {
    const vacio: Estadisticas = { ...CASO, metricas: ETIQUETAS.map(([k]) => metrica(k)) };
    const { todos, texto } = await abrir(vacio);
    expect(todos('ul.kpis li').slice(3).map(li => texto(li.querySelector('b')))).toEqual(['—', '—', '—']);
  });

  it('el donut de bandos es una imagen con texto alternativo y su leyenda repite las cifras', async () => {
    const { el, todos, texto } = await abrir();
    const svg = el.querySelector('svg.donut')!;
    expect(svg.getAttribute('role')).toBe('img');
    expect(svg.getAttribute('aria-label')).toBe('Bandos: 2 Aliados y 2 Eje');
    expect(todos('.leyenda li').map(texto)).toEqual(['Aliados 2', 'Eje 2']);
  });

  it('lista los ejércitos con su número de jugadores', async () => {
    const { todos, texto } = await abrir();
    expect(todos('ol.ejercitos li').map(li => [texto(li.querySelector('.nombre')), texto(li.querySelector('b'))])).toEqual([['Alemania', '2'], ['USA', '2']]);
  });

  it('muestra los 8 ejércitos con más jugadores y resume el resto', async () => {
    const muchos = Array.from({ length: 10 }, (_, i) => ({ nombre: `Ejército ${i + 1}`, n: 10 - i, bando: i % 2 ? 'Eje' : 'Aliados' }));
    const { todos, texto, el } = await abrir({ ...CASO, ejercitos: muchos });
    expect(todos('ol.ejercitos li')).toHaveLength(8);
    expect(texto(el.querySelector('.mas-ejercitos'))).toBe('+2 ejércitos más');
  });

  it('sin ejércitos elegidos lo dice', async () => {
    const { el, texto } = await abrir({ ...CASO, ejercitos: [] });
    expect(texto(el.querySelector('.ejercitos-vacio'))).toBe('Sin ejércitos elegidos.');
  });

  it('«Fuerzas por bando» da una fila por métrica con el total de cada bando y «—» si no hay datos; cada fila tiene su escala', async () => {
    const { todos, texto, el } = await abrir();
    const filas = todos('ul.fuerzas li').map(li => [texto(li.querySelector('.etq')), texto(li.querySelector('.alia')), texto(li.querySelector('.eje'))]);
    expect(filas).toHaveLength(10);
    expect(filas[0]).toEqual(['Dados de órdenes', '16', '16']);
    expect(filas[1]).toEqual(['Nº de pelotones', '4', '8']);
    expect(filas[2]).toEqual(['Pelotones de infantería', '—', '—']);
    expect(texto(el.querySelector('.nota-escala'))).toBe('Cada métrica tiene su propia escala: compara los dos bandos dentro de la misma fila.');
  });

  it('un histograma por métrica, con la media y un texto alternativo con todos los valores; sin datos dice «sin datos»', async () => {
    const { todos, texto } = await abrir();
    const h = todos('.histo');
    expect(h).toHaveLength(10);
    expect(texto(h[0]!.querySelector('h4'))).toBe('Dados de órdenes');
    expect(texto(h[0]!.querySelector('em'))).toBe('media 8,0');
    const svg = h[0]!.querySelector('svg')!;
    expect(svg.getAttribute('role')).toBe('img');
    expect(svg.getAttribute('aria-label')).toBe('Dados de órdenes: 6 (1 jugador), 8 (2 jugadores), 10 (1 jugador)');
    expect(svg.querySelectorAll('rect.barra')).toHaveLength(3);
    expect(texto(h[5]!.querySelector('em'))).toBe('media 1,5');
    expect(h[2]!.querySelector('svg')).toBeNull();
    expect(texto(h[2]!.querySelector('.sin-datos'))).toBe('sin datos');
  });

  it('las condiciones del torneo salen como etiquetas en el pie de la hoja', async () => {
    const { todos, texto } = await abrir();
    expect(todos('article.hoja footer .chip').map(texto)).toEqual(['Listas de 1000 puntos', 'Sin aliados del mismo club']);
  });

  it('sin condiciones no hay etiquetas y un aviso que no se imprime lo explica', async () => {
    const { todos, texto } = await abrir(CASO, { condiciones: [] });
    expect(todos('article.hoja footer .chip')).toEqual([]);
    expect(todos('.aviso.info.noprint').map(texto)).toContain('Añade las condiciones del torneo en Preferencias: saldrán al pie del informe.');
  });

  it('avisa (sin imprimirlo) de que falta el nombre del torneo', async () => {
    const { todos, texto } = await abrir(CASO, { nombre: '' });
    expect(todos('.aviso.info.noprint').map(texto)).toContain('Falta el nombre del torneo: el informe saldrá con «Torneo». Escríbelo en Preferencias.');
    expect(texto(todos('article.hoja header h2')[0])).toBe('Torneo');
  });

  it('si ningún jugador tiene datos de lista explica cómo conseguirlos', async () => {
    const { todos, texto } = await abrir({ ...CASO, metricas: ETIQUETAS.map(([k]) => metrica(k)) });
    expect(todos('.aviso.info.noprint').map(texto)).toContain('Ningún jugador tiene datos de lista: impórtalos con el CSV de inscripción (columnas de dados, pelotones, blindados…) para completar el informe.');
  });

  it('sin jugadores dice que todavía no hay nadie inscrito', async () => {
    const { todos, texto } = await abrir({ ...CASO, jugadores: 0, bandos: { Aliados: 0, Eje: 0, 'Sin ejército': 0 }, ejercitos: [], metricas: ETIQUETAS.map(([k]) => metrica(k)) });
    expect(todos('.aviso.info.noprint').map(texto)).toContain('Todavía no hay jugadores inscritos: el informe saldrá vacío.');
  });

  it('los botones y los avisos no se imprimen; la hoja sí', async () => {
    const { el, todos } = await abrir({ ...CASO, ejercitos: [] }, { condiciones: [] });
    for (const a of todos('.aviso')) expect(a.classList.contains('noprint'), a.textContent ?? '').toBe(true);
    for (const b of todos('button')) expect(b.closest('.noprint')).not.toBeNull();
    expect(el.querySelector('article.hoja')!.closest('.noprint')).toBeNull();
  });

  it('si no se puede cargar, muestra una alerta y ninguna hoja', async () => {
    const { el } = await abrir(CASO, { falla: true });
    expect(el.querySelector('p.error[role="alert"]')).not.toBeNull();
    expect(el.querySelector('article.hoja')).toBeNull();
    expect((Array.from(el.querySelectorAll('button')).find(b => b.textContent?.includes('Imprimir')) as HTMLButtonElement).disabled).toBe(true);
  });
});
