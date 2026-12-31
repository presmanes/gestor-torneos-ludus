import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { OverlayContainer } from '@angular/cdk/overlay';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';
import { ImportarCsvDialogo } from './importar-csv-dialogo';
import { JugadoresApi } from '../../../core/api/jugadores-api';
import { JugadoresApiMemoria } from '../../../core/api/jugadores-api.memoria';

describe('ImportarCsvDialogo', () => {
  const abrir = async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: JugadoresApi, useClass: JugadoresApiMemoria }] });
    const ref = TestBed.inject(MatDialog).open<ImportarCsvDialogo, undefined, boolean | undefined>(ImportarCsvDialogo);
    const app = TestBed.inject(ApplicationRef);
    await app.whenStable();
    const el = TestBed.inject(OverlayContainer).getContainerElement();
    const elegir = async (nombre: string, contenido: string, tipo = 'text/csv') => {
      const input = el.querySelector('input[type="file"]') as HTMLInputElement;
      Object.defineProperty(input, 'files', { configurable: true, value: [new File([contenido], nombre, { type: tipo })] });
      input.dispatchEvent(new Event('change'));
      await app.whenStable();
    };
    const pulsar = async (texto: string) => {
      const b = Array.from(el.querySelectorAll('button')).find(x => x.textContent?.trim() === texto) as HTMLButtonElement;
      b.click();
      await app.whenStable();
      await new Promise(r => setTimeout(r, 20));
      await app.whenStable();
    };
    const alerta = () => el.querySelector('[role="alert"]')?.textContent?.trim();
    return { ref, el, app, elegir, pulsar, alerta };
  };

  it('es un diálogo accesible con título y un selector de fichero con etiqueta', async () => {
    const { el } = await abrir();
    const dialogo = el.querySelector('[role="dialog"]');
    const titulo = el.querySelector('h2');
    expect(titulo?.textContent?.trim()).toBe('Importar jugadores desde CSV');
    expect(dialogo?.getAttribute('aria-labelledby')).toBe(titulo?.id);
    const input = el.querySelector('input[type="file"]') as HTMLInputElement;
    expect(input.accept).toContain('.csv');
    expect(el.querySelector(`label[for="${input.id}"]`)?.textContent).toContain('Fichero CSV');
  });

  it('sin fichero elegido avisa en vez de importar', async () => {
    const { pulsar, alerta } = await abrir();
    await pulsar('Importar');
    expect(alerta()).toBe('Selecciona un fichero CSV.');
  });

  it('valida el fichero: debe ser .csv y no superar los 100 KB', async () => {
    const { elegir, pulsar, alerta } = await abrir();
    await elegir('jugadores.xlsx', 'x');
    await pulsar('Importar');
    expect(alerta()).toBe('El fichero debe ser un .csv.');
    await elegir('grande.csv', 'a'.repeat(100 * 1024 + 1));
    await pulsar('Importar');
    expect(alerta()).toBe('El fichero es demasiado grande (máximo 100 KB).');
  });

  it('importa y muestra el resultado: añadidos, sin ejército reconocido y filas rechazadas con su motivo; el diálogo sigue abierto', async () => {
    const { el, elegir, pulsar } = await abrir();
    await elegir('jugadores.csv', 'Nombre;Club;Ejército\nNuevo Uno;Club Delta;USA\nNuevo Dos;;Marte\nAldo Pruebas;;');
    await pulsar('Importar');
    const texto = el.textContent ?? '';
    expect(texto).toContain('Añadidos: 2');
    expect(texto).toContain('Ejército no reconocido: Marte');
    const rechazadas = Array.from(el.querySelectorAll('.rechazadas li')).map(li => li.textContent?.trim());
    expect(rechazadas).toEqual(['Fila 3 · Aldo Pruebas: Ya existe un jugador con ese nombre.']);
    expect(el.querySelector('[role="dialog"]')).not.toBeNull();
  });

  it('error de contenido (sin columna de nombre) se muestra como aviso', async () => {
    const { elegir, pulsar, alerta } = await abrir();
    await elegir('mal.csv', 'club,ejercito\nAlfa,USA');
    await pulsar('Importar');
    expect(alerta()).toBe('No encuentro la columna del nombre.');
  });

  it('Cerrar devuelve true si se añadió alguien y undefined si no', async () => {
    const a = await abrir();
    const cerradoA = firstValueFrom(a.ref.afterClosed());
    await a.elegir('j.csv', 'nombre\nNuevo');
    await a.pulsar('Importar');
    await a.pulsar('Cerrar');
    expect(await cerradoA).toBe(true);
    const b = await abrir();
    const cerradoB = firstValueFrom(b.ref.afterClosed());
    await b.pulsar('Cancelar');
    expect(await cerradoB).toBeUndefined();
  });
});
