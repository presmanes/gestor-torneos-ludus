import { TestBed } from '@angular/core/testing';
import { MesasTabla } from './mesas-tabla';
import { TORNEO_EJEMPLO } from '../../../core/api/datos-ejemplo';

describe('MesasTabla', () => {
  const crear = async (n: number) => {
    const fixture = TestBed.createComponent(MesasTabla);
    fixture.componentRef.setInput('mesas', TORNEO_EJEMPLO.rondas[n - 1]!.mesas);
    fixture.componentRef.setInput('jugadores', TORNEO_EJEMPLO.jugadores);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  };
  const textoFila = (el: HTMLElement, i: number) =>
    Array.from(el.querySelectorAll('ol.mesas-publicas > li')[i]!.querySelectorAll(':scope > *')).map(c => c.textContent?.trim());

  it('una fila por mesa, numeradas desde 1, con los nombres de los jugadores', async () => {
    const el = await crear(1);
    expect(el.querySelectorAll('ol.mesas-publicas > li').length).toBe(5);
    // mesa, jugador 1, jugador 2, resultado, dados
    expect(textoFila(el, 0)).toEqual(['1', 'Aldo Pruebas', 'Berta Ficticio', 'Victoria de Aldo Pruebas', '5 – 2']);
  });

  it('resultados: victoria del segundo jugador, empate y pendiente', async () => {
    const el = await crear(1);
    expect(textoFila(el, 1)[3]).toBe('Empate');
    expect(textoFila(el, 2)[3]).toBe('Victoria de Fina Inventado');
    const r3 = await crear(3);
    expect(textoFila(r3, 0)[3]).toBe('Pendiente');
    expect(textoFila(r3, 0)[4]).toBe('—');
    expect(textoFila(r3, 2)[3]).toBe('Victoria de Berta Ficticio');
  });

  it('el descanso se muestra como fila propia', async () => {
    const el = await crear(1);
    expect(textoFila(el, 4)).toEqual(['5', 'Ivo Pruebas', '—', 'Descansa', '—']);
  });

  it('es accesible: título del listado y etiquetas de los valores', async () => {
    const el = await crear(2);
    expect(el.querySelector('ol.mesas-publicas')?.getAttribute('aria-label')).toBe('Mesas de la ronda');
    const etiquetas = Array.from(el.querySelector('ol.mesas-publicas > li')!.querySelectorAll('[data-etiqueta]')).map(c => c.getAttribute('data-etiqueta'));
    expect(etiquetas).toEqual(['Resultado', 'Dados']);
  });
});

describe('MesasTabla: color de los resultados', () => {
  const crear = async (n: number) => {
    const fixture = TestBed.createComponent(MesasTabla);
    fixture.componentRef.setInput('mesas', TORNEO_EJEMPLO.rondas[n - 1]!.mesas);
    fixture.componentRef.setInput('jugadores', TORNEO_EJEMPLO.jugadores);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  };
  const etiqueta = (el: HTMLElement, i: number) => el.querySelectorAll('ol.mesas-publicas > li')[i]!.querySelector('.res');

  it('cada resultado es una etiqueta con clase de color Y texto', async () => {
    const r1 = await crear(1);
    expect([etiqueta(r1, 0)?.className, etiqueta(r1, 0)?.textContent?.trim()]).toEqual(['res res-victoria', 'Victoria de Aldo Pruebas']);
    expect([etiqueta(r1, 1)?.className, etiqueta(r1, 1)?.textContent?.trim()]).toEqual(['res res-empate', 'Empate']);
    expect([etiqueta(r1, 4)?.className, etiqueta(r1, 4)?.textContent?.trim()]).toEqual(['res res-descanso', 'Descansa']);
    const r3 = await crear(3);
    expect([etiqueta(r3, 0)?.className, etiqueta(r3, 0)?.textContent?.trim()]).toEqual(['res res-pendiente', 'Pendiente']);
  });
});
