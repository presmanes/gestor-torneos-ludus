import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { TorneoApi } from './torneo-api';
import { TorneoApiMemoria } from './torneo-api.memoria';
import { TorneoPublico } from '../models/torneo-publico';

describe('TorneoApiMemoria', () => {
  let api: TorneoApi;
  let datos: TorneoPublico;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [{ provide: TorneoApi, useClass: TorneoApiMemoria }] });
    api = TestBed.inject(TorneoApi);
    datos = await firstValueFrom(api.torneoActivo());
  });

  it('devuelve un torneo activo con 9 jugadores y 3 rondas generadas', () => {
    expect(datos.torneo.rondaActual).toBe(3);
    expect(datos.torneo.totalRondas).toBeGreaterThanOrEqual(datos.torneo.rondaActual);
    expect(datos.jugadores.length).toBe(9);
    expect(datos.rondas.map(r => r.numero)).toEqual([1, 2, 3]);
    expect(datos.clasificacion.length).toBe(9);
  });

  it('los ids y nombres de jugador son únicos y la clasificación solo usa jugadores existentes', () => {
    const ids = datos.jugadores.map(j => j.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(datos.jugadores.map(j => j.nombre)).size).toBe(ids.length);
    expect(datos.clasificacion.map(f => f.jugadorId).sort()).toEqual([...ids].sort());
  });

  it('cada ronda incluye a cada jugador exactamente una vez (descanso incluido) y no se repiten rivales', () => {
    const vistos = new Set<string>();
    for (const r of datos.rondas) {
      const enRonda = r.mesas.flatMap(m => (m.jugadorB === null ? [m.jugadorA] : [m.jugadorA, m.jugadorB]));
      expect(enRonda.length).toBe(9);
      expect(new Set(enRonda).size).toBe(9);
      for (const m of r.mesas) {
        if (m.jugadorB === null) continue;
        const par = [m.jugadorA, m.jugadorB].sort().join('|');
        expect(vistos.has(par)).toBe(false);
        vistos.add(par);
      }
    }
  });

  it('la clasificación es coherente con las mesas (3/1/0, descanso 3, dados, coef = Σ N/posición de los vencidos)', () => {
    type Acc = { pts: number; v: number; e: number; d: number; dif: number; venc: string[] };
    const acc: Record<string, Acc> = Object.fromEntries(
      datos.jugadores.map(j => [j.id, { pts: 0, v: 0, e: 0, d: 0, dif: 0, venc: [] } as Acc]));
    for (const r of datos.rondas) for (const m of r.mesas) {
      const a = acc[m.jugadorA] as Acc;
      if (m.jugadorB === null) { a.pts += 3; continue; }
      const b = acc[m.jugadorB] as Acc;
      a.dif += (m.dadosA ?? 0) - (m.dadosB ?? 0);
      b.dif += (m.dadosB ?? 0) - (m.dadosA ?? 0);
      if (m.resultado === 'A') { a.pts += 3; a.v++; b.d++; a.venc.push(m.jugadorB); }
      else if (m.resultado === 'B') { b.pts += 3; b.v++; a.d++; b.venc.push(m.jugadorA); }
      else if (m.resultado === 'E') { a.pts++; b.pts++; a.e++; b.e++; }
    }
    const orden = Object.entries(acc).sort(([, x], [, y]) => y.pts - x.pts || y.dif - x.dif);
    // Sin empates en (puntos, diferencia): el orden esperado es único.
    for (let i = 1; i < orden.length; i++) {
      const [, p] = orden[i - 1] as [string, Acc], [, q] = orden[i] as [string, Acc];
      expect(p.pts !== q.pts || p.dif !== q.dif).toBe(true);
    }
    const pos = Object.fromEntries(orden.map(([id], i) => [id, i + 1]));
    expect(datos.clasificacion.map(f => f.jugadorId)).toEqual(orden.map(([id]) => id));
    for (const f of datos.clasificacion) {
      const x = acc[f.jugadorId] as Acc;
      const coef = x.venc.reduce((t, id) => t + 9 / (pos[id] as number), 0);
      expect({ p: f.posicion, pts: f.puntos, v: f.victorias, e: f.empates, d: f.derrotas, dif: f.difDados, coef: +f.coef.toFixed(3) },
        f.nombre).toEqual({ p: pos[f.jugadorId], pts: x.pts, v: x.v, e: x.e, d: x.d, dif: x.dif, coef: +coef.toFixed(3) });
    }
  });

  it('la última ronda tiene mesas con y sin resultado', () => {
    const ultima = datos.rondas[2]!;
    expect(ultima.mesas.some(m => m.resultado === '' && m.jugadorB !== null)).toBe(true);
    expect(ultima.mesas.some(m => m.resultado !== '')).toBe(true);
  });

  it('cada emisión es una copia: modificarla no altera las siguientes', async () => {
    datos.jugadores[0]!.nombre = 'Alterado';
    datos.rondas.length = 0;
    const otra = await firstValueFrom(api.torneoActivo());
    expect(otra.jugadores[0]!.nombre).not.toBe('Alterado');
    expect(otra.rondas.length).toBe(3);
  });
});
