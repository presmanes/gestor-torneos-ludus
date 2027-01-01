import { TestBed } from '@angular/core/testing';
import { PremiosApi } from '../../../core/api/premios-api';
import { PremiosApiMemoria } from '../../../core/api/premios-api.memoria';
import { Premios, PREMIOS_POR_DEFECTO } from '../../../core/models/premios';
import { ConfigPremiosForm, JugadorPremio } from './config-premios';

const JUGADORES: JugadorPremio[] = [
  { id: 'p1', nombre: 'Aldo Pruebas', club: 'Club Alfa', baja: false },
  { id: 'p2', nombre: 'Beto Pruebas', club: 'Club Beta', baja: false },
  { id: 'p3', nombre: 'Carla Pruebas', club: 'club alfa', baja: false },
  { id: 'p4', nombre: 'Dora Pruebas', club: 'Club Gamma', baja: true },
];

describe('ConfigPremiosForm', () => {
  const abrir = async (premios: Partial<Premios> = {}) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: PremiosApi, useClass: PremiosApiMemoria }] });
    const api = TestBed.inject(PremiosApi) as PremiosApiMemoria;
    const fixture = TestBed.createComponent(ConfigPremiosForm);
    fixture.componentRef.setInput('premios', { ...structuredClone(PREMIOS_POR_DEFECTO), ...premios });
    fixture.componentRef.setInput('jugadores', JUGADORES);
    const guardados: number[] = [];
    fixture.componentInstance.guardado.subscribe(() => guardados.push(1));
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const texto = (e: Element | null | undefined) => e?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
    const etiqueta = (t: string) => Array.from(el.querySelectorAll('label')).find(l => texto(l).startsWith(t));
    const campo = <T extends HTMLElement>(t: string) => etiqueta(t)?.querySelector('input, select') as T | null | undefined;
    const marcar = (t: string, valor: boolean) => { const c = campo<HTMLInputElement>(t)!; c.checked = valor; c.dispatchEvent(new Event('change')); fixture.detectChanges(); };
    const escribir = (t: string, valor: string) => { const c = campo<HTMLInputElement | HTMLSelectElement>(t)!; c.value = valor; c.dispatchEvent(new Event(c instanceof HTMLSelectElement ? 'change' : 'input')); fixture.detectChanges(); };
    const guardar = async () => {
      (Array.from(el.querySelectorAll('button')).find(b => b.textContent?.trim() === 'Guardar premios') as HTMLButtonElement).click();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    return { fixture, el, api, texto, etiqueta, campo, marcar, escribir, guardar, guardados };
  };

  it('muestra los interruptores con el estado recibido: activos oficiales, blindados, FUBAR, bandos y cuchara; apagada la deportividad', async () => {
    const { campo } = await abrir();
    const estado = (t: string) => campo<HTMLInputElement>(t)!.checked;
    expect([
      estado('Oficiales enemigos muertos'), estado('Blindados destruidos'), estado('Malas tiradas (FUBAR)'),
      estado('Premios por bando'), estado('Cuchara de madera'), estado('Deportividad'),
    ]).toEqual([true, true, true, true, true, false]);
  });

  it('guardar envía la configuración completa (reemplazo completo) con lo que se ha cambiado', async () => {
    const { api, marcar, guardar } = await abrir();
    marcar('Oficiales enemigos muertos', false);
    marcar('Deportividad', true);
    await guardar();
    expect(api.guardados).toEqual([{
      oficiales: false, blindados: true, fubar: true, bandos: true, cuchara: true, deportividad: true,
      pintura: { activo: false, elegidaPorOrganizador: false, ganador: '', excluidos: [] },
      mejorDelClub: { activo: false, club: '', elegido: '' },
    }]);
  });

  it('el formulario parte de lo guardado: pintura elegida, excluidos y club', async () => {
    const { campo } = await abrir({
      pintura: { activo: true, elegidaPorOrganizador: true, ganador: 'p2', excluidos: ['p4'] },
      mejorDelClub: { activo: true, club: 'Club Alfa', elegido: 'p3' },
    });
    expect(campo<HTMLInputElement>('Premio de pintura')!.checked).toBe(true);
    expect(campo<HTMLSelectElement>('Ganador de pintura')!.value).toBe('p2');
    expect(campo<HTMLInputElement>('Dora Pruebas')!.checked).toBe(true);
    expect(campo<HTMLInputElement>('Aldo Pruebas')!.checked).toBe(false);
    expect(campo<HTMLInputElement>('Club del premio')!.value).toBe('Club Alfa');
    expect(campo<HTMLSelectElement>('Jugador elegido del club')!.value).toBe('p3');
  });

  it('el selector de ganador de pintura solo aparece si la elige el organizador, y lista a todos los jugadores', async () => {
    const { campo, marcar, etiqueta } = await abrir();
    expect(etiqueta('Ganador de pintura')).toBeUndefined();
    marcar('Premio de pintura', true);
    marcar('La elige el organizador', true);
    const opciones = Array.from(campo<HTMLSelectElement>('Ganador de pintura')!.options).map(o => o.value);
    expect(opciones).toEqual(['', 'p1', 'p2', 'p3', 'p4']);
  });

  it('pintura: se envían la elegida y los excluidos marcados', async () => {
    const { api, marcar, escribir, guardar } = await abrir();
    marcar('Premio de pintura', true);
    marcar('La elige el organizador', true);
    escribir('Ganador de pintura', 'p2');
    marcar('Aldo Pruebas', true);
    marcar('Carla Pruebas', true);
    await guardar();
    expect(api.guardados[0]!.pintura).toEqual({ activo: true, elegidaPorOrganizador: true, ganador: 'p2', excluidos: ['p1', 'p3'] });
  });

  it('las bajas aparecen con «(baja)» en las listas de jugadores', async () => {
    const { etiqueta } = await abrir();
    expect(etiqueta('Dora Pruebas')!.textContent).toContain('(baja)');
  });

  it('mejor del club: el selector lista solo los jugadores de ese club, sin distinguir mayúsculas, y se actualiza al escribir', async () => {
    const { campo, marcar, escribir } = await abrir();
    marcar('Mejor jugador de un club', true);
    escribir('Club del premio', 'CLUB ALFA');
    expect(Array.from(campo<HTMLSelectElement>('Jugador elegido del club')!.options).map(o => o.value)).toEqual(['', 'p1', 'p3']);
    escribir('Club del premio', 'Club Beta');
    expect(Array.from(campo<HTMLSelectElement>('Jugador elegido del club')!.options).map(o => o.value)).toEqual(['', 'p2']);
  });

  it('mejor del club: se envía el club recortado y el elegido', async () => {
    const { api, marcar, escribir, guardar } = await abrir();
    marcar('Mejor jugador de un club', true);
    escribir('Club del premio', '  Club Alfa  ');
    escribir('Jugador elegido del club', 'p3');
    await guardar();
    expect(api.guardados[0]!.mejorDelClub).toEqual({ activo: true, club: 'Club Alfa', elegido: 'p3' });
  });

  it('un club de más de 100 caracteres no se envía y avisa', async () => {
    const { api, el, texto, marcar, escribir, guardar } = await abrir();
    marcar('Mejor jugador de un club', true);
    escribir('Club del premio', 'c'.repeat(101));
    await guardar();
    expect(api.guardados).toEqual([]);
    expect(texto(el.querySelector('.campo-error'))).toContain('El club admite hasta 100 caracteres.');
  });

  it('al guardar bien: aviso «Premios guardados.» y emite `guardado` para recargar la hoja', async () => {
    const { el, texto, guardar, guardados } = await abrir();
    await guardar();
    expect(texto(el.querySelector('[role="status"]'))).toContain('Premios guardados.');
    expect(guardados).toHaveLength(1);
    expect(el.querySelector('[role="alert"]')).toBeNull();
  });

  it('un rechazo del servidor se muestra como alerta, conserva lo escrito y no emite `guardado`', async () => {
    const { el, api, texto, marcar, campo, guardar, guardados } = await abrir();
    api.rechazo = 'No existe el jugador p9.';
    marcar('Deportividad', true);
    await guardar();
    expect(texto(el.querySelector('p.error[role="alert"]'))).toContain('No existe el jugador p9.');
    expect(campo<HTMLInputElement>('Deportividad')!.checked).toBe(true);
    expect(guardados).toHaveLength(0);
    expect(el.querySelector('[role="status"]')).toBeNull();
  });
});
