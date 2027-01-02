import { TestBed } from '@angular/core/testing';
import { PreferenciasApi } from '../../../core/api/preferencias-api';
import { PreferenciasApiMemoria } from '../../../core/api/preferencias-api.memoria';
import { PremiosApi } from '../../../core/api/premios-api';
import { PremiosApiMemoria } from '../../../core/api/premios-api.memoria';
import { Diploma, PlanDiplomas } from '../../../core/models/diplomas';
import { PREFERENCIAS_POR_DEFECTO } from '../../../core/models/preferencias';
import { DiplomasPagina } from './diplomas';

const dip = (id: string, titulo: string, nombre: string): Diploma => ({ id, titulo, nombre, jugadorId: `j-${id}` });
const DOS: PlanDiplomas = { diplomas: [dip('p1', 'Primer clasificado', 'Aldo Pruebas'), dip('tan', 'Destructor de tanques', 'Beto Pruebas')], sinGanador: [] };

describe('DiplomasPagina', () => {
  const abrir = async (plan: PlanDiplomas = DOS, ajustes: { falla?: boolean; organizador?: string; fecha?: string; nombre?: string } = {}) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: PremiosApi, useClass: PremiosApiMemoria }, { provide: PreferenciasApi, useClass: PreferenciasApiMemoria }] });
    const premios = TestBed.inject(PremiosApi) as PremiosApiMemoria;
    premios.diplomasValor = structuredClone(plan);
    premios.diplomasFalla = !!ajustes.falla;
    const prefs = {
      ...structuredClone(PREFERENCIAS_POR_DEFECTO),
      nombre: ajustes.nombre ?? 'Torneo de prueba',
      fecha: ajustes.fecha ?? '2027-03-06',
      hoja: { ...PREFERENCIAS_POR_DEFECTO.hoja, organizador: ajustes.organizador ?? 'Club de prueba' },
    };
    (TestBed.inject(PreferenciasApi) as PreferenciasApiMemoria).valor = prefs as never;
    const fixture = TestBed.createComponent(DiplomasPagina);
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const texto = (e: Element | null | undefined) => e?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
    const boton = (t: string) => Array.from(el.querySelectorAll('button')).find(b => texto(b) === t) as HTMLButtonElement | undefined;
    const diplomas = () => Array.from(el.querySelectorAll('article.diploma')) as HTMLElement[];
    return { fixture, el, texto, boton, diplomas };
  };

  it('tiene el título «Diplomas» (que no se imprime) y el botón «Imprimir todos (N)»', async () => {
    const { el, boton } = await abrir();
    const h1 = el.querySelector('h1')!;
    expect([h1.textContent?.trim(), h1.classList.contains('noprint')]).toEqual(['Diplomas', true]);
    expect(boton('Imprimir todos (2)')).toBeDefined();
  });

  it('muestra un diploma por ganador con el premio, «Se otorga a», el nombre, el motivo y el pie con torneo, organizador y fecha', async () => {
    const { diplomas, texto } = await abrir();
    expect(diplomas()).toHaveLength(2);
    const d = diplomas()[0]!;
    expect(texto(d.querySelector('h2'))).toBe('Primer clasificado');
    expect(texto(d.querySelector('.se-otorga'))).toBe('Se otorga a');
    expect(texto(d.querySelector('.nombre'))).toBe('Aldo Pruebas');
    expect(texto(d.querySelector('.motivo'))).toBe('Por su puesto en la clasificación final');
    expect(texto(d.querySelector('footer'))).toBe('Torneo de prueba · Club de prueba · 06/03/2027');
    expect(d.getAttribute('aria-label')).toBe('Diploma: Primer clasificado, Aldo Pruebas');
  });

  it('cada tipo de diploma tiene su texto de motivo', async () => {
    const tipos: Array<[string, string]> = [
      ['p1', 'Por su puesto en la clasificación final'], ['p2', 'Por su puesto en la clasificación final'], ['p3', 'Por su puesto en la clasificación final'],
      ['eje', 'Por su destacada actuación al mando de las fuerzas del Eje'], ['ali', 'Por su destacada actuación al mando de las fuerzas Aliadas'],
      ['pin', 'Por la calidad de su pintura y sus miniaturas'], ['dep', 'Por su deportividad y buen ambiente en la mesa'],
      ['cuc', 'Por su valor en la última posición (con cariño)'], ['tan', 'Por su puntería certera contra los blindados enemigos'],
      ['ofi', 'Por su precisión contra los mandos enemigos'], ['fub', 'Por las peores tiradas del torneo (y sus mejores excusas)'],
    ];
    const { diplomas, texto } = await abrir({ diplomas: tipos.map(([id]) => dip(id, `Premio ${id}`, `Jugador ${id}`)), sinGanador: [] });
    expect(diplomas().map(d => texto(d.querySelector('.motivo')))).toEqual(tipos.map(([, m]) => m));
  });

  it('el pie omite lo que no esté relleno (sin organizador ni fecha solo sale el torneo)', async () => {
    const { diplomas, texto } = await abrir(DOS, { organizador: '', fecha: '' });
    expect(texto(diplomas()[0]!.querySelector('footer'))).toBe('Torneo de prueba');
  });

  it('un nombre largo lleva la clase «largo» para reducir la letra; uno corto no', async () => {
    const { diplomas } = await abrir({ diplomas: [dip('p1', 'Primer clasificado', 'Maximiliano de la Santísima Trinidad Pruebas'), dip('p2', 'Segundo clasificado', 'Ana Pruebas')], sinGanador: [] });
    expect(diplomas().map(d => d.querySelector('.nombre')!.classList.contains('largo'))).toEqual([true, false]);
  });

  it('avisa de los premios sin ganador, que no generan diploma', async () => {
    const { el, texto } = await abrir({ ...DOS, sinGanador: ['Premio a la deportividad', 'FuBAR Team'] });
    const aviso = el.querySelector('.aviso.info.noprint');
    expect(texto(aviso)).toBe('Sin ganador, no se genera diploma: Premio a la deportividad · FuBAR Team.');
  });

  it('sin diplomas explica cómo conseguirlos, no hay hojas y «Imprimir todos (0)» está desactivado', async () => {
    const { diplomas, boton, texto, el } = await abrir({ diplomas: [], sinGanador: [] });
    expect(diplomas()).toEqual([]);
    expect(boton('Imprimir todos (0)')!.disabled).toBe(true);
    expect(texto(el.querySelector('.aviso.info.noprint'))).toContain('Todavía no hay premios con ganador');
  });

  it('«Imprimir todos» llama a window.print sin ocultar ningún diploma', async () => {
    const { boton, diplomas } = await abrir();
    const ocultos: number[] = [];
    const imprimir = vi.spyOn(window, 'print').mockImplementation(() => { ocultos.push(diplomas().filter(d => d.classList.contains('omitir')).length); });
    boton('Imprimir todos (2)')!.click();
    expect(imprimir).toHaveBeenCalledTimes(1);
    expect(ocultos).toEqual([0]);
    imprimir.mockRestore();
  });

  it('«Imprimir solo este» oculta los demás mientras se imprime y los restaura al terminar (afterprint)', async () => {
    const { fixture, el, diplomas } = await abrir();
    const vistos: boolean[][] = [];
    const imprimir = vi.spyOn(window, 'print').mockImplementation(() => { vistos.push(diplomas().map(d => d.classList.contains('omitir'))); });
    (el.querySelectorAll('button.solo')[1] as HTMLButtonElement).click();
    expect(vistos).toEqual([[true, false]]);
    window.dispatchEvent(new Event('afterprint'));
    fixture.detectChanges();
    expect(diplomas().some(d => d.classList.contains('omitir'))).toBe(false);
    imprimir.mockRestore();
  });

  it('los botones, los títulos de cada diploma y los avisos no se imprimen; los diplomas sí', async () => {
    const { el, diplomas } = await abrir({ ...DOS, sinGanador: ['FuBAR Team'] });
    for (const b of Array.from(el.querySelectorAll('button'))) expect(b.closest('.noprint'), b.textContent).not.toBeNull();
    for (const a of Array.from(el.querySelectorAll('.aviso'))) expect(a.classList.contains('noprint')).toBe(true);
    for (const d of diplomas()) expect(d.closest('.noprint')).toBeNull();
  });

  it('si no se puede cargar, muestra una alerta y ningún diploma', async () => {
    const { el, diplomas } = await abrir(DOS, { falla: true });
    expect(el.querySelector('p.error[role="alert"]')).not.toBeNull();
    expect(diplomas()).toEqual([]);
  });
});
