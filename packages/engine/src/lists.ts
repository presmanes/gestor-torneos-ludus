// Listas de ejército, estadísticas de inicio e importación del formulario. Port de L2718–L2763 del prototipo con las
// divergencias DECIDIDAS por el usuario: H16 (columna «dados»), rechazo de jugadores existentes y tope de 16 jugadores.
import { _norm, bandoOf, flagOf, matchNation, type Bando } from './nations';
import type { Jugador } from './types';

export type CampoLista = 'dados' | 'pel' | 'inf' | 'ing' | 'blp' | 'bln' | 'art' | 'pes' | 'rec' | 'cmd';

export const LIST_FIELDS: ReadonlyArray<readonly [CampoLista, string]> = [
  ['dados', 'Dados de órdenes'], ['pel', 'Nº de pelotones'], ['inf', 'Pelotones de infantería'], ['ing', 'Pelotones de ingenieros'],
  ['blp', 'Pelotones de blindados'], ['bln', 'Nº de blindados'], ['art', 'Pelotones de artillería'],
  ['pes', 'Pelotones de armas pesadas'], ['rec', 'Pelotones de reconocimiento'], ['cmd', 'Comandantes de compañía'],
];

/** Entero de un texto tecleado (quita todo salvo dígitos y «-»); `null` si no hay número. */
export const _num = (v: unknown): number | null => {
  const n = parseInt(String(v == null ? '' : v).replace(/[^\d-]/g, ''), 10);
  return isNaN(n) ? null : n;
};

/** Máximo de jugadores por torneo, contando las bajas (decidido, AF §10). */
export const MAX_JUGADORES = 16;

const MOTIVO_DUPLICADO = 'Ya existe un jugador con ese nombre.';
const MOTIVO_LLENO = `Se ha alcanzado el máximo de ${MAX_JUGADORES} jugadores.`;

/** «Ya existe» = mismo nombre normalizado (mayúsculas, tildes y espacios no cuentan). */
const existe = (s: Pick<TorneoJugadores, 'players'>, name: string): boolean => {
  const k = _norm(name);
  return s.players.some(p => _norm(p.name) === k);
};

export interface TorneoJugadores {
  players: Jugador[];
  nextId: number;
}

export interface MetricaLista {
  key: CampoLista;
  label: string;
  n: number;
  hist: Array<[number, number]>;
  total: number;
  aliados: number;
  eje: number;
  avg: number;
}

export interface EjercitoStat {
  nombre: string;
  n: number;
  flag: string;
  bando: Bando | '';
}

export interface ListStats {
  players: number;
  bando: Record<'Aliados' | 'Eje' | 'Sin ejército', number>;
  armies: EjercitoStat[];
  metrics: MetricaLista[];
}

export function listStats(s: Pick<TorneoJugadores, 'players'>, all?: boolean): ListStats {
  const ps = s.players.filter(p => all || !p.baja);
  const bando: ListStats['bando'] = { Aliados: 0, Eje: 0, 'Sin ejército': 0 };
  const armies: Record<string, EjercitoStat> = {};
  ps.forEach(p => {
    const b = bandoOf(p.nacion);
    bando[b || 'Sin ejército']++;
    const n = matchNation(p.nacion) || '';
    if (n) {
      armies[n] = armies[n] ?? { nombre: n, n: 0, flag: flagOf(n), bando: b };
      armies[n].n++;
    }
  });
  const metrics = LIST_FIELDS.map(([key, label]): MetricaLista => {
    const vals = ps
      .map(p => ({ v: _num((p.lista ?? {})[key]), b: bandoOf(p.nacion) }))
      .filter((x): x is { v: number; b: Bando | '' } => x.v !== null);
    const h: Record<number, number> = {};
    vals.forEach(x => { h[x.v] = (h[x.v] ?? 0) + 1; });
    const sum = (b?: Bando) => vals.filter(x => !b || x.b === b).reduce((t, x) => t + x.v, 0);
    return {
      key, label, n: vals.length,
      hist: Object.keys(h).map(Number).sort((a, b) => a - b).map((v): [number, number] => [v, h[v] ?? 0]),
      total: sum(), aliados: sum('Aliados'), eje: sum('Eje'), avg: vals.length ? sum() / vals.length : 0,
    };
  });
  return {
    players: ps.length, bando,
    armies: Object.values(armies).sort((a, b) => b.n - a.n || a.nombre.localeCompare(b.nombre)),
    metrics,
  };
}

export interface FilaRechazada {
  /** Posición de la fila de datos en el CSV, desde 1 (sin contar la cabecera; cuenta también las filas sin nombre). */
  fila: number;
  nombre: string;
  motivo: string;
}

export interface ResultadoImportacion {
  added: number;
  /** Siempre 0: los jugadores existentes se rechazan, no se actualizan. Se conserva por compatibilidad de forma con el prototipo. */
  updated: number;
  unmatched: string[];
  skipped: number;
  /** Solo presente si alguna fila se rechazó. */
  rejected?: FilaRechazada[];
  error?: string;
}

/**
 * Importa filas de un CSV de formulario. Importación PARCIAL: añade las filas válidas y rechaza (sin modificar nada) las
 * de un jugador que ya existe o que superan el máximo de 16 jugadores; las rechazadas se devuelven en `rejected`.
 */
export function importPlayers(rows: Array<Record<string, string>>, s: TorneoJugadores): ResultadoImportacion {
  const res: ResultadoImportacion = { added: 0, updated: 0, unmatched: [], skipped: 0 };
  const primera = rows[0];
  if (!primera) return res;
  const keys: Array<[string, string]> = Object.keys(primera).map(k => [k, _norm(k)]);
  const find = (f: (k: string) => boolean): string | null => {
    const x = keys.find(k => f(k[1]));
    return x ? x[0] : null;
  };
  const OTH = /(infanter|ingenier|blindad|artiller|pesad|reconoc|recce|comandan)/;
  const col: Record<string, string | null> = {
    nombre: find(k => /nombre/.test(k)), nacion: find(k => /naci|ejercito/.test(k)), club: find(k => /club/.test(k)),
    dados: find(k => /\bdados\b/.test(k)), inf: find(k => /infanter/.test(k)), ing: find(k => /ingenier/.test(k)),
    blp: find(k => /pelotones/.test(k) && /blindad/.test(k)), bln: find(k => /blindad/.test(k) && !/pelotones/.test(k)),
    art: find(k => /artiller/.test(k)), pes: find(k => /pesad/.test(k)), rec: find(k => /reconoc|recce/.test(k)),
    cmd: find(k => /comandan/.test(k)), pel: find(k => /pelotones/.test(k) && !OTH.test(k)),
  };
  const colNombre = col['nombre'];
  if (!colNombre) return Object.assign(res, { error: 'No encuentro la columna del nombre.' });
  rows.forEach((r, i) => {
    const name = (r[colNombre] || '').trim();
    if (!name) { res.skipped++; return; }
    const rechazar = (motivo: string): void => { (res.rejected = res.rejected ?? []).push({ fila: i + 1, nombre: name, motivo }); };
    if (existe(s, name)) { rechazar(MOTIVO_DUPLICADO); return; }
    if (s.players.length >= MAX_JUGADORES) { rechazar(MOTIVO_LLENO); return; }
    const p: Jugador = { id: 'p' + (s.nextId++), name, club: '', nacion: '', baja: false };
    s.players.push(p);
    res.added++;
    const cClub = col['club'], cNacion = col['nacion'];
    if (cClub && (r[cClub] || '').trim()) p.club = (r[cClub] as string).trim();
    if (cNacion && (r[cNacion] || '').trim()) {
      const m = matchNation(r[cNacion]);
      if (m) p.nacion = m;
      else res.unmatched.push((r[cNacion] as string).trim());
    }
    const lista = (p.lista = p.lista ?? {});
    LIST_FIELDS.forEach(([k]) => {
      const c = col[k];
      if (c) {
        const n = _num(r[c]);
        if (n !== null) lista[k] = n;
      }
    });
  });
  return res;
}

export interface AltaJugador {
  name: string;
  club?: string;
  nacion?: string;
}

export type ResultadoAlta = { ok: true; player: Jugador } | { ok: false; error: string };

/** Alta de un jugador con las mismas reglas que la importación: nombre obligatorio, sin duplicados y máximo 16. */
export function addPlayer(s: TorneoJugadores, datos: AltaJugador): ResultadoAlta {
  const name = (datos.name || '').trim();
  if (!name) return { ok: false, error: 'El nombre es obligatorio.' };
  if (existe(s, name)) return { ok: false, error: MOTIVO_DUPLICADO };
  if (s.players.length >= MAX_JUGADORES) return { ok: false, error: MOTIVO_LLENO };
  const player: Jugador = { id: 'p' + (s.nextId++), name, club: (datos.club || '').trim(), nacion: matchNation(datos.nacion), baja: false };
  s.players.push(player);
  return { ok: true, player };
}

/**
 * Edición de un jugador existente (reemplazo completo de nombre, club y ejército). Mismas reglas de nombre que el alta;
 * el duplicado se comprueba contra los demás jugadores, así que puede conservar su propio nombre.
 */
export function editPlayer(s: TorneoJugadores, id: string, datos: AltaJugador): ResultadoAlta {
  const player = s.players.find(p => p.id === id);
  if (!player) return { ok: false, error: 'El jugador no existe.' };
  const name = (datos.name || '').trim();
  if (!name) return { ok: false, error: 'El nombre es obligatorio.' };
  const k = _norm(name);
  if (s.players.some(p => p.id !== id && _norm(p.name) === k)) return { ok: false, error: MOTIVO_DUPLICADO };
  Object.assign(player, { name, club: (datos.club || '').trim(), nacion: matchNation(datos.nacion) });
  return { ok: true, player };
}
