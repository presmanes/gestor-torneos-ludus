import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { HistoricoApi } from '../../../core/api/historico-api';
import { HistoricoApiMemoria } from '../../../core/api/historico-api.memoria';
import { PremiosApi } from '../../../core/api/premios-api';
import { PremiosApiMemoria } from '../../../core/api/premios-api.memoria';
import { PreferenciasApi } from '../../../core/api/preferencias-api';
import { PreferenciasApiMemoria } from '../../../core/api/preferencias-api.memoria';
import { FilaClasificacion } from '../../../core/models/clasificacion';
import { ResultadoFinal } from '../../../core/models/final';
import { Preferencias } from '../../../core/models/preferencias';
import { FinalPagina } from './final';

const PREFERENCIAS: Preferencias = {
  nombre: 'Torneo de prueba', fecha: '2027-03-06',
  puntos: { victoria: 3, empate: 1, derrota: 0, secundario: 1, descanso: 3 },
  rondasPrevistas: 3, evitarMismoClubEnSiguientes: false, clubesExentos: [],
  hoja: { fechaLugar: '', organizador: 'Club de prueba', lema: '', condiciones: [] },
};

const fila = (posicion: number, id: string, nombre: string, puntos: number, extra: Partial<FilaClasificacion> = {}): FilaClasificacion => ({
  posicion, jugador: { id, nombre, club: 'Club Alfa', ejercito: 'Alemania', bando: 'Eje' }, baja: false, puntos,
  victorias: 1, empates: 1, derrotas: 0, descansos: 0, dados: { favor: 15, contra: 9, diferencia: 6 }, secundario: 1, coef: 1, ...extra,
});

const FINAL: ResultadoFinal = {
  rondas: 2,
  podio: [
    { posicion: 1, jugadorId: 'p1', nombre: 'Aldo Pruebas', ejercito: 'Alemania', bando: 'Eje', puntos: 5 },
    { posicion: 2, jugadorId: 'p4', nombre: 'Dora Pruebas', ejercito: '', bando: '', puntos: 5 },
    { posicion: 3, jugadorId: 'p3', nombre: 'Carla Pruebas', ejercito: 'EE.UU.', bando: 'Aliados', puntos: 3 },
  ],
  premios: [
    { clave: 'ofic', titulo: 'Más oficiales enemigos muertos', tipo: 'cifra', valor: 2, ganadores: [{ id: 'p1', nombre: 'Aldo Pruebas' }] },
    { clave: 'blind', titulo: 'Más blindados destruidos', tipo: 'cifra', valor: 0, ganadores: [] },
    { clave: 'depor', titulo: 'Premio a la deportividad', tipo: 'votacion', valor: 8.5, votos: 2, manual: false, ganadores: [{ id: 'p4', nombre: 'Dora Pruebas' }] },
    { clave: 'pintura', titulo: 'Premio de pintura', tipo: 'votacion', manual: true, ganadores: [{ id: 'p2', nombre: 'Beto Pruebas' }] },
    { clave: 'aliados', titulo: 'Mejor jugador Aliado', tipo: 'mencion', manual: false, ganadores: [{ id: 'p3', nombre: 'Carla Pruebas' }, { id: 'p5', nombre: 'Eva Pruebas' }] },
  ],
  duelo: { aliados: 2, eje: 1, empates: 1, espejo: 0, total: 4 },
  clasificacion: [fila(1, 'p1', 'Aldo Pruebas', 5), fila(2, 'p4', 'Dora Pruebas', 5), fila(3, 'p3', 'Carla Pruebas', 3), fila(4, 'p2', 'Beto Pruebas', 0, { baja: true })],
};

describe('FinalPagina', () => {
  const abrir = async (opciones: { final?: Partial<ResultadoFinal>; falla?: boolean; prefs?: Partial<Preferencias> } = {}) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: PremiosApi, useClass: PremiosApiMemoria },
        { provide: PreferenciasApi, useClass: PreferenciasApiMemoria },
        { provide: HistoricoApi, useClass: HistoricoApiMemoria },
      ],
    });
    const premios = TestBed.inject(PremiosApi) as PremiosApiMemoria;
    const prefs = TestBed.inject(PreferenciasApi) as PreferenciasApiMemoria;
    const historico = TestBed.inject(HistoricoApi) as HistoricoApiMemoria;
    premios.resultado = { ...structuredClone(FINAL), ...opciones.final };
    premios.cargaFalla = !!opciones.falla;
    prefs.valor = { ...structuredClone(PREFERENCIAS), ...opciones.prefs };

    const fixture = TestBed.createComponent(FinalPagina);
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const texto = (e: Element | null | undefined) => e?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
    const hoja = () => el.querySelector('article.hoja') as HTMLElement | null;
    const boton = (t: string) => Array.from(el.querySelectorAll('button')).find(b => b.textContent?.trim() === t) as HTMLButtonElement | undefined;
    return { fixture, el, texto, hoja, boton, historico };
  };

  it('es la página «Final»; el título de la pantalla no forma parte de la hoja', async () => {
    const { el, hoja } = await abrir();
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Final');
    expect(hoja()?.querySelector('h1')).toBeNull();
  });

  it('cabecera de la hoja: logo decorativo, «Resultados finales», nombre, organizador y fecha en formato español', async () => {
    const { hoja, texto } = await abrir();
    const logo = hoja()!.querySelector('img');
    expect([logo?.getAttribute('src'), logo?.getAttribute('alt')]).toEqual(['logo-ludus.png', '']);
    expect(texto(hoja()!.querySelector('header h2'))).toBe('Torneo de prueba');
    const cab = texto(hoja()!.querySelector('header'));
    expect(cab).toContain('RESULTADOS FINALES');
    expect(cab).toContain('Club de prueba');
    expect(cab).toContain('06/03/2027');
  });

  it('sin nombre de torneo la hoja dice «Torneo»', async () => {
    const { hoja, texto } = await abrir({ prefs: { nombre: '' } });
    expect(texto(hoja()!.querySelector('header h2'))).toBe('Torneo');
  });

  it('podio: tres puestos con posición, nombre y puntos', async () => {
    const { hoja, texto } = await abrir();
    const puestos = Array.from(hoja()!.querySelectorAll('ol.podio > li')).map(li => texto(li));
    expect(puestos).toHaveLength(3);
    expect(puestos[0]).toContain('1');
    expect(puestos[0]).toContain('Aldo Pruebas');
    expect(puestos[0]).toContain('5 pts');
    expect(puestos[2]).toContain('Carla Pruebas');
    expect(puestos[2]).toContain('3 pts');
  });

  it('premios: título, ganadores y cifra o media; sin ganador, «Sin ganador»; elegido a mano, indicado; empate, varios nombres', async () => {
    const { hoja, texto } = await abrir();
    const premios = Array.from(hoja()!.querySelectorAll('ul.premios > li')).map(li => texto(li));
    expect(premios).toHaveLength(5);
    expect(premios[0]).toContain('Más oficiales enemigos muertos');
    expect(premios[0]).toContain('Aldo Pruebas');
    expect(premios[0]).toContain('2');
    expect(premios[1]).toContain('Sin ganador');
    expect(premios[2]).toContain('Dora Pruebas');
    expect(premios[2]).toContain('8,5');
    expect(premios[2]).toContain('2 votos');
    expect(premios[3]).toContain('Beto Pruebas');
    expect(premios[3]).toContain('elegido por el organizador');
    expect(premios[4]).toContain('Carla Pruebas');
    expect(premios[4]).toContain('Eva Pruebas');
  });

  it('sin premios activos no hay sección de premios', async () => {
    const { hoja } = await abrir({ final: { premios: [] } });
    expect(hoja()!.querySelector('ul.premios')).toBeNull();
  });

  it('duelo de bandos: victorias de cada bando, empates y total de partidas', async () => {
    const { hoja, texto } = await abrir();
    const duelo = texto(hoja()!.querySelector('section.duelo'));
    expect(duelo).toContain('Aliados 2');
    expect(duelo).toContain('Eje 1');
    expect(duelo).toContain('Empates 1');
    expect(duelo).toContain('4 partidas');
  });

  it('clasificación final: una fila por jugador con posición, nombre y puntos; las bajas se indican', async () => {
    const { hoja, texto } = await abrir();
    const filas = Array.from(hoja()!.querySelectorAll('ol.clasif-final > li')).map(li => texto(li));
    expect(filas).toHaveLength(4);
    expect(filas[0]).toContain('Aldo Pruebas');
    expect(filas[0]).toContain('5');
    expect(filas[3]).toContain('Beto Pruebas');
    expect(filas[3]).toContain('(baja)');
  });

  it('un nombre con HTML se muestra como texto, no se interpreta', async () => {
    const malo = structuredClone(FINAL);
    malo.podio[0]!.nombre = '<img src=x onerror=alert(1)>';
    const { hoja } = await abrir({ final: { podio: malo.podio } });
    expect(hoja()!.querySelector('ol.podio img')).toBeNull();
    expect(hoja()!.querySelector('ol.podio')!.textContent).toContain('<img src=x onerror=alert(1)>');
  });

  it('sin resultados: aviso informativo, el podio dice «Sin resultados todavía.» y Guardar sigue disponible si hay rondas', async () => {
    const { el, hoja, texto, boton } = await abrir({ final: { podio: [], rondas: 1 } });
    const aviso = Array.from(el.querySelectorAll('.aviso.info.noprint')).map(a => texto(a));
    expect(aviso.some(a => a.includes('Todavía no hay resultados'))).toBe(true);
    expect(hoja()!.querySelector('ol.podio')).toBeNull();
    expect(texto(hoja()!.querySelector('section.podio-seccion'))).toContain('Sin resultados todavía.');
    expect(boton('Guardar en el histórico')!.disabled).toBe(false);
  });

  it('sin rondas: «Guardar en el histórico» está desactivado', async () => {
    const { boton } = await abrir({ final: { podio: [], rondas: 0, clasificacion: [] } });
    expect(boton('Guardar en el histórico')!.disabled).toBe(true);
  });

  it('el botón «Imprimir (A4 vertical)» llama a window.print y no se imprime él ni los avisos ni los botones', async () => {
    const imprimir = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    const { el, boton } = await abrir();
    const b = boton('Imprimir (A4 vertical)')!;
    b.click();
    expect(imprimir).toHaveBeenCalledTimes(1);
    expect(b.closest('.noprint')).not.toBeNull();
    expect(boton('Guardar en el histórico')!.closest('.noprint')).not.toBeNull();
    for (const a of Array.from(el.querySelectorAll('.aviso'))) expect(a.classList.contains('noprint')).toBe(true);
    expect(el.querySelector('article.hoja')!.closest('.noprint')).toBeNull();
    imprimir.mockRestore();
  });

  it('Guardar en el histórico: crea el registro, avisa y enlaza al histórico', async () => {
    const { fixture, el, texto, boton, historico } = await abrir();
    boton('Guardar en el histórico')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(historico.archivados).toBe(1);
    const ok = texto(el.querySelector('.aviso.info.noprint.guardado'));
    expect(ok).toContain('Guardado en el histórico.');
    expect(el.querySelector('.guardado a')?.getAttribute('href')).toBe('/org/historico');
  });

  it('Guardar en el histórico: si el torneo ya estaba archivado, dice que el registro se ha actualizado', async () => {
    const { fixture, el, texto, boton, historico } = await abrir();
    historico.resultadoArchivo = { ...historico.resultadoArchivo, creado: false };
    boton('Guardar en el histórico')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(texto(el.querySelector('.guardado'))).toContain('Registro del histórico actualizado.');
  });

  it('Guardar en el histórico: un rechazo del servidor se muestra como alerta y no hay aviso de éxito', async () => {
    const { fixture, el, texto, boton, historico } = await abrir();
    historico.rechazo = 'No hay rondas que archivar.';
    boton('Guardar en el histórico')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(texto(el.querySelector('p.error[role="alert"]'))).toContain('No hay rondas que archivar.');
    expect(el.querySelector('.guardado')).toBeNull();
  });

  it.each([
    ['la hoja final', (p: PremiosApiMemoria) => { p.cargaFalla = true; }],
    ['las preferencias', (_p: PremiosApiMemoria, f: PreferenciasApiMemoria) => { f.cargaFalla = true; }],
  ])('si falla %s: mensaje de error y ninguna hoja (con datos a medias saldría equivocada)', async (_n, romper) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: PremiosApi, useClass: PremiosApiMemoria }, { provide: PreferenciasApi, useClass: PreferenciasApiMemoria }, { provide: HistoricoApi, useClass: HistoricoApiMemoria }],
    });
    const premios = TestBed.inject(PremiosApi) as PremiosApiMemoria;
    const prefs = TestBed.inject(PreferenciasApi) as PreferenciasApiMemoria;
    prefs.valor = structuredClone(PREFERENCIAS);
    romper(premios, prefs);
    const fixture = TestBed.createComponent(FinalPagina);
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('No se pudo cargar');
    expect(el.querySelector('article.hoja')).toBeNull();
  });
});
