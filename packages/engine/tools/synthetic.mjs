// Datos sintéticos y RNG determinista para los tests. Todo inventado: sin datos reales.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const NOMBRES = ['Aldo', 'Berta', 'Cosme', 'Dora', 'Elio', 'Fina', 'Gael', 'Hilda', 'Ivo', 'Jara', 'Kilian', 'Lola'];
const APELLIDOS = ['Pruebas', 'Ficticio', 'Muestra', 'Ejemplar', 'Simulado', 'Inventado', 'Falso', 'Dummy'];
const CLUBES = ['Club Alfa', 'Club Beta', 'Club Gamma', 'Club Delta', ''];
const NACIONES = ['Alemania', 'USA', 'Gran Bretaña', 'Italia Regio Ejercito'];
const LISTA_CAMPOS = ['dados', 'pel', 'inf', 'ing', 'blp', 'bln', 'art', 'pes', 'rec', 'cmd'];

const pick = (arr, rng) => arr[Math.floor(rng() * arr.length)];

export function makePlayers(n, rng) {
  if (n > NOMBRES.length * APELLIDOS.length) throw new Error('demasiados jugadores sintéticos');
  const usados = new Set();
  const players = [];
  while (players.length < n) {
    const name = `${pick(NOMBRES, rng)} ${pick(APELLIDOS, rng)}`;
    if (usados.has(name)) continue;
    usados.add(name);
    const lista = {};
    for (const k of LISTA_CAMPOS) lista[k] = Math.floor(rng() * 6);
    players.push({
      id: 'p' + (players.length + 1),
      name,
      club: pick(CLUBES, rng),
      nacion: pick(NACIONES, rng),
      baja: false,
      lista,
    });
  }
  return players;
}

// Mismo esqueleto que fresh() del prototipo (L2878), sin cartel ni datos del club.
export function makeTournament(players, overrides = {}) {
  return {
    name: 'Torneo sintético',
    date: '2026-01-01',
    nextId: players.length + 1,
    players,
    clubExceptions: ['LUDUS'],
    report: { conditions: '', formUrl: '', organizer: '' },
    settings: { ptsWin: 3, ptsDraw: 1, ptsLoss: 0, ptsSec: 1, byePts: 3, avoidClubLater: false },
    rounds: [],
    scen: { system: '', selected: {}, numRounds: 3, plan: [] },
    ...overrides,
  };
}

// RNG guionizado: devuelve los valores dados y falla si se piden de más.
export function scripted(values) {
  let i = 0;
  const f = () => { if (i >= values.length) throw new Error('rng agotado'); return values[i++]; };
  f.remaining = () => values.length - i;
  return f;
}

// Valor de rng que produce la cara `v` (1..sides) en `1 + floor(rng() * sides)`.
export const die = (v, sides = 6) => (v - 0.5) / sides;
