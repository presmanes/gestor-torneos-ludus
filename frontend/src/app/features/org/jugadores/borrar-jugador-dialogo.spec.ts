import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { OverlayContainer } from '@angular/cdk/overlay';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { BorrarJugadorDialogo } from './borrar-jugador-dialogo';
import { DatosJugadorDialogo } from './jugador-dialogo';
import { JugadoresApi } from '../../../core/api/jugadores-api';
import { JugadoresApiMemoria } from '../../../core/api/jugadores-api.memoria';
import { JugadorOrg } from '../../../core/models/jugador-org';

describe('BorrarJugadorDialogo', () => {
  const JUGADOR: JugadorOrg = { id: 'j1', nombre: 'Aldo Pruebas', club: 'Club Alfa', ejercito: 'Alemania', bando: 'Eje', baja: false };
  const abrir = async (rondas: boolean) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: JugadoresApi, useClass: JugadoresApiMemoria }] });
    const api = TestBed.inject(JugadoresApi) as JugadoresApiMemoria;
    api.rondasGeneradas = rondas;
    const ref = TestBed.inject(MatDialog).open<BorrarJugadorDialogo, DatosJugadorDialogo, boolean | undefined>(BorrarJugadorDialogo, {
      data: { jugador: JUGADOR }, role: 'alertdialog', ariaDescribedBy: 'borrar-jugador-mensaje',
    });
    const app = TestBed.inject(ApplicationRef);
    await app.whenStable();
    const el = TestBed.inject(OverlayContainer).getContainerElement();
    const botones = () => Array.from(el.querySelectorAll('button')).map(b => b.textContent?.trim());
    const pulsar = async (texto: string) => {
      (Array.from(el.querySelectorAll('button')).find(b => b.textContent?.trim() === texto) as HTMLButtonElement).click();
      await app.whenStable();
    };
    return { api, ref, el, botones, pulsar };
  };

  it('es un diálogo de alerta accesible: título, mensaje enlazado como descripción', async () => {
    const { el } = await abrir(false);
    const dialogo = el.querySelector('[role="alertdialog"]');
    const titulo = el.querySelector('h2');
    expect(titulo?.textContent?.trim()).toBe('Borrar jugador');
    expect(dialogo?.getAttribute('aria-labelledby')).toBe(titulo?.id);
    expect(dialogo?.getAttribute('aria-describedby')).toBe('borrar-jugador-mensaje');
    expect(el.querySelector('#borrar-jugador-mensaje')).not.toBeNull();
  });

  it('sin rondas pide confirmación, nombrando al jugador y avisando de que no se deshace', async () => {
    const { el, botones } = await abrir(false);
    expect(el.querySelector('#borrar-jugador-mensaje')?.textContent).toContain('¿Borrar a Aldo Pruebas?');
    expect(el.querySelector('#borrar-jugador-mensaje')?.textContent).toContain('no se puede deshacer');
    expect(botones()).toEqual(['Cancelar', 'Borrar']);
  });

  it('confirmar borra al jugador y cierra devolviendo true', async () => {
    const { api, ref, pulsar } = await abrir(false);
    const cerrado = firstValueFrom(ref.afterClosed());
    await pulsar('Borrar');
    expect(await cerrado).toBe(true);
    expect((await firstValueFrom(api.listar())).map(j => j.id)).not.toContain('j1');
  });

  it('Cancelar cierra sin borrar', async () => {
    const { api, ref, pulsar } = await abrir(false);
    const cerrado = firstValueFrom(ref.afterClosed());
    await pulsar('Cancelar');
    expect(await cerrado).toBeUndefined();
    expect(await firstValueFrom(api.listar())).toHaveLength(9);
  });

  it('con rondas generadas explica que no se puede borrar, sugiere la baja y no ofrece borrar', async () => {
    const { api, ref, el, botones, pulsar } = await abrir(true);
    const texto = el.querySelector('#borrar-jugador-mensaje')?.textContent ?? '';
    expect(texto).toContain('No se puede borrar a Aldo Pruebas');
    expect(texto).toContain('hay rondas generadas');
    expect(texto).toContain('baja');
    expect(botones()).toEqual(['Entendido']);
    const cerrado = firstValueFrom(ref.afterClosed());
    await pulsar('Entendido');
    expect(await cerrado).toBeUndefined();
    expect(await firstValueFrom(api.listar())).toHaveLength(9);
  });
});
