import { TestBed } from '@angular/core/testing';
import { ClasificacionApi } from '../../../core/api/clasificacion-api';
import { ClasificacionApiMemoria } from '../../../core/api/clasificacion-api.memoria';
import { FilaClasificacion } from '../../../core/models/clasificacion';
import { ClasificacionPagina } from './clasificacion';

const fila = (posicion: number, nombre: string, extra: Partial<FilaClasificacion> = {}): FilaClasificacion => ({
  posicion, jugador: { id: `p${posicion}`, nombre, club: 'Club Alfa', ejercito: 'Alemania', bando: 'Eje' }, baja: false,
  puntos: 0, victorias: 0, empates: 0, derrotas: 0, descansos: 0, dados: { favor: 0, contra: 0, diferencia: 0 }, secundario: 0, coef: 0, ...extra,
});

const CON_DATOS: FilaClasificacion[] = [
  fila(1, 'Aldo Pruebas', { puntos: 5, victorias: 1, empates: 1, dados: { favor: 15, contra: 9, diferencia: 6 }, secundario: 1, coef: 4 / 3 }),
  fila(2, 'Berta Pruebas', { puntos: 3, victorias: 1, derrotas: 1, dados: { favor: 7, contra: 10, diferencia: -3 }, baja: true, jugador: { id: 'p2', nombre: 'Berta Pruebas', club: '', ejercito: '', bando: '' } }),
  fila(3, 'Carlos Pruebas', { puntos: 0, derrotas: 2, dados: { favor: 2, contra: 11, diferencia: -9 } }),
];

describe('ClasificacionPagina', () => {
  const abrir = async (filas: FilaClasificacion[], antes?: (a: ClasificacionApiMemoria) => void) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: ClasificacionApi, useClass: ClasificacionApiMemoria }] });
    const api = TestBed.inject(ClasificacionApi) as ClasificacionApiMemoria;
    api.filas = structuredClone(filas);
    antes?.(api);
    const fixture = TestBed.createComponent(ClasificacionPagina);
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const celdas = (f: Element) => Array.from(f.querySelectorAll(':scope > *')).map(c => c.textContent?.replace(/\s+/g, ' ').trim());
    return { api, el, filas: () => Array.from(el.querySelectorAll('ol.clasif > li')), celdas };
  };

  it('título «Clasificación completa» y etiquetas de los valores', async () => {
    const { el, filas } = await abrir(CON_DATOS);
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Clasificación completa');
    expect(Array.from(filas()[0]!.querySelectorAll('[data-etiqueta]')).map(c => c.getAttribute('data-etiqueta'))).toEqual(
      ['Pts', 'V', 'E', 'D', 'Dif. dados', 'A favor', 'En contra', 'Sec.', 'Coef.']);
  });

  it('una fila por jugador, en el orden del servidor, con todas las columnas', async () => {
    const { filas, celdas } = await abrir(CON_DATOS);
    expect(filas()).toHaveLength(3);
    expect(celdas(filas()[0]!)).toEqual(['1', 'Aldo Pruebas', 'Alemania', 'Eje', '5', '1', '1', '0', '6', '15', '9', '1', '1.33']);
    expect(celdas(filas()[2]!)).toEqual(['3', 'Carlos Pruebas', 'Alemania', 'Eje', '0', '0', '0', '2', '-9', '2', '11', '0', '0.00']);
  });

  it('el coef se muestra con 2 decimales', async () => {
    const { filas, celdas } = await abrir([fila(1, 'Aldo Pruebas', { puntos: 3, victorias: 1, coef: 1 })]);
    expect(celdas(filas()[0]!).at(-1)).toBe('1.00');
  });

  it('una baja se marca «(baja)» y sin ejército ni bando se muestra «—»', async () => {
    const { filas, celdas } = await abrir(CON_DATOS);
    const c = celdas(filas()[1]!);
    expect(c[1]).toBe('Berta Pruebas (baja)');
    expect([c[2], c[3]]).toEqual(['—', '—']);
  });

  it('los nombres se muestran como texto, no como HTML', async () => {
    const { el } = await abrir([fila(1, '<b>Negrita</b>', { puntos: 3, victorias: 1 })]);
    expect(el.querySelector('ol.clasif > li > :nth-child(2) b')).toBeNull();
    expect(el.querySelector('ol.clasif')?.textContent).toContain('<b>Negrita</b>');
  });

  it('la nota del orden provisional y el aviso de «sin resultados» son paneles de información destacados', async () => {
    const { el } = await abrir([fila(1, 'Aldo Pruebas')]);
    expect(el.querySelector('p.nota')?.classList.contains('info')).toBe(true);
    expect(el.querySelector('p[role="status"]')?.classList.contains('info')).toBe(true);
  });

  it('tiene una fila de títulos de columna (decorativa, porque cada cifra ya lleva su etiqueta)', async () => {
    const { el } = await abrir(CON_DATOS);
    const cab = el.querySelector('.cabecera-cols');
    expect(cab?.getAttribute('aria-hidden')).toBe('true');
    expect(Array.from(cab!.children).map(c => c.textContent?.trim())).toEqual(
      ['Pos', 'Jugador', 'Ejército', 'Bando', 'Pts', 'V', 'E', 'D', 'Dif. dados', 'A favor', 'En contra', 'Sec.', 'Coef.']);
  });

  it('explica el orden real (provisional) bajo el listado', async () => {
    const { el } = await abrir(CON_DATOS);
    const nota = el.querySelector('p.nota')?.textContent?.replace(/\s+/g, ' ').trim();
    expect(nota).toContain('puntos');
    expect(nota).toContain('diferencia de dados');
    expect(nota).toContain('coeficiente');
    expect(nota).toContain('nombre');
    expect(nota).toContain('provisional');
  });

  it('sin jugadores: «Sin jugadores.» y sin listado', async () => {
    const { el } = await abrir([]);
    expect(el.textContent).toContain('Sin jugadores.');
    expect(el.querySelector('ol.clasif')).toBeNull();
  });

  it('con jugadores pero sin resultados avisa «Todavía no hay resultados.» y muestra el listado', async () => {
    const { el, filas } = await abrir([fila(1, 'Aldo Pruebas'), fila(2, 'Berta Pruebas')]);
    expect(el.querySelector('p[role="status"]')?.textContent?.trim()).toBe('Todavía no hay resultados.');
    expect(filas()).toHaveLength(2);
  });

  it('con resultados no aparece el aviso de «sin resultados»', async () => {
    const { el } = await abrir(CON_DATOS);
    expect(el.textContent).not.toContain('Todavía no hay resultados.');
  });

  it('un descanso cuenta como actividad: no se avisa de «sin resultados»', async () => {
    const { el } = await abrir([fila(1, 'Aldo Pruebas', { puntos: 3, descansos: 1 })]);
    expect(el.textContent).not.toContain('Todavía no hay resultados.');
  });

  it('si falla la carga muestra un error y no el listado', async () => {
    const { el } = await abrir(CON_DATOS, a => { a.cargaFalla = true; });
    expect(el.querySelector('p.error[role="alert"]')?.textContent?.trim()).toBe('No se pudo cargar la clasificación. Recarga la página e inténtalo de nuevo.');
    expect(el.querySelector('ol.clasif')).toBeNull();
    expect(el.textContent).not.toContain('Sin jugadores.');
  });

  it('el listado tiene un título accesible para lectores de pantalla', async () => {
    const { el } = await abrir(CON_DATOS);
    expect(el.querySelector('ol.clasif')?.getAttribute('aria-label')).toBe('Clasificación del torneo');
  });
});
