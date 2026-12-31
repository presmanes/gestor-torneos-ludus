// Clasificación. Port de computeStandings y auxiliares (L2446–L2489 del prototipo 9, AF §4.2).
import { bandoOf, flagOf, matchNation, type Bando } from './nations';
import type { Jugador, TorneoMotor } from './types';

/** Id del «jugador» rival en un descanso. */
export const BYE = '__BYE__';

export function activePlayers(s: Pick<TorneoMotor, 'players'>): Jugador[] {
  return s.players.filter(p => !p.baja);
}

export interface Clasificado {
  id: string;
  name: string;
  club: string;
  nacion: string;
  bando: Bando | '';
  flag: string;
  baja: boolean;
  pts: number;
  w: number;
  d: number;
  l: number;
  byes: number;
  favor: number;
  contra: number;
  sec: number;
  ofi: number;
  bli: number;
  fub: number;
  ofiSuf: number;
  bliSuf: number;
  beat: string[];
  coef: number;
  diff: number;
  rank: number;
}

const n = (v: unknown): number => Number(v) || 0;

/**
 * Orden: puntos ↓, diferencia de dados ↓, coef ↓, nombre. Es el desempate lexicográfico del PROTOTIPO;
 * el desempate del Excel está decidido pero queda fuera hasta cerrar la posición de T (AF §10).
 * Las bajas siguen incluidas con sus puntos.
 */
export function computeStandings(s: TorneoMotor): Clasificado[] {
  const st: Record<string, Clasificado> = {};
  for (const p of s.players) {
    st[p.id] = {
      id: p.id, name: p.name, club: p.club, nacion: matchNation(p.nacion) || p.nacion || '', bando: bandoOf(p.nacion),
      flag: flagOf(p.nacion), baja: !!p.baja, pts: 0, w: 0, d: 0, l: 0, byes: 0, favor: 0, contra: 0, sec: 0, ofi: 0, bli: 0,
      fub: 0, ofiSuf: 0, bliSuf: 0, beat: [], coef: 0, diff: 0, rank: 0,
    };
  }
  const C = s.settings;
  for (const r of s.rounds) {
    for (const m of r.matches) {
      if (m.b === BYE) {
        const x = st[m.a];
        if (x) { x.pts += C.byePts; x.byes++; }
        continue;
      }
      const A = st[m.a], B = st[m.b];
      if (!A || !B) continue;
      A.favor += n(m.da); A.contra += n(m.db); B.favor += n(m.db); B.contra += n(m.da);
      if (m.sa) { A.sec++; A.pts += C.ptsSec; }
      if (m.sb) { B.sec++; B.pts += C.ptsSec; }
      A.ofiSuf += n(m.ob); B.ofiSuf += n(m.oa); A.bliSuf += n(m.bb); B.bliSuf += n(m.ba);
      A.ofi += n(m.oa); B.ofi += n(m.ob); A.bli += n(m.ba); B.bli += n(m.bb); A.fub += n(m.fa); B.fub += n(m.fb);
      // Los acumulados anteriores se suman aunque la mesa aún no tenga resultado (H14, comportamiento del prototipo).
      if (!m.res) continue;
      if (m.res === 'A') { A.w++; B.l++; A.pts += C.ptsWin; B.pts += C.ptsLoss; A.beat.push(m.b); }
      else if (m.res === 'B') { B.w++; A.l++; B.pts += C.ptsWin; A.pts += C.ptsLoss; B.beat.push(m.a); }
      else { A.d++; B.d++; A.pts += C.ptsDraw; B.pts += C.ptsDraw; }
    }
  }
  const arr = Object.values(st);
  for (const x of arr) x.diff = x.favor - x.contra;
  arr.sort((a, b) => b.pts - a.pts || b.diff - a.diff || a.name.localeCompare(b.name));
  const pos: Record<string, number> = {};
  arr.forEach((x, i) => { pos[x.id] = i + 1; });
  const N = arr.length;
  for (const x of arr) x.coef = x.beat.reduce((t, id) => t + N / (pos[id] ?? 1), 0); // 3.er criterio (AF §4.2)
  arr.sort((a, b) => b.pts - a.pts || b.diff - a.diff || b.coef - a.coef || a.name.localeCompare(b.name));
  arr.forEach((x, i) => { x.rank = i + 1; });
  return arr;
}
