import { TestBed } from '@angular/core/testing';
import { PremiosApi } from '../../../core/api/premios-api';
import { PremiosApiMemoria } from '../../../core/api/premios-api.memoria';
import { Premios, PREMIOS_POR_DEFECTO } from '../../../core/models/premios';
import { JugadorPremio } from './config-premios';
import { Votaciones } from './votaciones';

const JUGADORES: JugadorPremio[] = [
  { id: 'p1', nombre: 'Aldo Pruebas', club: 'Club Alfa', baja: false },
  { id: 'p2', nombre: 'Beto Pruebas', club: 'Club Beta', baja: false },
  { id: 'p3', nombre: 'Carla Pruebas', club: 'Club Alfa', baja: false },
  { id: 'p4', nombre: 'Dora Pruebas', club: 'Club Gamma', baja: true },
];

describe('Votaciones', () => {
  const abrir = async (premios: Partial<Premios> = {}) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: PremiosApi, useClass: PremiosApiMemoria }] });
    const api = TestBed.inject(PremiosApi) as PremiosApiMemoria;
    const fixture = TestBed.createComponent(Votaciones);
    fixture.componentRef.setInput('premios', { ...structuredClone(PREMIOS_POR_DEFECTO), ...premios });
    fixture.componentRef.setInput('jugadores', JUGADORES);
    const guardados: number[] = [];
    fixture.componentInstance.guardado.subscribe(() => guardados.push(1));
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const texto = (e: Element | null | undefined) => e?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
    const pestana = (t: string) => Array.from(el.querySelectorAll('.pestanas button')).find(b => b.textContent?.trim() === t) as HTMLButtonElement;
    const selector = () => el.querySelector('select') as HTMLSelectElement;
    const opciones = () => Array.from(selector().options).map(o => texto(o));
    const elegirVotante = (id: string) => { const s = selector(); s.value = id; s.dispatchEvent(new Event('change')); fixture.detectChanges(); };
    const campos = () => Array.from(el.querySelectorAll('li label')).map(l => ({ etiqueta: texto(l), input: l.querySelector('input') as HTMLInputElement }));
    const nota = (nombre: string) => campos().find(c => c.etiqueta.startsWith(`Nota a ${nombre}`))?.input;
    const escribir = (nombre: string, valor: string) => { const i = nota(nombre)!; i.value = valor; i.dispatchEvent(new Event('input')); fixture.detectChanges(); };
    const clic = async (b: HTMLButtonElement) => { b.click(); await fixture.whenStable(); fixture.detectChanges(); };
    const guardar = () => clic(Array.from(el.querySelectorAll('button')).find(b => b.textContent?.trim().startsWith('Guardar votos de')) as HTMLButtonElement);
    return { fixture, el, api, texto, pestana, selector, opciones, elegirVotante, campos, nota, escribir, clic, guardar, guardados };
  };

  it('parte en la pestaña «Deportividad» y, sin votante elegido, no hay notas ni botón de guardar', async () => {
    const { el, pestana, campos } = await abrir();
    expect(pestana('Deportividad').getAttribute('aria-pressed')).toBe('true');
    expect(pestana('Pintura').getAttribute('aria-pressed')).toBe('false');
    expect(campos()).toEqual([]);
    expect(Array.from(el.querySelectorAll('button')).some(b => b.textContent?.includes('Guardar votos'))).toBe(false);
  });

  it('el selector de votante lista a todos los jugadores, con las bajas marcadas', async () => {
    const { opciones } = await abrir();
    expect(opciones()).toEqual(['(elige quién vota)', 'Aldo Pruebas', 'Beto Pruebas', 'Carla Pruebas', 'Dora Pruebas (baja)']);
  });

  it('los votantes que ya han votado salen con ✓, por separado en cada pestaña', async () => {
    const { opciones, pestana, fixture } = await abrir({ votos: { deportividad: { p2: { p1: 7 } }, pintura: {} } });
    expect(opciones()).toContain('Beto Pruebas ✓');
    pestana('Pintura').click();
    fixture.detectChanges();
    expect(opciones()).toContain('Beto Pruebas');
    expect(opciones()).not.toContain('Beto Pruebas ✓');
  });

  it('al elegir votante aparecen los demás jugadores (no él) con un campo numérico de 0 a 10 con paso 0,5', async () => {
    const { elegirVotante, campos } = await abrir();
    elegirVotante('p1');
    const c = campos();
    expect(c.map(x => x.etiqueta)).toEqual(['Nota a Beto Pruebas', 'Nota a Carla Pruebas', 'Nota a Dora Pruebas (baja)']);
    const i = c[0]!.input;
    expect([i.type, i.min, i.max, i.step]).toEqual(['number', '0', '10', '0.5']);
    expect(i.value).toBe('');
  });

  it('se cargan las notas ya guardadas del votante, y al cambiar de pestaña las de esa pestaña (lo escrito sin guardar se descarta)', async () => {
    const { elegirVotante, nota, escribir, pestana, fixture } = await abrir({ votos: { deportividad: { p1: { p2: 8 } }, pintura: { p1: { p3: 4.5 } } } });
    elegirVotante('p1');
    expect(nota('Beto Pruebas')!.value).toBe('8');
    escribir('Carla Pruebas', '9');
    pestana('Pintura').click();
    fixture.detectChanges();
    expect(nota('Beto Pruebas')!.value).toBe('');
    expect(nota('Carla Pruebas')!.value).toBe('4.5');
    pestana('Deportividad').click();
    fixture.detectChanges();
    expect(nota('Carla Pruebas')!.value).toBe('');
  });

  it('pintura: los excluidos del concurso no aparecen como candidatos; en deportividad sí', async () => {
    const { elegirVotante, campos, pestana, fixture } = await abrir({ pintura: { activo: true, elegidaPorOrganizador: false, ganador: '', excluidos: ['p3'] } });
    pestana('Pintura').click();
    elegirVotante('p1');
    fixture.detectChanges();
    expect(campos().map(x => x.etiqueta)).toEqual(['Nota a Beto Pruebas', 'Nota a Dora Pruebas (baja)']);
    pestana('Deportividad').click();
    fixture.detectChanges();
    expect(campos().map(x => x.etiqueta)).toContain('Nota a Carla Pruebas');
  });

  it('guardar envía la fila completa del votante: vacío = null (quita la nota) y valores numéricos', async () => {
    const { api, elegirVotante, escribir, guardar } = await abrir({ votos: { deportividad: { p1: { p2: 8 } }, pintura: {} } });
    elegirVotante('p1');
    escribir('Beto Pruebas', '');
    escribir('Carla Pruebas', '9.5');
    await guardar();
    expect(api.votosGuardados).toEqual([{ tipo: 'deportividad', votante: 'p1', notas: { p2: null, p3: 9.5, p4: null } }]);
  });

  it('no pierde las notas guardadas a jugadores que ya no son candidatos (excluidos de pintura)', async () => {
    const { api, elegirVotante, escribir, pestana, guardar, fixture } = await abrir({
      pintura: { activo: true, elegidaPorOrganizador: false, ganador: '', excluidos: ['p2'] },
      votos: { deportividad: {}, pintura: { p1: { p2: 7 } } },
    });
    pestana('Pintura').click();
    elegirVotante('p1');
    fixture.detectChanges();
    escribir('Carla Pruebas', '5');
    await guardar();
    expect(api.votosGuardados[0]!.notas).toEqual({ p2: 7, p3: 5, p4: null });
  });

  it.each([['11'], ['-1']])('la nota «%s» no se envía y avisa: «Las notas deben estar entre 0 y 10.»', async valor => {
    const { api, el, texto, elegirVotante, escribir, guardar } = await abrir();
    elegirVotante('p1');
    escribir('Beto Pruebas', valor);
    await guardar();
    expect(api.votosGuardados).toEqual([]);
    expect(texto(el.querySelector('p.error[role="alert"]'))).toContain('Las notas deben estar entre 0 y 10.');
  });

  it('al guardar bien: aviso «Votos de X guardados.» y emite `guardado` para recargar la hoja', async () => {
    const { el, texto, elegirVotante, escribir, guardar, guardados } = await abrir();
    elegirVotante('p2');
    escribir('Aldo Pruebas', '8');
    await guardar();
    expect(texto(el.querySelector('[role="status"]'))).toContain('Votos de Beto Pruebas guardados.');
    expect(guardados).toHaveLength(1);
    expect(el.querySelector('[role="alert"]')).toBeNull();
  });

  it('un rechazo del servidor se muestra como alerta, conserva lo escrito y no emite `guardado`', async () => {
    const { el, api, texto, elegirVotante, escribir, nota, guardar, guardados } = await abrir();
    api.rechazo = 'Un jugador no puede votarse a sí mismo.';
    elegirVotante('p1');
    escribir('Beto Pruebas', '6');
    await guardar();
    expect(texto(el.querySelector('p.error[role="alert"]'))).toContain('Un jugador no puede votarse a sí mismo.');
    expect(nota('Beto Pruebas')!.value).toBe('6');
    expect(guardados).toHaveLength(0);
    expect(el.querySelector('[role="status"]')).toBeNull();
  });
});
