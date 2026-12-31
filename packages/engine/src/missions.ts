// Misiones: CSV y sorteo de escenarios. Port de L2588–L2651 del prototipo 9 (AF §4.4).
import { shuffled } from './random';

export const MISSION_COLS = ['sistema', 'num', 'nombre_es', 'nombre_en', 'zona', 'tipo_despliegue', 'avanzado', 'flanqueo', 'oculto',
  'bombardeo', 'niebla_permitida', 'turnos', 'dif_victoria', 'objetivos', 'puntuacion', 'victoria', 'notas'] as const;

/** Fila de CSV ya con cabeceras en minúsculas y valores recortados. */
export type FilaCsv = Record<string, string | undefined>;

export interface Mision extends FilaCsv {
  sistema: string;
  num: string;
  nombre_es: string;
  zona: string;
  tipo_despliegue: string;
}

export interface Objetivos {
  text: string;
  value: number | null;
  rolls?: number[];
}

export interface Escenario {
  key: string;
  reveal: boolean;
  zr?: number;
  zona: string;
  tr?: number;
  tre?: number;
  tipo: string;
  obj: Objetivos;
}

export const mKey = (m: FilaCsv): string => m.sistema + '|' + m.num;

/** Quita BOM, autodetecta `;` o `,` por la primera línea, admite comillas dobles escapadas y saltos dentro de comillas. */
export function parseCSV(text: string): Array<Record<string, string>> {
  text = text.replace(/^\uFEFF/, '');
  const first = text.split(/\r?\n/)[0] || '';
  const d = first.split(';').length >= first.split(',').length ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i] as string;
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c;
    } else if (c === '"') q = true;
    else if (c === d) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some(x => x.trim() !== '')) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some(x => x.trim() !== '')) rows.push(row);
  if (!rows.length) return [];
  const head = (rows[0] as string[]).map(h => h.trim().toLowerCase());
  return rows.slice(1).map(r => {
    const o: Record<string, string> = {};
    head.forEach((h, i) => { o[h] = (r[i] || '').trim(); });
    return o;
  });
}

/** Devuelve como mucho 8 errores. */
export function validateMissions(rows: FilaCsv[]): string[] {
  const errs: string[] = [];
  const primera = rows[0];
  if (!primera) return ['El archivo no tiene misiones.'];
  for (const c of ['sistema', 'num', 'nombre_es', 'zona', 'tipo_despliegue']) {
    if (!(c in primera)) errs.push('Falta la columna obligatoria: ' + c);
  }
  if (errs.length) return errs;
  const seen = new Set<string>();
  rows.forEach((m, i) => {
    const l = 'Fila ' + (i + 2) + ': ';
    if (!m.sistema || !m.num || !m.nombre_es) errs.push(l + 'sistema, num y nombre_es son obligatorios.');
    if (seen.has(mKey(m))) errs.push(l + 'misión repetida (' + mKey(m) + ').');
    seen.add(mKey(m));
    if (!/^\d+$/.test(String(m.num))) errs.push(l + 'num debe ser un numero entero.');
  });
  return errs.slice(0, 8);
}

/** BOM + `;` + CRLF; entrecomilla los valores que contienen `;`, `"` o saltos de línea. */
export function missionsToCSV(rows: FilaCsv[]): string {
  const q = (v: unknown): string => {
    const s = String(v == null ? '' : v);
    return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  return '\uFEFF' + [MISSION_COLS.join(';')].concat(rows.map(m => MISSION_COLS.map(c => q(m[c])).join(';'))).join('\r\n');
}

const d6 = (rng: () => number): number => 1 + Math.floor(rng() * 6);

/** Reconoce `[N]D<lados>+<base>` (p. ej. `1D4+3`, `D3+4`): tira y suma. Otro texto se devuelve tal cual. */
export function rollObjectives(expr: string | undefined, rng: () => number): Objetivos {
  const m = /^\s*(\d*)\s*[dD](\d+)\s*\+\s*(\d+)/.exec(expr || '');
  if (!m) return { text: expr || '', value: null };
  const n = Number(m[1] || 1), s = Number(m[2]), b = Number(m[3]);
  let v = b;
  const rolls: number[] = [];
  for (let i = 0; i < n; i++) { const r = 1 + Math.floor(rng() * s); rolls.push(r); v += r; }
  return { text: v + ' objetivos', value: v, rolls };
}

/** Sortea zona y despliegue si la misión lo pide; si no permite niebla, el 6 se repite (y se cuenta en `tre`). */
export function drawOne(m: Mision, rng: () => number = Math.random): Escenario {
  const o: Partial<Escenario> & { key: string; reveal: boolean } = { key: mKey(m), reveal: false };
  if (m.zona === 'SORTEO') { o.zr = d6(rng); o.zona = o.zr <= 3 ? 'BORDE_LARGO' : 'CUADRANTES'; } else o.zona = m.zona;
  if (m.tipo_despliegue === 'SORTEO') {
    let r = d6(rng), re = 0;
    while (r === 6 && m.niebla_permitida !== 'SI') { re++; r = d6(rng); }
    o.tr = r; o.tre = re;
    o.tipo = r <= 3 ? 'ENCUENTRO_COMPROMETIDO' : r <= 5 ? 'POSICIONES_PREPARADAS' : 'NIEBLA_DE_GUERRA';
  } else o.tipo = m.tipo_despliegue;
  o.obj = rollObjectives(m.objetivos, rng);
  return o as Escenario;
}

/** Baraja el conjunto y toma `n` distintas; `null` si no hay suficientes. */
export function drawScenarios(pool: readonly Mision[], n: number, rng: () => number = Math.random): Escenario[] | null {
  if (pool.length < n) return null;
  return shuffled(pool, rng).slice(0, n).map(m => drawOne(m, rng));
}
