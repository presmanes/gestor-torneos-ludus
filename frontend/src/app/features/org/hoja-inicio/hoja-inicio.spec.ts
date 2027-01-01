import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { JugadoresApi } from '../../../core/api/jugadores-api';
import { JugadoresApiMemoria } from '../../../core/api/jugadores-api.memoria';
import { PreferenciasApi } from '../../../core/api/preferencias-api';
import { PreferenciasApiMemoria } from '../../../core/api/preferencias-api.memoria';
import { RondasApi } from '../../../core/api/rondas-api';
import { RondasApiMemoria } from '../../../core/api/rondas-api.memoria';
import { JugadorOrg } from '../../../core/models/jugador-org';
import { Preferencias } from '../../../core/models/preferencias';
import { Ronda, SIN_RESULTADO } from '../../../core/models/ronda';
import { HojaInicioPagina } from './hoja-inicio';

const PREFERENCIAS: Preferencias = {
  nombre: 'Torneo de prueba', fecha: '2027-03-06',
  puntos: { victoria: 4, empate: 2, derrota: 1, secundario: 0, descanso: 5 },
  rondasPrevistas: 5, evitarMismoClubEnSiguientes: false, clubesExentos: [],
  hoja: { fechaLugar: 'Sábado 6 de marzo, local de pruebas', organizador: 'Club de prueba', lema: 'Lema de prueba', condiciones: ['1000 ptos', '20 dados'] },
};

describe('HojaInicioPagina', () => {
  let prefs: PreferenciasApiMemoria;
  let rondas: RondasApiMemoria;
  let jugadores: JugadoresApiMemoria;

  /** Ronda 1 con 4 jugadores (los ids j1…j5 son los del ejemplo en memoria); j5 descansa. */
  const ronda1 = (todos: JugadorOrg[]): Ronda => ({
    numero: 1,
    mesas: [
      { mesa: 1, a: { id: todos[0]!.id, nombre: todos[0]!.nombre }, b: { id: todos[1]!.id, nombre: todos[1]!.nombre }, forzada: false, ...SIN_RESULTADO },
      { mesa: 2, a: { id: todos[2]!.id, nombre: todos[2]!.nombre }, b: null, forzada: false, ...SIN_RESULTADO },
    ],
  });

  const abrir = async (opciones: { prefs?: Partial<Preferencias>; conRonda?: boolean; bajas?: number; antes?: () => void } = {}) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: PreferenciasApi, useClass: PreferenciasApiMemoria },
        { provide: RondasApi, useClass: RondasApiMemoria },
        { provide: JugadoresApi, useClass: JugadoresApiMemoria },
      ],
    });
    prefs = TestBed.inject(PreferenciasApi) as PreferenciasApiMemoria;
    rondas = TestBed.inject(RondasApi) as RondasApiMemoria;
    jugadores = TestBed.inject(JugadoresApi) as JugadoresApiMemoria;
    prefs.valor = { ...structuredClone(PREFERENCIAS), ...opciones.prefs };
    const todos = await firstValueFrom(jugadores.listar());
    for (const j of todos.slice(0, opciones.bajas ?? 0)) await firstValueFrom(jugadores.marcarBaja(j.id, true));
    if (opciones.conRonda) rondas.rondas = [ronda1(todos)];
    opciones.antes?.();

    const fixture = TestBed.createComponent(HojaInicioPagina);
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const hoja = () => el.querySelector('article.hoja') as HTMLElement | null;
    const texto = (e: Element | null) => e?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
    return { fixture, el, hoja, texto, todos };
  };

  it('es la página «Hoja de inicio» (el título de la pantalla no forma parte de la hoja)', async () => {
    const { el, hoja } = await abrir();
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Hoja de inicio');
    expect(hoja()?.querySelector('h1')).toBeNull();
  });

  it('cabecera: logo decorativo, nombre, lema, organizador y fecha y lugar', async () => {
    const { hoja, texto } = await abrir();
    const logo = hoja()!.querySelector('img');
    expect(logo?.getAttribute('src')).toBe('logo-ludus.png');
    expect(logo?.getAttribute('alt')).toBe('');
    expect(texto(hoja()!.querySelector('header h2'))).toBe('Torneo de prueba');
    const cab = texto(hoja()!.querySelector('header'));
    expect(cab).toContain('Lema de prueba');
    expect(cab).toContain('Club de prueba');
    expect(cab).toContain('Sábado 6 de marzo, local de pruebas');
  });

  it('sin «fecha y lugar» usa la fecha del torneo con formato dd/mm/aaaa', async () => {
    const { hoja, texto } = await abrir({ prefs: { hoja: { ...PREFERENCIAS.hoja, fechaLugar: '' } } });
    expect(texto(hoja()!.querySelector('header'))).toContain('06/03/2027');
  });

  it('sin nombre imprime «Torneo» y avisa en pantalla (aviso que no se imprime)', async () => {
    const { el, hoja, texto } = await abrir({ prefs: { nombre: '' } });
    expect(texto(hoja()!.querySelector('header h2'))).toBe('Torneo');
    const aviso = Array.from(el.querySelectorAll('.aviso.noprint')).map(a => texto(a));
    expect(aviso.some(a => a.includes('Falta el nombre del torneo'))).toBe(true);
    expect(hoja()!.textContent).not.toContain('Falta el nombre');
  });

  it('un nombre con HTML se muestra como texto, sin interpretarlo (H2)', async () => {
    const { hoja, texto } = await abrir({ prefs: { nombre: '<img src=x onerror=alert(1)>' } });
    expect(texto(hoja()!.querySelector('header h2'))).toBe('<img src=x onerror=alert(1)>');
    expect(hoja()!.querySelectorAll('img')).toHaveLength(1);
  });

  it('sin ronda 1: participantes son los jugadores activos, con club, ejército y bando en texto', async () => {
    const { hoja, texto, todos } = await abrir({ bajas: 2 });
    const activos = todos.slice(2);
    const filas = Array.from(hoja()!.querySelectorAll('.participantes li'));
    expect(filas.map(f => texto(f.querySelector('b')))).toEqual(activos.map(j => j.nombre));
    const primero = texto(filas[0]!);
    expect(primero).toContain(activos[0]!.club);
    expect(primero).toContain(activos[0]!.ejercito);
    if (activos[0]!.bando) expect(primero).toContain(activos[0]!.bando);
  });

  it('con ronda 1: participantes son quienes aparecen en ella (no las bajas previas que no juegan)', async () => {
    const { hoja, texto, todos } = await abrir({ conRonda: true, bajas: 2 });
    const filas = Array.from(hoja()!.querySelectorAll('.participantes li'));
    expect(filas.map(f => texto(f.querySelector('b')))).toEqual(todos.slice(0, 3).map(j => j.nombre));
  });

  it('resumen: jugadores, Aliados y Eje contados entre los participantes; sin chip de rondas', async () => {
    const { hoja, texto, todos } = await abrir();
    const chips = Array.from(hoja()!.querySelectorAll('.resumen .chip')).map(c => texto(c));
    const n = (b: string) => todos.filter(j => j.bando === b).length;
    expect(chips).toEqual([`${todos.length} jugadores`, `${n('Aliados')} Aliados`, `${n('Eje')} Eje`]);
  });

  it('sin ronda 1: «Pendiente de sorteo» y aviso en pantalla', async () => {
    const { el, hoja, texto } = await abrir();
    expect(texto(hoja()!.querySelector('.emparejamientos'))).toContain('Pendiente de sorteo.');
    const avisos = Array.from(el.querySelectorAll('.aviso.noprint')).map(a => texto(a));
    expect(avisos.some(a => a.includes('Todavía no has sorteado la ronda 1'))).toBe(true);
  });

  it('con ronda 1: mesas numeradas con «vs» y «Descansa» para el BYE, y sin el aviso de falta de sorteo', async () => {
    const { el, hoja, texto, todos } = await abrir({ conRonda: true });
    const mesas = Array.from(hoja()!.querySelectorAll('.emparejamientos li'));
    expect(mesas).toHaveLength(2);
    expect(texto(mesas[0]!.querySelector('em'))).toBe('1');
    expect(Array.from(mesas[0]!.querySelectorAll('b')).map(b => texto(b))).toEqual([todos[0]!.nombre, todos[1]!.nombre]);
    expect(texto(mesas[0]!)).toContain('vs');
    expect(Array.from(mesas[1]!.querySelectorAll('b')).map(b => texto(b))).toEqual([todos[2]!.nombre, 'Descansa']);
    expect(el.textContent).not.toContain('Todavía no has sorteado la ronda 1');
  });

  it('solo muestra la ronda 1 aunque haya más rondas', async () => {
    const { hoja, texto, todos } = await abrir({
      conRonda: true,
      antes: () => { rondas.rondas.push({ numero: 2, mesas: [{ mesa: 1, a: { id: 'x1', nombre: 'Solo Ronda Dos' }, b: { id: 'x2', nombre: 'Otro Ronda Dos' }, forzada: false, ...SIN_RESULTADO }] }); },
    });
    expect(texto(hoja()!.querySelector('.emparejamientos h3'))).toBe('Emparejamientos · Ronda 1');
    expect(hoja()!.textContent).not.toContain('Solo Ronda Dos');
    expect(hoja()!.querySelectorAll('.emparejamientos li')).toHaveLength(todos.length ? 2 : 0);
  });

  it('pie: los puntos salen de Preferencias y las condiciones, una por chip', async () => {
    const { hoja, texto } = await abrir();
    const pie = hoja()!.querySelector('footer')!;
    expect(Array.from(pie.querySelectorAll('.puntos .chip')).map(c => texto(c))).toEqual(['Victoria 4', 'Empate 2', 'Derrota 1', 'Secundario +0', 'Descanso 5']);
    expect(Array.from(pie.querySelectorAll('.condiciones .chip')).map(c => texto(c))).toEqual(['1000 ptos', '20 dados']);
  });

  it('sin condiciones dice «Sin condiciones definidas.»', async () => {
    const { hoja, texto } = await abrir({ prefs: { hoja: { ...PREFERENCIAS.hoja, condiciones: [] } } });
    expect(texto(hoja()!.querySelector('footer .condiciones'))).toContain('Sin condiciones definidas.');
  });

  it('no imprime misiones ni texto de desempate; avisa en pantalla de que las misiones no están', async () => {
    const { el, hoja, texto } = await abrir();
    expect(hoja()!.textContent).not.toMatch(/misiones/i);
    expect(hoja()!.textContent).not.toMatch(/desempate/i);
    const avisos = Array.from(el.querySelectorAll('.aviso.noprint')).map(a => texto(a));
    expect(avisos.some(a => a.includes('misiones'))).toBe(true);
  });

  it('el botón «Imprimir (A4 vertical)» llama a window.print y no se imprime él ni los avisos', async () => {
    const imprimir = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    const { el } = await abrir();
    const boton = Array.from(el.querySelectorAll('button')).find(b => b.textContent?.trim() === 'Imprimir (A4 vertical)') as HTMLButtonElement;
    boton.click();
    expect(imprimir).toHaveBeenCalledTimes(1);
    expect(boton.closest('.noprint')).not.toBeNull();
    for (const a of Array.from(el.querySelectorAll('.aviso'))) expect(a.classList.contains('noprint')).toBe(true);
    expect(el.querySelector('article.hoja')!.closest('.noprint')).toBeNull();
    imprimir.mockRestore();
  });

  it.each([
    ['las preferencias', (p: PreferenciasApiMemoria) => { p.cargaFalla = true; }],
    ['las rondas', (_p: PreferenciasApiMemoria, r: RondasApiMemoria) => { r.cargaFalla = true; }],
  ])('si no se pueden cargar %s: aviso accesible, sin hoja y sin poder imprimir', async (_que, romper) => {
    const { el, hoja } = await abrir({ antes: () => romper(prefs, rondas) });
    expect(el.querySelector('p.error[role="alert"]')?.textContent).toContain('No se pudo cargar la hoja');
    expect(hoja()).toBeNull();
    const boton = Array.from(el.querySelectorAll('button')).find(b => b.textContent?.trim() === 'Imprimir (A4 vertical)') as HTMLButtonElement;
    expect(boton.disabled).toBe(true);
  });
});
