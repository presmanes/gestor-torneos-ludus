// Histórico de torneos. Port fiel de L2766–L2832 del prototipo (archiveTournament, histYears, mergeHistory, histStats).
import { awardsSummary, type PremioCategoria, type TorneoPremios } from './awards';
import { mKey, type Mision } from './missions';
import { _norm, bandoOf, flagOf, matchNation, type Bando } from './nations';
import { BYE, computeStandings } from './standings';
import type { Num, Resultado } from './types';

export interface ObjetivoPlan { text?: string }
export interface EntradaPlan { key: string; zona: string; tipo: string; obj?: ObjetivoPlan }

/** Campos del torneo que lee `archiveTournament` además de los del motor y los premios. */
export interface TorneoArchivable extends TorneoPremios {
  histId?: string;
  name?: string;
  date?: string;
  posterThumb?: string;
  report?: { organizer?: string };
  scen?: { system?: string; plan?: EntradaPlan[] };
}

export interface RegistroPlan { ronda: number; mision: string; sistema: string; zona: string; tipo: string; obj: string }
export interface RegistroJugador { name: string; club: string; nacion: string; bando: Bando | ''; baja: boolean; lista: Record<string, Num> }
export interface RegistroClasif {
  rank: number; name: string; club: string; nacion: string; bando: Bando | ''; baja: boolean;
  pts: number; w: number; d: number; l: number; favor: number; contra: number; diff: number;
  sec: number; ofi: number; bli: number; fub: number; byes: number; coef: number;
}
export interface RegistroMesa {
  a: string; b: string; res: Resultado; da: Num; db: Num; sa: boolean; sb: boolean;
  oa: Num; ob: Num; ba: Num; bb: Num; fa: Num; fb: Num;
}
export interface RegistroPremio { key: string; label: string; max: number | undefined; names: string[] }

export interface RegistroHistorico {
  id: string; name: string; date: string; year: string; organizer: string; system: string;
  savedAt: string; poster: string;
  players: RegistroJugador[];
  standings: RegistroClasif[];
  rounds: RegistroMesa[][];
  plan: RegistroPlan[];
  awards: { cats: RegistroPremio[]; extras: RegistroPremio[]; votes: RegistroPremio[] };
}

export function archiveTournament(s: TorneoArchivable, missions?: Mision[], now: Date = new Date()): RegistroHistorico {
  const st = computeStandings(s), A = awardsSummary(s);
  const byId: Record<string, { name: string }> = {};
  s.players.forEach(p => { byId[p.id] = p; });
  const nm = (id: string): string => (id === BYE ? BYE : (byId[id] ? byId[id].name : '?'));
  const date = s.date || '';
  const sc = s.scen || {};
  const plan: RegistroPlan[] = (sc.plan || []).map((p, i) => {
    const m: Partial<Mision> = (missions || []).find(x => mKey(x) === p.key) || {};
    return { ronda: i + 1, mision: m.nombre_es || '?', sistema: m.sistema || sc.system || '', zona: p.zona, tipo: p.tipo, obj: (p.obj && p.obj.text) || '' };
  });
  const aw = (c: { key: string; label: string; max?: number; winners: Array<{ name: string }> }): RegistroPremio =>
    ({ key: c.key, label: c.label, max: c.max, names: c.winners.map(w => w.name) });
  return {
    id: s.histId || ('h' + now.getTime().toString(36) + Math.random().toString(36).slice(2, 6)),
    name: s.name || 'Torneo', date, year: date ? date.slice(0, 4) : String(now.getFullYear()),
    organizer: (s.report && s.report.organizer) || '', system: plan.length ? ((plan[0] as RegistroPlan).sistema || sc.system || '') : '',
    savedAt: now.toISOString(), poster: s.posterThumb || '',
    players: s.players.map(p => ({ name: p.name, club: p.club || '', nacion: matchNation(p.nacion) || p.nacion || '', bando: bandoOf(p.nacion), baja: !!p.baja, lista: p.lista || {} })),
    standings: st.map(x => ({
      rank: x.rank, name: x.name, club: x.club || '', nacion: x.nacion, bando: x.bando, baja: x.baja, pts: x.pts, w: x.w, d: x.d, l: x.l,
      favor: x.favor, contra: x.contra, diff: x.diff, sec: x.sec, ofi: x.ofi, bli: x.bli, fub: x.fub, byes: x.byes, coef: +x.coef.toFixed(3),
    })),
    rounds: s.rounds.map(r => r.matches.map(m => ({
      a: nm(m.a), b: nm(m.b), res: m.res || '', da: m.da, db: m.db, sa: !!m.sa, sb: !!m.sb, oa: m.oa, ob: m.ob, ba: m.ba, bb: m.bb, fa: m.fa, fb: m.fb,
    }))),
    plan,
    awards: { cats: A.cats.map((c: PremioCategoria) => aw(c)), extras: A.extras.map(aw), votes: A.votes.map(aw) },
  };
}

export const histYears = (recs: Array<{ year: string }>): string[] => [...new Set(recs.map(r => r.year))].sort().reverse();

export const mergeHistory = <T extends { id: string }>(base: T[], incoming: T[]): T[] => {
  const m = new Map(base.map(r => [r.id, r]));
  incoming.forEach(r => m.set(r.id, r));
  return [...m.values()];
};

const _key = (r: { date?: string; savedAt?: string }): string => r.date || r.savedAt || '';

export interface StatJugadorHist {
  name: string; torneos: number; w: number; d: number; l: number; pts: number; titulos: number; podios: number;
  mejor: number | null; premios: Record<string, number>; ejercitos: Record<string, number>; pct: number; ejercito: string;
}
export interface StatEjercitoHist { nombre: string; flag: string; bando: Bando | ''; n: number; w: number; d: number; l: number; pct: number }
export interface StatsHistorico<R = RegistroHistorico> {
  torneos: number; participaciones: number; jugadores: number; partidas: number;
  bando: { Aliados: number; Eje: number; empates: number; espejo: number };
  armies: StatEjercitoHist[]; missions: Array<{ name: string; n: number }>; players: StatJugadorHist[];
  last: R | null;
}

type RegistroLeido = Pick<RegistroHistorico, 'players' | 'standings' | 'rounds' | 'plan' | 'awards'> & { date?: string; savedAt?: string };

export function histStats<R extends RegistroLeido>(recs: R[]): StatsHistorico<R> {
  const out: StatsHistorico<R> = {
    torneos: recs.length, participaciones: 0, jugadores: 0, partidas: 0, bando: { Aliados: 0, Eje: 0, empates: 0, espejo: 0 },
    armies: [], missions: [], players: [], last: null,
  };
  type P = Omit<StatJugadorHist, 'pct' | 'ejercito'>;
  const Pl: Record<string, P> = {}, Ar: Record<string, Omit<StatEjercitoHist, 'pct'>> = {}, Mi: Record<string, number> = {};
  const pl = (name: string): P => {
    const k = _norm(name);
    return Pl[k] || (Pl[k] = { name, torneos: 0, w: 0, d: 0, l: 0, pts: 0, titulos: 0, podios: 0, mejor: null, premios: {}, ejercitos: {} });
  };
  recs.slice().sort((a, b) => _key(a).localeCompare(_key(b))).forEach(r => {
    const nTot = r.standings.length;
    const nat: Record<string, { bando?: Bando | '' }> = {};
    r.players.forEach(p => { nat[_norm(p.name)] = p; });
    r.standings.forEach(x => {
      out.participaciones++;
      const p = pl(x.name);
      p.name = x.name; p.torneos++; p.w += x.w; p.d += x.d; p.l += x.l; p.pts += x.pts;
      if (nTot >= 2 && x.rank === 1) p.titulos++;
      if (nTot >= 2 && x.rank <= 3) p.podios++;
      p.mejor = p.mejor === null ? x.rank : Math.min(p.mejor, x.rank);
      if (x.nacion) {
        p.ejercitos[x.nacion] = (p.ejercitos[x.nacion] || 0) + 1;
        const a = Ar[x.nacion] || (Ar[x.nacion] = { nombre: x.nacion, flag: flagOf(x.nacion), bando: bandoOf(x.nacion), n: 0, w: 0, d: 0, l: 0 });
        a.n++; a.w += x.w; a.d += x.d; a.l += x.l;
      }
    });
    r.rounds.forEach(ms => ms.forEach(m => {
      if (m.b === BYE || !m.res) return;
      out.partidas++;
      const ba = (nat[_norm(m.a)] || {}).bando, bb = (nat[_norm(m.b)] || {}).bando;
      if (!ba || !bb) return;
      if (ba === bb) { out.bando.espejo++; return; }
      if (m.res === 'E') out.bando.empates++; else out.bando[m.res === 'A' ? ba : bb]++;
    }));
    (r.plan || []).forEach(q => { Mi[q.mision] = (Mi[q.mision] || 0) + 1; });
    const aw = r.awards || {};
    ([] as RegistroPremio[]).concat(aw.cats || [], aw.extras || [], aw.votes || []).forEach(c =>
      c.names.forEach(n => { const p = pl(n); p.premios[c.key] = (p.premios[c.key] || 0) + 1; }));
  });
  out.jugadores = Object.keys(Pl).length;
  out.players = Object.values(Pl).map(p => {
    const g = p.w + p.d + p.l;
    const top = Object.entries(p.ejercitos).sort((a, b) => b[1] - a[1])[0];
    return Object.assign({}, p, { pct: g ? p.w / g : 0, ejercito: top ? top[0] : '' });
  }).sort((a, b) => b.titulos - a.titulos || b.podios - a.podios || b.pts - a.pts || a.name.localeCompare(b.name));
  out.armies = Object.values(Ar).map(a => Object.assign({}, a, { pct: (a.w + a.d + a.l) ? a.w / (a.w + a.d + a.l) : 0 }))
    .sort((a, b) => b.n - a.n || a.nombre.localeCompare(b.nombre));
  out.missions = Object.entries(Mi).map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
  out.last = recs.length ? (recs.slice().sort((a, b) => _key(b).localeCompare(_key(a)))[0] as R) : null;
  return out;
}
