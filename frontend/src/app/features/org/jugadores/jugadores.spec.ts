import { TestBed } from '@angular/core/testing';
import { OverlayContainer } from '@angular/cdk/overlay';
import { By } from '@angular/platform-browser';
import { MatTooltip } from '@angular/material/tooltip';
import { MatPaginatorIntl } from '@angular/material/paginator';
import { PaginadorEs } from '../../../core/i18n/paginador-es';
import { Jugadores } from './jugadores';
import { JugadoresApi } from '../../../core/api/jugadores-api';
import { JugadoresApiMemoria } from '../../../core/api/jugadores-api.memoria';

describe('Jugadores (zona de organizador)', () => {
  const crear = async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: JugadoresApi, useClass: JugadoresApiMemoria }, { provide: MatPaginatorIntl, useClass: PaginadorEs }] });
    const fixture = TestBed.createComponent(Jugadores);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const filas = () => Array.from(el.querySelectorAll('tbody tr'));
    const celdas = (i: number) => Array.from(filas()[i]!.querySelectorAll('td')).map(c => c.textContent?.trim());
    const dialogos = () => TestBed.inject(OverlayContainer).getContainerElement();
    const botonCabecera = (texto: string) => Array.from(el.querySelectorAll('.cabecera button')).find(b => b.textContent?.trim() === texto) as HTMLButtonElement;
    const abrirDialogo = async () => { botonCabecera('Añadir jugador').click(); await fixture.whenStable(); };
    return { fixture, el, filas, celdas, dialogos, abrirDialogo, botonCabecera };
  };

  it('muestra el título y el contador «n de 16 jugadores»', async () => {
    const { el } = await crear();
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Jugadores');
    expect(el.textContent).toContain('9 de 16 jugadores');
  });

  it('la tabla lista a los jugadores con club, ejército con su bando y estado', async () => {
    const { el, filas, celdas } = await crear();
    expect(filas()).toHaveLength(5);
    const c = celdas(0);
    expect(c[0]).toBe('Aldo Pruebas');
    expect(c[1]).toBe('Club Alfa');
    expect(c[2]).toContain('Alemania');
    expect(c[2]).toContain('Eje');
    expect(c[3]).toBe('Activo');
    expect(el.querySelector('table caption')?.textContent).toContain('Jugadores');
    const cab = Array.from(el.querySelectorAll('thead th'));
    expect(cab.map(t => t.textContent?.trim())).toEqual(['Jugador', 'Club', 'Ejército', 'Estado', 'Acciones']);
    expect(cab.every(t => t.getAttribute('scope') === 'col')).toBe(true);
  });

  it('la página no lleva formulario en línea: el alta se hace desde un botón «Añadir jugador»', async () => {
    const { el, botonCabecera } = await crear();
    expect(el.querySelector('form')).toBeNull();
    expect(botonCabecera('Añadir jugador').getAttribute('aria-haspopup')).toBe('dialog');
  });

  it('el botón abre el diálogo de alta', async () => {
    const { dialogos, abrirDialogo } = await crear();
    expect(dialogos().querySelector('[role="dialog"]')).toBeNull();
    await abrirDialogo();
    expect(dialogos().querySelector('[role="dialog"] h2')?.textContent?.trim()).toBe('Añadir jugador');
  });

  it('tras un alta correcta en el diálogo, el jugador aparece en la tabla y sube el contador', async () => {
    const { fixture, el, filas, celdas, dialogos, abrirDialogo } = await crear();
    await abrirDialogo();
    const d = dialogos();
    const set = (sel: string, v: string) => { const c = d.querySelector(sel) as HTMLInputElement | HTMLSelectElement; c.value = v; c.dispatchEvent(new Event(c instanceof HTMLSelectElement ? 'change' : 'input')); };
    set('input[name="nombre"]', 'Nuevo Jugador');
    set('input[name="club"]', 'Club Delta');
    set('select[name="ejercito"]', 'USA');
    (d.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(el.textContent).toContain('10 de 16 jugadores');
    expect(el.querySelector('mat-paginator .mat-mdc-paginator-range-label')?.textContent?.trim()).toBe('1 – 5 de 10');
    (el.querySelector('button.mat-mdc-paginator-navigation-last') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(filas()).toHaveLength(5);
    expect(celdas(4)[0]).toBe('Nuevo Jugador');
    expect(celdas(4)[2]).toContain('Aliados');
  });

  it('con un alta rechazada, la tabla no cambia', async () => {
    const { fixture, filas, dialogos, abrirDialogo } = await crear();
    await abrirDialogo();
    const d = dialogos();
    const nombre = d.querySelector('input[name="nombre"]') as HTMLInputElement;
    nombre.value = 'aldo pruebas';
    nombre.dispatchEvent(new Event('input'));
    (d.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(filas()).toHaveLength(5);
  });

  it('dar de baja y de alta: cambia el estado y la etiqueta del botón; las bajas siguen contando para el tope', async () => {
    const { fixture, el, celdas } = await crear();
    const boton = () => el.querySelector('tbody tr button[aria-label^="Dar de"]') as HTMLButtonElement;
    expect(boton().getAttribute('aria-label')).toBe('Dar de baja a Aldo Pruebas');
    boton().click();
    await fixture.whenStable();
    expect(celdas(0)[3]).toBe('Baja');
    expect(boton().getAttribute('aria-label')).toBe('Dar de alta a Aldo Pruebas');
    expect(el.textContent).toContain('9 de 16 jugadores');
    boton().click();
    await fixture.whenStable();
    expect(celdas(0)[3]).toBe('Activo');
  });

  it('el botón de baja es solo un icono: sin texto visible, icono decorativo y nombre accesible por aria-label', async () => {
    const { el } = await crear();
    const boton = el.querySelector('tbody tr button[aria-label^="Dar de"]') as HTMLButtonElement;
    expect(boton.classList.contains('mat-mdc-icon-button')).toBe(true);
    expect(boton.textContent?.trim()).toBe('');
    const icono = boton.querySelector('svg');
    expect(icono?.getAttribute('aria-hidden')).toBe('true');
    expect(icono?.getAttribute('focusable')).toBe('false');
    expect(boton.getAttribute('aria-label')).toBe('Dar de baja a Aldo Pruebas');
  });

  it('el tooltip dice «Dar de baja» o «Dar de alta» según el estado y se muestra al pasar el ratón', async () => {
    const { fixture, el } = await crear();
    const boton = () => el.querySelector('tbody tr button[aria-label^="Dar de"]') as HTMLButtonElement;
    const tooltip = () => fixture.debugElement.query(By.css('tbody tr button[aria-label^="Dar de"]')).injector.get(MatTooltip);
    expect(tooltip().message).toBe('Dar de baja');
    boton().dispatchEvent(new Event('mouseenter'));
    await new Promise(r => setTimeout(r, 50));
    await fixture.whenStable();
    expect(TestBed.inject(OverlayContainer).getContainerElement().querySelector('.mat-mdc-tooltip')?.textContent?.trim()).toBe('Dar de baja');
    boton().click();
    await fixture.whenStable();
    expect(tooltip().message).toBe('Dar de alta');
  });

  it('el icono cambia entre baja y alta', async () => {
    const { fixture, el } = await crear();
    const boton = () => el.querySelector('tbody tr button[aria-label^="Dar de"]') as HTMLButtonElement;
    const trazo = () => boton().querySelector('path')?.getAttribute('d');
    const antes = trazo();
    boton().click();
    await fixture.whenStable();
    expect(trazo()).not.toBe(antes);
    boton().click();
    await fixture.whenStable();
    expect(trazo()).toBe(antes);
  });

  const rango = (el: HTMLElement) => el.querySelector('mat-paginator .mat-mdc-paginator-range-label')?.textContent?.trim();

  it('pagina de 5 en 5, con el paginador debajo de la tabla y sin selector de tamaño', async () => {
    const { el, filas } = await crear();
    expect(filas()).toHaveLength(5);
    expect(rango(el)).toBe('1 – 5 de 9');
    const tabla = el.querySelector('table')!;
    const paginador = el.querySelector('mat-paginator')!;
    expect(tabla.compareDocumentPosition(paginador) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(el.querySelector('mat-paginator .mat-mdc-paginator-page-size')).toBeNull();
  });

  it('los botones del paginador están en español y accesibles', async () => {
    const { el } = await crear();
    const etiquetas = Array.from(el.querySelectorAll('mat-paginator button')).map(b => b.getAttribute('aria-label'));
    expect(etiquetas).toEqual(['Primera página', 'Página anterior', 'Página siguiente', 'Última página']);
  });

  it('página siguiente y anterior muestran el resto de jugadores', async () => {
    const { fixture, el, filas, celdas } = await crear();
    const sig = el.querySelector('button.mat-mdc-paginator-navigation-next') as HTMLButtonElement;
    sig.click();
    await fixture.whenStable();
    expect(filas()).toHaveLength(4);
    expect(rango(el)).toBe('6 – 9 de 9');
    expect(celdas(0)[0]).not.toBe('Aldo Pruebas');
    (el.querySelector('button.mat-mdc-paginator-navigation-previous') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(filas()).toHaveLength(5);
    expect(celdas(0)[0]).toBe('Aldo Pruebas');
  });

  it('dar de baja en la segunda página no devuelve a la primera', async () => {
    const { fixture, el, celdas } = await crear();
    (el.querySelector('button.mat-mdc-paginator-navigation-next') as HTMLButtonElement).click();
    await fixture.whenStable();
    (el.querySelector('tbody tr button[aria-label^="Dar de"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(rango(el)).toBe('6 – 9 de 9');
    expect(celdas(0)[3]).toBe('Baja');
  });

  it('el botón «Importar CSV» abre el diálogo de importación y, al cerrarlo tras importar, la tabla se actualiza', async () => {
    const { fixture, el, dialogos } = await crear();
    const boton = Array.from(el.querySelectorAll('.cabecera button')).find(b => b.textContent?.trim() === 'Importar CSV') as HTMLButtonElement;
    expect(boton.getAttribute('aria-haspopup')).toBe('dialog');
    boton.click();
    await fixture.whenStable();
    const d = dialogos();
    expect(d.querySelector('[role="dialog"] h2')?.textContent?.trim()).toBe('Importar jugadores desde CSV');
    const input = d.querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(input, 'files', { configurable: true, value: [new File(['nombre\nNuevo Uno\nNuevo Dos'], 'j.csv', { type: 'text/csv' })] });
    input.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    const pulsar = async (texto: string) => {
      (Array.from(d.querySelectorAll('button')).find(b => b.textContent?.trim() === texto) as HTMLButtonElement).click();
      await new Promise(r => setTimeout(r, 20));
      await fixture.whenStable();
    };
    await pulsar('Importar');
    await pulsar('Cerrar');
    expect(el.textContent).toContain('11 de 16 jugadores');
  });

  it('cada fila tiene un botón de editar solo con icono, con tooltip y nombre accesible', async () => {
    const { fixture, el } = await crear();
    const boton = el.querySelector('tbody tr button[aria-label^="Editar"]') as HTMLButtonElement;
    expect(boton.getAttribute('aria-label')).toBe('Editar a Aldo Pruebas');
    expect(boton.textContent?.trim()).toBe('');
    expect(boton.classList.contains('mat-mdc-icon-button')).toBe(true);
    expect(boton.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(fixture.debugElement.query(By.css('tbody tr button[aria-label^="Editar"]')).injector.get(MatTooltip).message).toBe('Editar');
  });

  it('editar abre el diálogo precargado y, al guardar, la fila se actualiza', async () => {
    const { fixture, el, celdas, dialogos } = await crear();
    (el.querySelector('tbody tr button[aria-label^="Editar"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    const d = dialogos();
    expect(d.querySelector('[role="dialog"] h2')?.textContent?.trim()).toBe('Editar jugador');
    const nombre = d.querySelector('input[name="nombre"]') as HTMLInputElement;
    expect(nombre.value).toBe('Aldo Pruebas');
    nombre.value = 'Aldo Renombrado';
    nombre.dispatchEvent(new Event('input'));
    (d.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(celdas(0)[0]).toBe('Aldo Renombrado');
    expect(el.textContent).toContain('9 de 16 jugadores');
  });

  it('cada fila tiene un botón de borrar solo con icono, con tooltip y nombre accesible', async () => {
    const { fixture, el } = await crear();
    const boton = el.querySelector('tbody tr button[aria-label^="Borrar"]') as HTMLButtonElement;
    expect(boton.getAttribute('aria-label')).toBe('Borrar a Aldo Pruebas');
    expect(boton.textContent?.trim()).toBe('');
    expect(boton.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(fixture.debugElement.query(By.css('tbody tr button[aria-label^="Borrar"]')).injector.get(MatTooltip).message).toBe('Borrar');
  });

  it('con rondas generadas (datos de ejemplo), borrar abre un diálogo que lo impide y la tabla no cambia', async () => {
    const { fixture, el, dialogos, filas } = await crear();
    (el.querySelector('tbody tr button[aria-label^="Borrar"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(dialogos().querySelector('[role="alertdialog"]')?.textContent).toContain('hay rondas generadas');
    expect(filas()).toHaveLength(5);
    expect(el.textContent).toContain('9 de 16 jugadores');
  });

  it('sin rondas, confirmar borra al jugador: desaparece de la tabla y baja el contador', async () => {
    const { fixture, el, dialogos, celdas } = await crear();
    (TestBed.inject(JugadoresApi) as JugadoresApiMemoria).rondasGeneradas = false;
    (el.querySelector('tbody tr button[aria-label^="Borrar"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    (Array.from(dialogos().querySelectorAll('button')).find(b => b.textContent?.trim() === 'Borrar') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(celdas(0)[0]).not.toBe('Aldo Pruebas');
    expect(el.textContent).toContain('8 de 16 jugadores');
  });

  it('si el borrado deja vacía la página actual, vuelve a la última página con datos', async () => {
    const { fixture, el, dialogos } = await crear();
    (TestBed.inject(JugadoresApi) as JugadoresApiMemoria).rondasGeneradas = false;
    (el.querySelector('button.mat-mdc-paginator-navigation-next') as HTMLButtonElement).click();
    await fixture.whenStable();
    for (let i = 0; i < 4; i++) {
      (el.querySelector('tbody tr button[aria-label^="Borrar"]') as HTMLButtonElement).click();
      await fixture.whenStable();
      (Array.from(dialogos().querySelectorAll('button')).filter(b => b.textContent?.trim() === 'Borrar').at(-1) as HTMLButtonElement).click();
      await fixture.whenStable();
    }
    expect(el.querySelector('mat-paginator .mat-mdc-paginator-range-label')?.textContent?.trim()).toBe('1 – 5 de 5');
    expect(el.querySelectorAll('tbody tr')).toHaveLength(5);
  });
});
