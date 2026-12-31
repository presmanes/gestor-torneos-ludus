import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { OverlayContainer } from '@angular/cdk/overlay';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { AltaJugadorDialogo } from './alta-jugador-dialogo';
import { JugadoresApi } from '../../../core/api/jugadores-api';
import { JugadoresApiMemoria } from '../../../core/api/jugadores-api.memoria';
import { JugadorOrg } from '../../../core/models/jugador-org';

describe('AltaJugadorDialogo', () => {
  const abrir = async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: JugadoresApi, useClass: JugadoresApiMemoria }] });
    const ref: MatDialogRef<AltaJugadorDialogo, JugadorOrg | undefined> = TestBed.inject(MatDialog).open(AltaJugadorDialogo);
    const app = TestBed.inject(ApplicationRef);
    await app.whenStable();
    const el = TestBed.inject(OverlayContainer).getContainerElement();
    const escribir = async (nombre: string, club = '', ejercito = '') => {
      const set = (sel: string, v: string) => { const c = el.querySelector(sel) as HTMLInputElement | HTMLSelectElement; c.value = v; c.dispatchEvent(new Event(c instanceof HTMLSelectElement ? 'change' : 'input')); };
      set('input[name="nombre"]', nombre);
      set('input[name="club"]', club);
      set('select[name="ejercito"]', ejercito);
      await app.whenStable();
    };
    const enviar = async () => { (el.querySelector('button[type="submit"]') as HTMLButtonElement).click(); await app.whenStable(); };
    const pulsar = async (texto: string) => {
      const b = Array.from(el.querySelectorAll('button')).find(x => x.textContent?.trim() === texto) as HTMLButtonElement;
      b.click();
      await app.whenStable();
    };
    return { ref, el, app, escribir, enviar, pulsar };
  };

  it('es un diálogo accesible con título, etiquetado por ese título', async () => {
    const { el } = await abrir();
    const dialogo = el.querySelector('[role="dialog"]');
    expect(dialogo).not.toBeNull();
    const titulo = el.querySelector('h2');
    expect(titulo?.textContent?.trim()).toBe('Añadir jugador');
    expect(dialogo?.getAttribute('aria-labelledby')).toBe(titulo?.id);
  });

  it('el formulario tiene etiquetas asociadas y el desplegable ofrece los 39 ejércitos más «Sin ejército»', async () => {
    const { el } = await abrir();
    for (const campo of ['nombre', 'club', 'ejercito']) {
      const control = el.querySelector(`[name="${campo}"]`) as HTMLElement;
      expect(control, campo).not.toBeNull();
      expect(el.querySelector(`label[for="${control.id}"]`), campo).not.toBeNull();
    }
    const opciones = Array.from(el.querySelectorAll('select[name="ejercito"] option'));
    expect(opciones).toHaveLength(40);
    expect(opciones[0]?.textContent?.trim()).toBe('Sin ejército');
  });

  it('alta correcta: cierra el diálogo devolviendo el jugador creado', async () => {
    const { ref, escribir, enviar } = await abrir();
    const cerrado = firstValueFrom(ref.afterClosed());
    await escribir('Nuevo Jugador', 'Club Delta', 'USA');
    await enviar();
    expect(await cerrado).toEqual({ id: 'j10', nombre: 'Nuevo Jugador', club: 'Club Delta', ejercito: 'USA', bando: 'Aliados', baja: false });
  });

  it('error (nombre vacío o repetido): se muestra dentro del diálogo, que sigue abierto', async () => {
    const { ref, el, escribir, enviar } = await abrir();
    await escribir('   ');
    await enviar();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('El nombre es obligatorio.');
    await escribir(' ALDO   pruebas ');
    await enviar();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Ya existe un jugador con ese nombre.');
    expect(el.querySelector('[role="dialog"]')).not.toBeNull();
    expect(TestBed.inject(MatDialog).openDialogs).toContain(ref);
  });

  it('el error desaparece tras un alta correcta o al volver a escribir y enviar bien', async () => {
    const { ref, el, escribir, enviar } = await abrir();
    await escribir('');
    await enviar();
    expect(el.querySelector('[role="alert"]')).not.toBeNull();
    const cerrado = firstValueFrom(ref.afterClosed());
    await escribir('Otro Jugador');
    await enviar();
    expect((await cerrado)?.nombre).toBe('Otro Jugador');
  });

  it('con 16 jugadores, el alta muestra el error del máximo y el diálogo sigue abierto', async () => {
    const { el, escribir, enviar } = await abrir();
    const api = TestBed.inject(JugadoresApi);
    for (let i = 1; i <= 7; i++) await firstValueFrom(api.alta({ nombre: `Relleno ${i}`, club: '', ejercito: '' }));
    await escribir('Uno de más');
    await enviar();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Se ha alcanzado el máximo de 16 jugadores.');
    expect(el.querySelector('[role="dialog"]')).not.toBeNull();
  });

  it('Cancelar cierra el diálogo sin devolver nada', async () => {
    const { ref, pulsar } = await abrir();
    const cerrado = firstValueFrom(ref.afterClosed());
    await pulsar('Cancelar');
    expect(await cerrado).toBeUndefined();
  });

  it('Escape cierra el diálogo', async () => {
    const { ref, el, app } = await abrir();
    const cerrado = firstValueFrom(ref.afterClosed());
    el.querySelector('[role="dialog"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
    await app.whenStable();
    expect(await cerrado).toBeUndefined();
  });
});
