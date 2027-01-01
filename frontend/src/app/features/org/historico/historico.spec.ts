import { OverlayContainer } from '@angular/cdk/overlay';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HistoricoApi } from '../../../core/api/historico-api';
import { ESTADISTICAS_VACIAS, HistoricoApiMemoria } from '../../../core/api/historico-api.memoria';
import { DetalleRegistro, EstadisticasHistorico, ResumenRegistro } from '../../../core/models/historico';
import { ArchivosLocales } from '../../../core/archivos-locales';
import { HistoricoPagina } from './historico';

/** No descarga nada de verdad: guarda lo que se le pide. Leer archivos es lo real (`File.text()`). */
class ArchivosFalsos extends ArchivosLocales {
  descargas: Array<{ nombre: string; contenido: string; tipo: string }> = [];
  override descargar(nombre: string, contenido: string, tipo = 'application/json'): void { this.descargas.push({ nombre, contenido, tipo }); }
}

const R1: ResumenRegistro = { id: 'h1', nombre: 'Torneo de primavera', fecha: '2026-03-07', anio: '2026', organizador: 'Persona Uno', guardadoEn: '2026-03-08T10:00:00.000Z', jugadores: 4, campeon: 'Ana Prueba' };
const R2: ResumenRegistro = { id: 'h2', nombre: 'Torneo de invierno', fecha: '', anio: '2027', organizador: '', guardadoEn: '2027-01-11T10:00:00.000Z', jugadores: 1, campeon: null };
const STATS: EstadisticasHistorico = {
  anios: ['2027', '2026'], torneos: 2, participaciones: 5, jugadores: 3, partidas: 6,
  bando: { aliados: 1, eje: 2, empates: 3, espejo: 0 },
  ejercitos: [{ nombre: 'Alemania', bando: 'Eje', participaciones: 3, victorias: 2, empates: 1, derrotas: 0, porcentaje: 2 / 3 }],
  palmares: [{ nombre: 'Ana Prueba', torneos: 2, victorias: 3, empates: 1, derrotas: 0, puntos: 10, titulos: 1, podios: 2, mejorPuesto: 1, ejercito: 'Alemania', porcentaje: 0.75 }],
  ultimo: R2,
};
const DETALLE: DetalleRegistro = {
  id: 'h1', name: 'Torneo de primavera', date: '2026-03-07', year: '2026', organizer: 'Persona Uno',
  standings: [
    { rank: 1, name: 'Ana Prueba', club: 'Club Uno', nacion: 'Alemania', bando: 'Eje', baja: false, pts: 7, w: 2, d: 1, l: 0, diff: 5 },
    { rank: 2, name: 'Berto <b>Muestra</b>', club: '', nacion: '', bando: '', baja: true, pts: 0, w: 0, d: 0, l: 3, diff: -5 },
  ],
};

describe('HistoricoPagina', () => {
  let api: HistoricoApiMemoria;
  let archivos: ArchivosFalsos;

  const abrir = async (antes: (a: HistoricoApiMemoria) => void = a => { a.registros = [structuredClone(R1), structuredClone(R2)]; a.estadisticasDe = structuredClone(STATS); a.detalles.set('h1', structuredClone(DETALLE)); }) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: HistoricoApi, useClass: HistoricoApiMemoria }, { provide: ArchivosLocales, useClass: ArchivosFalsos }] });
    api = TestBed.inject(HistoricoApi) as HistoricoApiMemoria;
    archivos = TestBed.inject(ArchivosLocales) as ArchivosFalsos;
    antes(api);
    const fixture = TestBed.createComponent(HistoricoPagina);
    const app = TestBed.inject(ApplicationRef);
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const overlay = TestBed.inject(OverlayContainer).getContainerElement();
    const estabilizar = async () => { await app.whenStable(); fixture.detectChanges(); };
    const botones = (raiz: ParentNode = el) => Array.from(raiz.querySelectorAll('button'));
    const porEtiqueta = (etiqueta: string, raiz: ParentNode = el) => botones(raiz).find(b => b.textContent?.trim() === etiqueta || b.getAttribute('aria-label') === etiqueta) as HTMLButtonElement;
    const pulsar = async (etiqueta: string, raiz: ParentNode = el) => {
      const b = porEtiqueta(etiqueta, raiz);
      if (!b) throw new Error(`No hay botón «${etiqueta}»: ${botones(raiz).map(x => x.getAttribute('aria-label') ?? x.textContent?.trim()).join(' | ')}`);
      b.click();
      await estabilizar();
    };
    const escribir = async (nombre: string, valor: string, raiz: ParentNode = el) => {
      const i = raiz.querySelector(`[name="${nombre}"]`) as HTMLInputElement | HTMLSelectElement;
      i.value = valor;
      i.dispatchEvent(new Event(i instanceof HTMLSelectElement ? 'change' : 'input'));
      await estabilizar();
    };
    const filas = (tabla: string) => Array.from(el.querySelectorAll(`table[aria-label="${tabla}"] tbody tr`)).map(tr => Array.from(tr.querySelectorAll('td')).map(td => td.textContent?.trim()));
    const elegirArchivo = async (texto: string) => {
      const input = el.querySelector('input[name="archivo"]') as HTMLInputElement;
      Object.defineProperty(input, 'files', { value: [new File([texto], 'historico.json', { type: 'application/json' })], configurable: true });
      input.dispatchEvent(new Event('change'));
      for (let i = 0; i < 4; i++) { await new Promise(r => setTimeout(r, 0)); await estabilizar(); }
    };
    return { fixture, el, overlay, estabilizar, pulsar, escribir, filas, porEtiqueta, elegirArchivo };
  };

  it('es la página «Histórico»; sin registros lo dice y no pinta tablas', async () => {
    const { el } = await abrir(() => undefined);
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Histórico');
    expect(el.textContent).toContain('Todavía no hay torneos archivados.');
    expect(el.querySelector('table')).toBeNull();
  });

  it('muestra los totales y las victorias por bando', async () => {
    const { el } = await abrir();
    const texto = el.querySelector('.kpis')!.textContent!.replace(/\s+/g, ' ');
    for (const t of ['Torneos 2', 'Participaciones 5', 'Jugadores 3', 'Partidas 6', 'Victorias Aliados 1', 'Victorias Eje 2', 'Empates 3', 'Espejo 0']) expect(texto).toContain(t);
  });

  it('lista los torneos (fecha vacía y campeón nulo como «—») con los porcentajes como %', async () => {
    const { filas } = await abrir();
    expect(filas('Torneos archivados')).toEqual([
      ['Torneo de primavera', '2026-03-07', 'Persona Uno', '4', 'Ana Prueba', 'VerEditarBorrar'],
      ['Torneo de invierno', '—', '—', '1', '—', 'VerEditarBorrar'],
    ]);
  });

  it('palmarés y ranking de ejércitos con sus columnas y el porcentaje redondeado', async () => {
    const { filas } = await abrir();
    expect(filas('Palmarés por jugador')).toEqual([['Ana Prueba', '2', '3', '1', '0', '10', '1', '2', '1', 'Alemania', '75 %']]);
    expect(filas('Ranking de ejércitos')).toEqual([['Alemania', 'Eje', '3', '2', '1', '0', '67 %']]);
  });

  it('el selector de año ofrece «Todos» y los años de las estadísticas; al elegir uno se recarga con ese año', async () => {
    const { el, escribir } = await abrir();
    const opciones = Array.from(el.querySelectorAll('select[name="anio"] option')).map(o => (o as HTMLOptionElement).value);
    expect(opciones).toEqual(['', '2027', '2026']);
    api.consultas.length = 0;
    await escribir('anio', '2026');
    expect(api.consultas.map(c => [c.que, c.anio]).sort()).toEqual([['estadisticas', '2026'], ['listar', '2026']]);
  });

  it('la carga inicial pide todo (sin año) y, si falla, avisa y no pinta datos', async () => {
    const { el } = await abrir(a => { a.cargaFalla = true; });
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('No se pudo cargar el histórico');
    expect(el.querySelector('table')).toBeNull();
    expect(el.querySelector('.kpis')).toBeNull();
  });

  it('«Ver» muestra la clasificación del registro con los nombres como texto; «Cerrar detalle» la oculta', async () => {
    const { el, pulsar, filas } = await abrir();
    await pulsar('Ver Torneo de primavera');
    expect(el.querySelector('section.detalle h2')?.textContent).toContain('Torneo de primavera');
    expect(filas('Clasificación del torneo archivado')).toEqual([
      ['1', 'Ana Prueba', 'Club Uno', 'Alemania', 'Eje', '7', '2', '1', '0', '5'],
      ['2', 'Berto <b>Muestra</b> (baja)', '—', '—', '—', '0', '0', '0', '3', '-5'],
    ]);
    expect(el.querySelector('section.detalle td:nth-child(2) b')).toBeNull();
    await pulsar('Cerrar detalle');
    expect(el.querySelector('section.detalle')).toBeNull();
  });

  it('si falla cargar el detalle lo dice sin ocultar el resto', async () => {
    const { el, pulsar } = await abrir();
    await pulsar('Ver Torneo de invierno');
    expect(el.querySelector('section.detalle [role="alert"]')?.textContent).toContain('No se pudo cargar el detalle');
    expect(el.querySelector('table[aria-label="Torneos archivados"]')).not.toBeNull();
  });

  it('«Editar» abre un diálogo con nombre y fecha; al guardar envía los datos, lo cierra y recarga', async () => {
    const { el, overlay, pulsar, escribir, filas } = await abrir();
    await pulsar('Editar Torneo de primavera');
    expect((overlay.querySelector('[name="nombre"]') as HTMLInputElement).value).toBe('Torneo de primavera');
    expect((overlay.querySelector('[name="fecha"]') as HTMLInputElement).value).toBe('2026-03-07');
    await escribir('nombre', 'Torneo renombrado', overlay);
    await escribir('fecha', '2028-01-02', overlay);
    await pulsar('Guardar', overlay);
    expect(api.ediciones).toEqual([{ id: 'h1', nombre: 'Torneo renombrado', fecha: '2028-01-02' }]);
    expect(filas('Torneos archivados')[0]![0]).toBe('Torneo renombrado');
    expect(el.querySelector('[role="status"]')?.textContent).toContain('Registro actualizado.');
  });

  it('«Editar»: un rechazo del servidor se muestra en el diálogo y no lo cierra; cancelar no envía nada', async () => {
    const { el, overlay, pulsar } = await abrir();
    await pulsar('Editar Torneo de primavera');
    api.rechazo = 'Datos no válidos.';
    await pulsar('Guardar', overlay);
    expect(overlay.querySelector('mat-dialog-container [role="alert"]')?.textContent).toContain('Datos no válidos.');
    await pulsar('Cancelar', overlay);
    expect(api.ediciones).toHaveLength(1);
    expect(el.querySelector('[role="status"]')).toBeNull();
  });

  it('«Borrar» pide confirmación nombrando el registro; cancelar no borra', async () => {
    const { overlay, pulsar, filas } = await abrir();
    await pulsar('Borrar Torneo de primavera');
    expect(overlay.querySelector('[role="alertdialog"]')?.textContent).toContain('Torneo de primavera');
    await pulsar('Cancelar', overlay);
    expect(api.borrados).toEqual([]);
    expect(filas('Torneos archivados')).toHaveLength(2);
  });

  it('confirmar el borrado lo quita, recarga y lo avisa', async () => {
    const { el, overlay, pulsar, filas } = await abrir();
    await pulsar('Borrar Torneo de primavera');
    await pulsar('Borrar registro', overlay);
    expect(api.borrados).toEqual(['h1']);
    expect(filas('Torneos archivados').map(f => f[0])).toEqual(['Torneo de invierno']);
    expect(el.querySelector('[role="status"]')?.textContent).toContain('Registro borrado.');
  });

  it('«Borrar»: un rechazo del servidor se muestra en la página y el registro sigue', async () => {
    const { el, overlay, pulsar, filas } = await abrir();
    await pulsar('Borrar Torneo de primavera');
    api.rechazo = 'Registro del histórico no encontrado.';
    await pulsar('Borrar registro', overlay);
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Registro del histórico no encontrado.');
    expect(filas('Torneos archivados')).toHaveLength(2);
  });

  it('borrar el registro que se estaba viendo cierra su detalle', async () => {
    const { el, overlay, pulsar } = await abrir();
    await pulsar('Ver Torneo de primavera');
    await pulsar('Borrar Torneo de primavera');
    await pulsar('Borrar registro', overlay);
    expect(el.querySelector('section.detalle')).toBeNull();
  });

  describe('exportar e importar', () => {
    it('ofrece «Exportar» (solo si hay registros) e «Importar» (siempre, también con el histórico vacío)', async () => {
      const vacio = await abrir(() => undefined);
      expect(vacio.porEtiqueta('Exportar')?.disabled).toBe(true);
      expect(vacio.porEtiqueta('Importar histórico')?.disabled).toBe(false);
      const lleno = await abrir();
      expect(lleno.porEtiqueta('Exportar').disabled).toBe(false);
    });

    it('«Exportar» pide el archivo a la API y lo descarga con su nombre', async () => {
      const { pulsar } = await abrir();
      api.archivoExportado = { nombre: 'historico_torneos_2027-05-01.json', contenido: '{"torneos":[1]}' };
      await pulsar('Exportar');
      expect(api.exportaciones).toBe(1);
      expect(archivos.descargas).toEqual([{ nombre: 'historico_torneos_2027-05-01.json', contenido: '{"torneos":[1]}', tipo: 'application/json' }]);
    });

    it('«Exportar»: si el servidor falla lo dice y no descarga nada', async () => {
      const { el, pulsar } = await abrir();
      api.rechazo = 'No se pudo contactar con el servidor. Inténtalo de nuevo.';
      await pulsar('Exportar');
      expect(el.querySelector('[role="alert"]')?.textContent).toContain('No se pudo contactar');
      expect(archivos.descargas).toEqual([]);
    });

    it('«Importar»: envía el JSON leído, cuenta el resultado y recarga el listado', async () => {
      const { el, elegirArchivo } = await abrir();
      api.resumenImportacion = { leidos: 3, nuevos: 2, actualizados: 1 };
      api.consultas.length = 0;
      await elegirArchivo('{"app":"gestor-torneos","version":1,"torneos":[{"id":"h9"}]}');
      expect(api.importaciones).toEqual([{ app: 'gestor-torneos', version: 1, torneos: [{ id: 'h9' }] }]);
      expect(el.querySelector('[role="status"]')?.textContent).toContain('Importación terminada: 3 leídos, 2 nuevos y 1 actualizados.');
      expect(api.consultas.map(c => c.que).sort()).toEqual(['estadisticas', 'listar']);
    });

    it('«Importar» un archivo que no es JSON lo dice y no llama a la API', async () => {
      const { el, elegirArchivo } = await abrir();
      await elegirArchivo('esto no es json');
      expect(el.querySelector('[role="alert"]')?.textContent).toContain('El archivo no es un JSON válido.');
      expect(api.importaciones).toEqual([]);
    });

    it('«Importar»: el rechazo del servidor se muestra tal cual y no avisa de éxito', async () => {
      const { el, elegirArchivo } = await abrir();
      api.rechazo = 'Datos no válidos. torneos.0.date: mal.';
      await elegirArchivo('[]');
      expect(el.querySelector('[role="alert"]')?.textContent).toContain('Datos no válidos. torneos.0.date: mal.');
      expect(el.querySelector('[role="status"]')).toBeNull();
    });

    it('«Importar» con el histórico vacío funciona y lo deja cargado', async () => {
      const { el, elegirArchivo } = await abrir(() => undefined);
      await elegirArchivo('[]');
      expect(api.importaciones).toEqual([[]]);
      expect(el.querySelector('[role="status"]')?.textContent).toContain('Importación terminada');
    });
  });

  it('con datos vacíos del servidor no rompe: estadísticas a cero y lista vacía', async () => {
    const { el } = await abrir(a => { a.estadisticasDe = structuredClone(ESTADISTICAS_VACIAS); });
    expect(el.textContent).toContain('Todavía no hay torneos archivados.');
  });
});
