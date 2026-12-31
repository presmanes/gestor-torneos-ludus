import { TestBed } from '@angular/core/testing';
import { ClasificacionTabla } from './clasificacion-tabla';
import { TORNEO_EJEMPLO } from '../../../core/api/datos-ejemplo';

describe('ClasificacionTabla', () => {
  const crear = async () => {
    const fixture = TestBed.createComponent(ClasificacionTabla);
    fixture.componentRef.setInput('filas', TORNEO_EJEMPLO.clasificacion);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  };

  it('muestra una fila por jugador en el orden de la clasificación', async () => {
    const el = await crear();
    const filas = Array.from(el.querySelectorAll('tbody tr'));
    expect(filas.length).toBe(9);
    expect(filas[0]?.textContent).toContain('Ivo Pruebas');
    expect(filas[8]?.textContent).toContain('Cosme Muestra');
  });

  it('muestra puntos, victorias-empates-derrotas, diferencia de dados con signo y coeficiente', async () => {
    const el = await crear();
    const celdas = Array.from(el.querySelectorAll('tbody tr')[1]!.querySelectorAll('td')).map(c => c.textContent?.trim());
    // posición, jugador, club, ejército, puntos, V-E-D, dif. dados, coef
    expect(celdas[0]).toBe('2');
    expect(celdas[1]).toContain('Aldo Pruebas');
    expect(celdas[2]).toBe('Club Alfa');
    expect(celdas[3]).toContain('Alemania');
    expect(celdas[4]).toBe('6');
    expect(celdas[5]).toBe('2-0-0');
    expect(celdas[6]).toBe('+8');
    expect(celdas[7]).toBe('3,536');
    const ultima = Array.from(el.querySelectorAll('tbody tr')[8]!.querySelectorAll('td')).map(c => c.textContent?.trim());
    expect(ultima[6]).toBe('-8');
  });

  it('es accesible: tabla con título y cabeceras de columna', async () => {
    const el = await crear();
    expect(el.querySelector('table caption')?.textContent).toContain('Clasificación');
    const cabeceras = Array.from(el.querySelectorAll('thead th'));
    expect(cabeceras.length).toBe(8);
    expect(cabeceras.every(th => th.getAttribute('scope') === 'col')).toBe(true);
  });

  it('el bando se indica con texto, no solo con color', async () => {
    const el = await crear();
    expect(el.querySelectorAll('tbody tr')[1]?.textContent).toContain('Eje');
  });
});

describe('ClasificacionTabla: color', () => {
  const crear = async () => {
    const fixture = TestBed.createComponent(ClasificacionTabla);
    fixture.componentRef.setInput('filas', TORNEO_EJEMPLO.clasificacion);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  };

  it('resalta el podio (filas 1.ª a 3.ª) y solo esas', async () => {
    const el = await crear();
    const filas = Array.from(el.querySelectorAll('tbody tr'));
    expect(filas.slice(0, 3).map(f => ['podio-1', 'podio-2', 'podio-3'].filter(c => f.classList.contains(c)))).toEqual([['podio-1'], ['podio-2'], ['podio-3']]);
    expect(filas.slice(3).every(f => !Array.from(f.classList).some(c => c.startsWith('podio-')))).toBe(true);
  });

  it('el bando es una etiqueta con clase de color Y texto', async () => {
    const el = await crear();
    const eje = el.querySelectorAll('tbody tr')[1]!.querySelector('.bando');
    expect(eje?.textContent?.trim()).toBe('Eje');
    expect(eje?.classList.contains('bando-eje')).toBe(true);
    const aliados = el.querySelectorAll('tbody tr')[0]!.querySelector('.bando');
    expect(aliados?.textContent?.trim()).toBe('Aliados');
    expect(aliados?.classList.contains('bando-aliados')).toBe(true);
  });
});
