// Emparejamiento suizo. Port de history, solveMatching y generateRound (L2450–L2584 del prototipo 9, AF §4.3).
import { BYE, activePlayers, computeStandings } from './standings';
import type { Mesa, TorneoMotor } from './types';

// Valores del prototipo a conservar salvo decisión contraria (.claude/rules/motor-reglas-negocio.md).
const COSTE_REPETIR_RIVAL = 1e6;
const COSTE_MISMO_CLUB = 5000;
const TOPE_NODOS = 400000;

export interface Historial {
  /** Veces que se han enfrentado cada par (clave `idA|idB` con ids ordenados). */
  met: Record<string, number>;
  /** Descansos previos por jugador. */
  byes: Record<string, number>;
}

const parKey = (a: string, b: string): string => [a, b].sort().join('|');

export function history(s: Pick<TorneoMotor, 'rounds'>): Historial {
  const met: Record<string, number> = {};
  const byes: Record<string, number> = {};
  for (const r of s.rounds) {
    for (const m of r.matches) {
      if (m.b === BYE) byes[m.a] = (byes[m.a] || 0) + 1;
      else { const k = parKey(m.a, m.b); met[k] = (met[k] || 0) + 1; }
    }
  }
  return { met, byes };
}

export interface SolucionEmparejamiento {
  pairs: Array<[number, number]> | null;
  cost: number;
  truncated: boolean;
}

/** Emparejamiento perfecto de coste mínimo por ramificación y poda, con tope de nodos. */
export function solveMatching(n: number, C: number[][], cap: number = TOPE_NODOS): SolucionEmparejamiento {
  const coste = (i: number, j: number): number => C[i]?.[j] ?? 0;
  const cand: number[][] = [];
  for (let i = 0; i < n; i++) {
    const fila: number[] = [];
    for (let j = 0; j < n; j++) if (j !== i) fila.push(j);
    fila.sort((x, y) => coste(i, x) - coste(i, y));
    cand[i] = fila;
  }
  let best = Infinity;
  let bestPairs: Array<[number, number]> | null = null;
  let nodes = 0;
  let truncated = false;
  const used: boolean[] = new Array<boolean>(n).fill(false);
  const pairs: Array<[number, number]> = [];
  const rec = (cur: number): void => {
    if (nodes++ > cap) { truncated = true; return; }
    const i = used.indexOf(false);
    if (i === -1) { if (cur < best) { best = cur; bestPairs = pairs.slice(); } return; }
    used[i] = true;
    for (const j of cand[i] ?? []) {
      if (used[j] || cur + coste(i, j) >= best) continue;
      used[j] = true; pairs.push([i, j]);
      rec(cur + coste(i, j));
      pairs.pop(); used[j] = false;
      if (truncated && bestPairs) break;
    }
    used[i] = false;
  };
  rec(0);
  return { pairs: bestPairs, cost: best, truncated };
}

/** Máximo de rondas por torneo (decidido, AF §10). */
export const MAX_RONDAS = 15;

export interface RondaGenerada {
  matches: Mesa[];
  warnings: string[];
}

const mk = (a: string, b: string): Mesa =>
  ({ a, b, res: '', da: '', db: '', sa: false, sb: false, oa: '', ob: '', ba: '', bb: '', fa: '', fb: '' });

/**
 * Genera los emparejamientos de la siguiente ronda.
 * `locks` = emparejamientos forzados a mano `[idA, idB|BYE]`.
 */
export function generateRound(s: TorneoMotor, locks: Array<[string, string]> = [], rng: () => number = Math.random): RondaGenerada {
  if (s.rounds.length >= MAX_RONDAS) return { matches: [], warnings: [`Se ha alcanzado el máximo de ${MAX_RONDAS} rondas.`] };
  const warnings: string[] = [];
  const first = s.rounds.length === 0;
  const act = activePlayers(s);
  if (act.length < 2) return { matches: [], warnings: ['Hacen falta al menos 2 jugadores activos.'] };
  const actIds = new Set(act.map(p => p.id));
  const H = history(s);
  const stand = computeStandings(s).filter(x => actIds.has(x.id));
  const rank: Record<string, number> = {};
  stand.forEach((x, i) => { rank[x.id] = i; });
  const rk = (id: string): number => rank[id] ?? 0;
  const byId: Record<string, TorneoMotor['players'][number]> = {};
  for (const p of s.players) byId[p.id] = p;
  const nombre = (id: string): string => byId[id]?.name ?? '';
  const exempt = new Set((s.clubExceptions || []).map(c => c.trim().toUpperCase()).filter(Boolean));
  const clubOf = (id: string): string => {
    const c = (byId[id]?.club || '').trim().toUpperCase();
    return (c && c !== '0' && !exempt.has(c)) ? c : '';
  };
  const avoidClub = first || !!s.settings.avoidClubLater;
  const matches: Mesa[] = [];
  const used = new Set<string>();

  for (const [a, b] of locks) {
    if (!actIds.has(a) || used.has(a)) { warnings.push('Emparejamiento fijado ignorado: jugador no disponible.'); continue; }
    if (b !== BYE && (!actIds.has(b) || used.has(b) || a === b)) { warnings.push('Emparejamiento fijado ignorado: jugador no disponible.'); continue; }
    matches.push(Object.assign(mk(a, b), { forced: true }));
    used.add(a);
    if (b !== BYE) used.add(b);
    if (b !== BYE && (H.met[parKey(a, b)] || 0) > 0) warnings.push(`Fijado: ${nombre(a)} y ${nombre(b)} ya habian jugado entre si.`);
  }
  const pool = act.map(p => p.id).filter(id => !used.has(id)).sort((x, y) => rk(x) - rk(y));
  const items = pool.slice();
  if (items.length % 2 === 1) items.push(BYE);
  const pr: Record<string, number> = {};
  pool.forEach((id, i) => { pr[id] = i; });
  const m = pool.length;
  const n = items.length;
  const noise: Record<string, number> = {};
  const nz = (i: number, j: number): number => {
    const k = i + '|' + j;
    return noise[k] ?? (noise[k] = rng());
  };
  const C: number[][] = items.map(() => new Array<number>(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = items[i] as string, b = items[j] as string;
      let c = 0;
      if (a === BYE || b === BYE) {
        const p = a === BYE ? b : a;
        c += COSTE_REPETIR_RIVAL * (H.byes[p] || 0);
        c += first ? nz(i, j) : (m - 1 - (pr[p] ?? 0)) ** 2; // el descanso va al peor clasificado que aún no descansó
      } else {
        c += COSTE_REPETIR_RIVAL * (H.met[parKey(a, b)] || 0);
        if (avoidClub && clubOf(a) && clubOf(a) === clubOf(b)) c += COSTE_MISMO_CLUB;
        c += first ? nz(i, j) : ((pr[a] ?? 0) - (pr[b] ?? 0)) ** 2;
      }
      (C[i] as number[])[j] = c;
      (C[j] as number[])[i] = c;
    }
  }
  if (n > 0) {
    const sol = solveMatching(n, C);
    if (!sol.pairs) return { matches, warnings: warnings.concat('No se pudo calcular el emparejamiento.') };
    if (sol.truncated) warnings.push('Emparejamiento aproximado (demasiadas combinaciones). Revisalo.');
    for (const [i, j] of sol.pairs) {
      let a = items[i] as string, b = items[j] as string;
      if (a === BYE) [a, b] = [b, a];
      matches.push(mk(a, b));
    }
  }
  // avisos
  for (const x of matches) {
    if (x.b === BYE) { if ((H.byes[x.a] || 0) > 0) warnings.push(`${nombre(x.a)} ya descanso en una ronda anterior.`); continue; }
    if (!x.forced && (H.met[parKey(x.a, x.b)] || 0) > 0) warnings.push(`REPETIDO: ${nombre(x.a)} vs ${nombre(x.b)} ya habian jugado (no habia otra combinacion).`);
    if (avoidClub && clubOf(x.a) && clubOf(x.a) === clubOf(x.b)) warnings.push(`Mismo club (${byId[x.a]?.club ?? ''}): ${nombre(x.a)} vs ${nombre(x.b)}.`);
  }
  if (matches.filter(x => x.b === BYE).length > 1) warnings.push('Hay mas de un descanso en esta ronda (descanso fijado a mano con numero par de jugadores).');
  // orden de mesas: mejores clasificados primero (ronda 1: aleatorio)
  const key = (x: Mesa): number => x.b === BYE ? 1e9 : Math.min(rk(x.a), rk(x.b));
  if (!first) matches.sort((x, y) => key(x) - key(y));
  else {
    const byeM = matches.filter(x => x.b === BYE), rest = matches.filter(x => x.b !== BYE);
    matches.length = 0;
    matches.push(...rest, ...byeM);
  }
  return { matches, warnings };
}
