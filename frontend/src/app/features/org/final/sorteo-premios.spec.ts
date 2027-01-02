import { OverlayContainer } from '@angular/cdk/overlay';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PremiosApi } from '../../../core/api/premios-api';
import { PremiosApiMemoria } from '../../../core/api/premios-api.memoria';
import { SIN_SORTEO, Sorteo } from '../../../core/models/sorteo';
import { SorteoPremios } from './sorteo-premios';

const CON_SORTEO: Sorteo = { orden: [{ posicion: 1, id: 'p2', nombre: 'Beto Pruebas', baja: false }, { posicion: 2, id: 'p1', nombre: 'Aldo Pruebas', baja: false }], incluirBajas: true, desactualizado: false };

describe('SorteoPremios', () => {
  const abrir = async (sorteo: Sorteo = SIN_SORTEO) => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: PremiosApi, useClass: PremiosApiMemoria }] });
    const api = TestBed.inject(PremiosApi) as PremiosApiMemoria;
    const fixture = TestBed.createComponent(SorteoPremios);
    fixture.componentRef.setInput('sorteo', sorteo);
    const emitidos: Sorteo[] = [];
    fixture.componentInstance.sorteado.subscribe(s => emitidos.push(s));
    const app = TestBed.inject(ApplicationRef);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const overlay = TestBed.inject(OverlayContainer).getContainerElement();
    const estabilizar = async () => { await app.whenStable(); fixture.detectChanges(); };
    const boton = (t: string, raiz: ParentNode = el) => Array.from(raiz.querySelectorAll('button')).find(b => b.textContent?.trim() === t) as HTMLButtonElement | undefined;
    const pulsar = async (t: string, raiz: ParentNode = el) => {
      const b = boton(t, raiz);
      if (!b) throw new Error(`No hay botón «${t}»`);
      b.click();
      await estabilizar();
    };
    const casilla = () => el.querySelector('input[type="checkbox"]') as HTMLInputElement;
    const marcar = async (valor: boolean) => { const c = casilla(); c.checked = valor; c.dispatchEvent(new Event('change')); await estabilizar(); };
    return { fixture, el, api, overlay, emitidos, boton, pulsar, casilla, marcar };
  };

  it('sin sorteo: botón «Sortear orden», casilla de bajas marcada y ningún aviso', async () => {
    const { el, boton, casilla } = await abrir();
    expect(boton('Sortear orden')).toBeDefined();
    expect(boton('Volver a sortear')).toBeUndefined();
    expect(casilla().checked).toBe(true);
    expect(el.querySelector('.info')).toBeNull();
  });

  it('sortear envía incluirBajas, emite el sorteo recibido y no pide confirmación', async () => {
    const { api, emitidos, overlay, pulsar } = await abrir();
    api.sorteoSiguiente = CON_SORTEO;
    await pulsar('Sortear orden');
    expect(api.sorteos).toEqual([true]);
    expect(emitidos).toEqual([CON_SORTEO]);
    expect(overlay.querySelector('[role="alertdialog"]')).toBeNull();
  });

  it('con la casilla desmarcada envía incluirBajas = false', async () => {
    const { api, marcar, pulsar } = await abrir();
    await marcar(false);
    await pulsar('Sortear orden');
    expect(api.sorteos).toEqual([false]);
  });

  it('la casilla parte del valor del último sorteo', async () => {
    const { casilla } = await abrir({ ...CON_SORTEO, incluirBajas: false });
    expect(casilla().checked).toBe(false);
  });

  it('con sorteo previo el botón dice «Volver a sortear» y pide confirmación; Cancelar no sortea', async () => {
    const { api, overlay, emitidos, pulsar } = await abrir(CON_SORTEO);
    await pulsar('Volver a sortear');
    expect(overlay.querySelector('[role="alertdialog"]')?.textContent).toContain('reemplaza');
    expect(api.sorteos).toEqual([]);
    await pulsar('Cancelar', overlay);
    expect(api.sorteos).toEqual([]);
    expect(emitidos).toEqual([]);
  });

  it('confirmar vuelve a sortear y emite el nuevo sorteo', async () => {
    const { api, overlay, emitidos, pulsar } = await abrir(CON_SORTEO);
    api.sorteoSiguiente = { ...CON_SORTEO, orden: [...CON_SORTEO.orden].reverse() };
    await pulsar('Volver a sortear');
    await pulsar('Sortear de nuevo', overlay);
    expect(api.sorteos).toEqual([true]);
    expect(emitidos).toHaveLength(1);
  });

  it('avisa de que la lista de jugadores ha cambiado solo si el sorteo está desactualizado', async () => {
    const actual = await abrir(CON_SORTEO);
    expect(actual.el.querySelector('.info')).toBeNull();
    const vieja = await abrir({ ...CON_SORTEO, desactualizado: true });
    expect(vieja.el.querySelector('.info')?.textContent).toContain('vuelve a sortear');
  });

  it('un rechazo del servidor se muestra en una alerta y no emite nada', async () => {
    const { api, el, emitidos, pulsar } = await abrir();
    api.rechazoSorteo = 'El sorteo necesita al menos 2 participantes.';
    await pulsar('Sortear orden');
    expect(el.querySelector('p.error[role="alert"]')?.textContent?.trim()).toBe('El sorteo necesita al menos 2 participantes.');
    expect(emitidos).toEqual([]);
  });
});
