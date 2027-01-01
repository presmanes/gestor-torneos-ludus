import { OverlayContainer } from '@angular/cdk/overlay';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { AuthApi } from '../../../core/api/auth-api';
import { AuthApiMemoria } from '../../../core/api/auth-api.memoria';
import { HistoricoApi, ResultadoHistorico } from '../../../core/api/historico-api';
import { HistoricoApiMemoria } from '../../../core/api/historico-api.memoria';
import { OrgInicio } from './org-inicio';

describe('OrgInicio · Nuevo torneo', () => {
  let api: HistoricoApiMemoria;

  const abrir = async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: HistoricoApi, useClass: HistoricoApiMemoria }, { provide: AuthApi, useClass: AuthApiMemoria }] });
    api = TestBed.inject(HistoricoApi) as HistoricoApiMemoria;
    const fixture = TestBed.createComponent(OrgInicio);
    const app = TestBed.inject(ApplicationRef);
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const overlay = TestBed.inject(OverlayContainer).getContainerElement();
    const botones = (raiz: ParentNode = el) => Array.from(raiz.querySelectorAll('button'));
    const pulsar = async (texto: string, raiz: ParentNode = el) => {
      const b = botones(raiz).find(x => x.textContent?.trim() === texto);
      if (!b) throw new Error(`No hay botón «${texto}»: ${botones(raiz).map(x => x.textContent?.trim()).join(' | ')}`);
      b.click();
      await app.whenStable();
      fixture.detectChanges();
    };
    return { el, overlay, botones, pulsar };
  };

  it('sigue mostrando el título y ofrece «Nuevo torneo»', async () => {
    const { el, botones } = await abrir();
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Zona de organizador');
    expect(botones().map(b => b.textContent?.trim())).toEqual(['Nuevo torneo']);
  });

  it('al abrirlo explica qué se vacía y qué se conserva, y ofrece guardar, descartar o cancelar; no hace nada todavía', async () => {
    const { overlay, botones, pulsar } = await abrir();
    await pulsar('Nuevo torneo');
    const dialogo = overlay.querySelector('[role="alertdialog"]')!;
    expect(dialogo.textContent).toContain('Se vaciarán los jugadores y las rondas');
    expect(dialogo.textContent).toContain('puntos, los clubes exentos, el organizador, el lema y las condiciones');
    expect(botones(overlay).map(b => b.textContent?.trim())).toEqual(['Cancelar', 'Descartar y empezar', 'Guardar en el histórico y empezar']);
    expect(api.nuevos).toEqual([]);
  });

  it('«Guardar en el histórico y empezar» pide archivar y avisa de ambas cosas', async () => {
    const { el, overlay, pulsar } = await abrir();
    await pulsar('Nuevo torneo');
    await pulsar('Guardar en el histórico y empezar', overlay);
    expect(api.nuevos).toEqual([{ archivar: true, confirmarDescarte: false }]);
    expect(el.querySelector('[role="status"]')?.textContent).toContain('Torneo archivado en el histórico y torneo nuevo preparado.');
  });

  it('«Descartar y empezar» confirma el descarte sin archivar', async () => {
    const { el, overlay, pulsar } = await abrir();
    await pulsar('Nuevo torneo');
    await pulsar('Descartar y empezar', overlay);
    expect(api.nuevos).toEqual([{ archivar: false, confirmarDescarte: true }]);
    expect(el.querySelector('[role="status"]')?.textContent).toContain('Torneo anterior descartado y torneo nuevo preparado.');
  });

  it('«Cancelar» no envía nada ni avisa', async () => {
    const { el, overlay, pulsar } = await abrir();
    await pulsar('Nuevo torneo');
    await pulsar('Cancelar', overlay);
    expect(api.nuevos).toEqual([]);
    expect(el.querySelector('[role="status"]')).toBeNull();
  });

  it('un rechazo del servidor (p. ej. archivar sin rondas) se muestra en el diálogo, que sigue abierto', async () => {
    const { el, overlay, pulsar } = await abrir();
    await pulsar('Nuevo torneo');
    api.rechazo = 'No hay rondas que archivar.';
    await pulsar('Guardar en el histórico y empezar', overlay);
    expect(overlay.querySelector('[role="alertdialog"] [role="alert"]')?.textContent).toContain('No hay rondas que archivar.');
    expect(el.querySelector('[role="status"]')).toBeNull();
    // Se puede reintentar con otra opción sin reabrir el diálogo.
    await pulsar('Descartar y empezar', overlay);
    expect(api.nuevos).toEqual([{ archivar: true, confirmarDescarte: false }, { archivar: false, confirmarDescarte: true }]);
    expect(el.querySelector('[role="status"]')?.textContent).toContain('descartado');
  });

  it('mientras se envía no admite una segunda petición', async () => {
    const { overlay, pulsar } = await abrir();
    await pulsar('Nuevo torneo');
    const pendiente = new Subject<ResultadoHistorico>();
    api.nuevoTorneo = opciones => { api.nuevos.push({ ...opciones }); return pendiente; };
    const guardar = Array.from(overlay.querySelectorAll('button')).find(b => b.textContent?.trim() === 'Guardar en el histórico y empezar')!;
    guardar.click();
    guardar.click();
    expect(api.nuevos).toHaveLength(1);
    pendiente.next({ ok: true });
    pendiente.complete();
  });
});
