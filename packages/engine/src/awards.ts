// Premios, votaciones, duelo de bandos y diplomas. Port de L2653–L2715 y L2835–L2867 del prototipo 9 (AF §4.5 y §4.8).
import { bandoOf } from './nations';
import { computeStandings, BYE, type Clasificado } from './standings';
import type { Num, TorneoMotor } from './types';

/** votante → (candidato → nota). */
export type Votos = Record<string, Record<string, Num>>;

export interface PremiosEntrada {
  ofic?: boolean; blind?: boolean; fubar?: boolean; depor?: boolean; pintura?: boolean;
  clubPick?: string; bandos?: boolean; cuchara?: boolean; clubBest?: boolean; club?: string | null;
  scores?: { depor?: Votos; pintura?: Votos };
  pinturaOrg?: boolean; pinturaPick?: string; pinturaNo?: Record<string, boolean>;
}

export interface TorneoPremios extends TorneoMotor {
  awards?: PremiosEntrada;
}

export interface PremiosCfg {
  ofic: boolean; blind: boolean; fubar: boolean; depor: boolean; pintura: boolean;
  clubPick: string; bandos: boolean; cuchara: boolean; clubBest: boolean; club: string;
  scores: { depor: Votos; pintura: Votos };
  pinturaOrg: boolean; pinturaPick: string; pinturaNo: Record<string, boolean>;
}

export function awardsCfg(s: { awards?: PremiosEntrada }): PremiosCfg {
  const a = s.awards || {};
  const sc = a.scores || {};
  return {
    ofic: a.ofic !== false, blind: a.blind !== false, fubar: a.fubar !== false, depor: !!a.depor, pintura: !!a.pintura,
    clubPick: a.clubPick || '', bandos: a.bandos !== false, cuchara: a.cuchara !== false, clubBest: !!a.clubBest,
    club: a.club == null ? 'LUDUS' : a.club,
    scores: { depor: sc.depor || {}, pintura: sc.pintura || {} },
    pinturaOrg: !!a.pinturaOrg, pinturaPick: a.pinturaPick || '', pinturaNo: a.pinturaNo || {},
  };
}

export interface Votado {
  id: string;
  name: string;
  sum: number;
  n: number;
  avg: number;
}

/** Puntuaciones 0-10: cada jugador puntúa a los demás (no a sí mismo). Gana la media más alta; en empate, más votos recibidos. */
export function voteRanking(s: TorneoPremios, key: 'depor' | 'pintura'): Votado[] {
  const A = awardsCfg(s);
  const sc = A.scores[key] || {};
  const no: Record<string, boolean> = key === 'pintura' ? A.pinturaNo : {};
  const ids = new Set(s.players.map(p => p.id));
  return s.players.filter(p => !no[p.id]).map(p => {
    let sum = 0, n = 0;
    for (const v of Object.keys(sc)) {
      if (v === p.id || !ids.has(v)) continue;
      const x = sc[v]?.[p.id];
      if (x === '' || x == null) continue;
      const num = +x;
      if (isNaN(num)) continue;
      sum += Math.min(10, Math.max(0, num));
      n++;
    }
    return { id: p.id, name: p.name, sum, n, avg: n ? sum / n : 0 };
  }).sort((a, b) => b.avg - a.avg || b.n - a.n || a.name.localeCompare(b.name));
}

export interface PremioCategoria { key: string; label: string; max: number; winners: Clasificado[] }
export interface PremioVoto { key: string; label: string; max: number; n: number; winners: Clasificado[]; unit?: 'media'; manual?: boolean }
export interface PremioExtra { key: string; label: string; winners: Clasificado[]; manual?: boolean }

export interface ResumenPremios {
  podium: Clasificado[];
  cats: PremioCategoria[];
  votes: PremioVoto[];
  extras: PremioExtra[];
  standings: Clasificado[];
}

export function awardsSummary(s: TorneoPremios): ResumenPremios {
  const A = awardsCfg(s);
  const st = computeStandings(s);
  const top = (f: (x: Clasificado) => number, tie?: (w: Clasificado[]) => Clasificado[]): { max: number; winners: Clasificado[] } => {
    const max = st.reduce((m, x) => Math.max(m, f(x)), 0);
    let w = max > 0 ? st.filter(x => f(x) === max) : [];
    if (w.length > 1 && tie) w = tie(w);
    return { max, winners: w };
  };
  // desempates: oficiales y blindados -> menos dados a favor; FUBAR -> mejor posición en la clasificación
  const fewestDice = (w: Clasificado[]): Clasificado[] => { const m = Math.min(...w.map(x => x.favor)); return w.filter(x => x.favor === m); };
  const bestRank = (w: Clasificado[]): Clasificado[] => { const m = Math.min(...w.map(x => x.rank)); return w.filter(x => x.rank === m); };
  const cats: PremioCategoria[] = [];
  if (A.ofic) cats.push({ key: 'ofic', label: 'Más oficiales enemigos muertos', ...top(x => x.ofi, fewestDice) });
  if (A.blind) cats.push({ key: 'blind', label: 'Más blindados destruidos', ...top(x => x.bli, fewestDice) });
  if (A.fubar) cats.push({ key: 'fubar', label: 'Premio FUBAR (más malas tiradas)', ...top(x => x.fub, bestRank) });
  const votes: PremioVoto[] = [];
  const topVote = (key: 'depor' | 'pintura'): Omit<PremioVoto, 'key' | 'label'> => {
    const r = voteRanking(s, key).filter(x => x.n > 0);
    const f = r[0];
    if (!f) return { max: 0, n: 0, winners: [], unit: 'media' };
    const w = r.filter(x => Math.abs(x.avg - f.avg) < 1e-9 && x.n === f.n);
    return { max: +f.avg.toFixed(2), n: f.n, winners: w.map(x => st.find(y => y.id === x.id) as Clasificado), unit: 'media' };
  };
  if (A.depor) votes.push({ key: 'depor', label: 'Premio a la deportividad', ...topVote('depor') });
  if (A.pintura) {
    if (A.pinturaOrg) {
      const pk = st.find(x => x.id === A.pinturaPick);
      votes.push({ key: 'pintura', label: 'Premio de pintura', max: 0, n: 0, manual: true, winners: pk ? [pk] : [] });
    } else votes.push({ key: 'pintura', label: 'Premio de pintura', ...topVote('pintura') });
  }
  const hasData = st.some(x => x.w + x.d + x.l + x.byes > 0);
  const sameRank = (a: Clasificado, b: Clasificado): boolean => a.pts === b.pts && a.diff === b.diff && Math.abs(a.coef - b.coef) < 1e-9;
  const bestOf = (l: Clasificado[]): Clasificado[] => { const p = l[0]; return p && hasData ? l.filter(x => sameRank(x, p)) : []; };
  const worstOf = (l: Clasificado[]): Clasificado[] => { const p = l[l.length - 1]; return p && hasData ? l.filter(x => sameRank(x, p)) : []; };
  const extras: PremioExtra[] = [];
  if (A.bandos) {
    extras.push({ key: 'aliados', label: 'Mejor jugador de los Aliados', winners: bestOf(st.filter(x => x.bando === 'Aliados')) });
    extras.push({ key: 'eje', label: 'Mejor jugador del Eje', winners: bestOf(st.filter(x => x.bando === 'Eje')) });
  }
  if (A.clubBest && A.club.trim()) {
    const inClub = st.filter(x => (x.club || '').trim().toUpperCase() === A.club.trim().toUpperCase());
    const pick = A.clubPick ? inClub.find(x => x.id === A.clubPick) : undefined;
    extras.push({ key: 'club', label: 'Mejor jugador del club ' + A.club.trim(), manual: !!pick, winners: pick ? [pick] : bestOf(inClub) });
  }
  if (A.cuchara) {
    let w = worstOf(st.filter(x => !x.baja));
    if (w.length > 1) { // desempate: más oficiales propios perdidos, más blindados propios perdidos, más FUBAR
      const k = (x: Clasificado): number[] => [x.ofiSuf, x.bliSuf, x.fub];
      const cmp = (a: number[], b: number[]): number => { for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return (b[i] as number) - (a[i] as number); return 0; };
      w.sort((a, b) => cmp(k(a), k(b)));
      const primero = k(w[0] as Clasificado);
      w = w.filter(x => cmp(k(x), primero) === 0);
    }
    extras.push({ key: 'cuchara', label: 'Cuchara de madera', winners: w });
  }
  return { podium: st.slice(0, 3), cats, votes, extras, standings: st };
}

export interface DuelloBandos { Aliados: number; Eje: number; empates: number; espejo: number; total: number }

/** Victorias Aliados vs Eje: solo cuentan las partidas entre jugadores de bandos distintos. */
export function bandoDuel(s: TorneoMotor): DuelloBandos {
  const byId: Record<string, TorneoMotor['players'][number]> = {};
  for (const p of s.players) byId[p.id] = p;
  const o: DuelloBandos = { Aliados: 0, Eje: 0, empates: 0, espejo: 0, total: 0 };
  for (const r of s.rounds) {
    for (const m of r.matches) {
      if (m.b === BYE || !m.res) continue;
      const ba = bandoOf(byId[m.a]?.nacion), bb = bandoOf(byId[m.b]?.nacion);
      if (!ba || !bb) continue;
      if (ba === bb) { o.espejo++; continue; }
      o.total++;
      if (m.res === 'E') o.empates++;
      else o[m.res === 'A' ? ba : bb]++;
    }
  }
  return o;
}

export interface DiplomaDef { id: string; label: string; rank?: number; src?: 'cats' | 'votes' | 'extras'; key?: string }

export const DIPLOMA_DEFS: readonly DiplomaDef[] = [
  { id: 'p1', label: 'Primer clasificado', rank: 1 }, { id: 'p2', label: 'Segundo clasificado', rank: 2 }, { id: 'p3', label: 'Tercer clasificado', rank: 3 },
  { id: 'eje', label: 'Mejor ejército del Eje', src: 'extras', key: 'eje' }, { id: 'ali', label: 'Mejor ejército Aliado', src: 'extras', key: 'aliados' },
  { id: 'pin', label: 'Premio de pintura', src: 'votes', key: 'pintura' }, { id: 'dep', label: 'Premio a la deportividad', src: 'votes', key: 'depor' },
  { id: 'cuc', label: 'Cuchara de palo', src: 'extras', key: 'cuchara' }, { id: 'tan', label: 'Destructor de tanques', src: 'cats', key: 'blind' },
  { id: 'ofi', label: 'Eliminador de oficiales', src: 'cats', key: 'ofic' }, { id: 'fub', label: 'FuBAR Team', src: 'cats', key: 'fubar' },
];

export interface DiplomaItem { id: string; label: string; name: string; playerId: string }

/** Un diploma por ganador (una persona por empate); lista aparte los premios activos sin ganador. */
export function diplomaPlan(s: TorneoPremios): { items: DiplomaItem[]; missing: string[] } {
  const R = awardsSummary(s);
  const data = R.standings.some(x => x.w + x.d + x.l + x.byes > 0);
  const items: DiplomaItem[] = [];
  const missing: string[] = [];
  for (const d of DIPLOMA_DEFS) {
    let enabled = true;
    let winners: Clasificado[] = [];
    if (d.rank) {
      const x = data ? R.standings[d.rank - 1] : null;
      winners = x ? [x] : [];
    } else {
      const lista: Array<{ key: string; winners: Clasificado[] }> = d.src ? R[d.src] : [];
      const e = lista.find(v => v.key === d.key);
      enabled = !!e;
      winners = e ? e.winners : [];
    }
    if (winners.length) for (const w of winners) items.push({ id: d.id, label: d.label, name: w.name, playerId: w.id });
    else if (enabled) missing.push(d.label);
  }
  return { items, missing };
}
