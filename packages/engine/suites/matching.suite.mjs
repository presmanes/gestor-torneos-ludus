// Caracterización de AF §4.3 (L2450–L2584): solveMatching y generateRound. Valores calculados a mano.
import { mulberry32, makePlayers, makeTournament } from '../tools/synthetic.mjs';

export function suite(M, test, assert) {
  const BYE = M.BYE;
  const half = () => 0.5; // rng constante: todo el ruido de la ronda 1 vale 0,5

  const jug = (id, name, club = '', extra = {}) => ({ id, name, club, nacion: 'Alemania', baja: false, lista: {}, ...extra });
  const grupo = (clubs = ['', '', '', '']) => clubs.map((c, i) => jug('p' + (i + 1), 'ABCDEFGH'[i], c));
  const torneo = (players, rondas = [], extra = {}) => {
    const s = makeTournament(players, extra);
    s.rounds = rondas.map(matches => ({ matches, locks: [] }));
    return s;
  };
  const mesa = (a, b, res = '') => ({ a, b, res });
  const pares = r => r.matches.map(m => [m.a, m.b]);

  /* ---------- solveMatching ---------- */

  test('solveMatching: n=2', () => {
    const r = M.solveMatching(2, [[0, 5], [5, 0]]);
    assert.deepEqual(r, { pairs: [[0, 1]], cost: 5, truncated: false });
  });

  test('solveMatching: no es voraz; devuelve el coste mínimo', () => {
    // Voraz desde 0 elegiría (0,1)+(2,3)=101; el óptimo es (0,2)+(1,3)=4.
    const C = [[0, 1, 2, 50], [1, 0, 50, 2], [2, 50, 0, 100], [50, 2, 100, 0]];
    assert.deepEqual(M.solveMatching(4, C), { pairs: [[0, 2], [1, 3]], cost: 4, truncated: false });
  });

  test('solveMatching: tope de nodos agotado tras hallar una solución → aproximada y truncated', () => {
    const C = [[0, 1, 2, 50], [1, 0, 50, 2], [2, 50, 0, 100], [50, 2, 100, 0]];
    assert.deepEqual(M.solveMatching(4, C, 2), { pairs: [[0, 1], [2, 3]], cost: 101, truncated: true });
  });

  test('solveMatching: tope agotado sin ninguna solución → pairs null', () => {
    const C = Array.from({ length: 8 }, (_, i) => Array.from({ length: 8 }, (_, j) => (i === j ? 0 : 1 + ((i * 7 + j * 3) % 5))));
    const r = M.solveMatching(8, C, 1);
    assert.equal(r.pairs, null);
    assert.equal(r.truncated, true);
    assert.equal(r.cost, Infinity);
  });

  /* ---------- generateRound: casos pequeños ---------- */

  test('menos de 2 jugadores activos: sin mesas y aviso', () => {
    const s = torneo([jug('p1', 'A'), jug('p2', 'B', '', { baja: true })]);
    assert.deepEqual(M.generateRound(s, [], half), { matches: [], warnings: ['Hacen falta al menos 2 jugadores activos.'] });
  });

  test('ronda 1 con ruido constante: pares por orden (A-B, C-D), mesa vacía con la forma esperada', () => {
    const r = M.generateRound(torneo(grupo()), [], half);
    assert.deepEqual(pares(r), [['p1', 'p2'], ['p3', 'p4']]);
    assert.deepEqual(r.warnings, []);
    assert.deepEqual(r.matches[0], { a: 'p1', b: 'p2', res: '', da: '', db: '', sa: false, sb: false, oa: '', ob: '', ba: '', bb: '', fa: '', fb: '' });
  });

  test('ronda 1 evita el mismo club (+5000)', () => {
    const r = M.generateRound(torneo(grupo(['X', 'X', 'Y', 'Y'])), [], half);
    assert.deepEqual(pares(r), [['p1', 'p3'], ['p2', 'p4']]);
    assert.deepEqual(r.warnings, []);
  });

  test('mismo club: ignora club vacío, "0" y clubes exentos (sin distinguir mayúsculas ni espacios)', () => {
    // Los cuatro en el mismo club: solo avisa si el club cuenta.
    for (const c of ['', '0', 'LUDUS', ' ludus ']) {
      const r = M.generateRound(torneo(grupo([c, c, c, c])), [], half);
      assert.deepEqual(r.warnings, [], `club "${c}" no debe contar`);
    }
    const control = M.generateRound(torneo(grupo(['X', 'X', 'X', 'X'])), [], half);
    assert.equal(control.warnings.length, 2);
  });

  test('mismo club inevitable: se empareja igualmente y avisa', () => {
    const r = M.generateRound(torneo(grupo(['X', 'X', 'X', 'X'])), [], half);
    assert.deepEqual(pares(r), [['p1', 'p2'], ['p3', 'p4']]);
    assert.deepEqual(r.warnings, ['Mismo club (X): A vs B.', 'Mismo club (X): C vs D.']);
  });

  test('avoidClubLater=false: en la ronda 2 el club ya no pesa; true: sí', () => {
    // R1: A>B, C>D (clubs X,X,Y,Y). R2 por ranking A,C,B,D: A-C, B-D (sin conflicto de club).
    // Se prueba con A,B en X y C,D en X para forzar conflicto.
    const r1 = [mesa('p1', 'p2', 'A'), mesa('p3', 'p4', 'A')];
    const base = grupo(['X', 'Y', 'Y', 'X']); // A,D en X; B,C en Y
    const sinEvitar = M.generateRound(torneo(base, [r1]), [], half);
    assert.deepEqual(pares(sinEvitar), [['p1', 'p3'], ['p2', 'p4']]); // suizo A-C, B-D; sin avisos de club
    assert.deepEqual(sinEvitar.warnings, []);
    const evitando = M.generateRound(torneo(base, [r1], { settings: { ptsWin: 3, ptsDraw: 1, ptsLoss: 0, ptsSec: 1, byePts: 3, avoidClubLater: true } }), [], half);
    assert.deepEqual(pares(evitando), [['p1', 'p3'], ['p2', 'p4']]); // ya no hay conflicto de club: igual resultado, sin avisos
    assert.deepEqual(evitando.warnings, []);
  });

  test('ronda 2 suiza: vecinos de ranking y sin repetir rival', () => {
    // R1: A>B, C>D → ranking A, C, B, D. Costes: A-C 1, B-D 1, A-B y C-D repetidos (1e6+4).
    const s = torneo(grupo(), [[mesa('p1', 'p2', 'A'), mesa('p3', 'p4', 'A')]]);
    const r = M.generateRound(s, [], half);
    assert.deepEqual(pares(r), [['p1', 'p3'], ['p2', 'p4']]);
    assert.deepEqual(r.warnings, []);
  });

  test('rival repetido inevitable: aviso REPETIDO', () => {
    const s = torneo([jug('p1', 'A'), jug('p2', 'B')], [[mesa('p1', 'p2', 'A')]]);
    const r = M.generateRound(s, [], half);
    assert.deepEqual(pares(r), [['p1', 'p2']]);
    assert.deepEqual(r.warnings, ['REPETIDO: A vs B ya habian jugado (no habia otra combinacion).']);
  });

  test('número impar: BYE al final de la mesa; ronda 1', () => {
    const r = M.generateRound(torneo(grupo().slice(0, 3)), [], half);
    assert.deepEqual(pares(r), [['p1', 'p2'], ['p3', BYE]]);
    assert.deepEqual(r.warnings, []);
  });

  test('número impar, ronda 2: el descanso va al peor clasificado que aún no descansó', () => {
    // R1: A>B, C descansa. Ranking A, C, B. BYE: A cuesta 4, C 1e6+1, B 0 → B descansa; A-C juegan.
    const s = torneo(grupo().slice(0, 3), [[mesa('p1', 'p2', 'A'), mesa('p3', BYE)]]);
    const r = M.generateRound(s, [], half);
    assert.deepEqual(pares(r), [['p1', 'p3'], ['p2', BYE]]);
    assert.deepEqual(r.warnings, []);
  });

  test('descanso repetido inevitable: aviso', () => {
    // Con 1 solo jugador activo extra no cabe; usar 3 jugadores donde todos ya descansaron.
    const s = torneo(grupo().slice(0, 3), [
      [mesa('p1', 'p2', 'A'), mesa('p3', BYE)],
      [mesa('p1', 'p3', 'A'), mesa('p2', BYE)],
      [mesa('p2', 'p3', 'A'), mesa('p1', BYE)],
    ]);
    const r = M.generateRound(s, [], half);
    const bye = r.matches.find(m => m.b === BYE);
    assert.ok(r.warnings.some(w => w.endsWith('ya descanso en una ronda anterior.')), JSON.stringify(r.warnings));
    assert.ok(bye);
  });

  test('las bajas no se emparejan', () => {
    const ps = grupo();
    ps[3].baja = true;
    const r = M.generateRound(torneo(ps), [], half);
    assert.deepEqual(pares(r), [['p1', 'p2'], ['p3', BYE]]);
  });

  test('emparejamiento fijado: forced=true, se respeta y el resto se empareja', () => {
    const r = M.generateRound(torneo(grupo()), [['p1', 'p3']], half);
    assert.deepEqual(pares(r), [['p1', 'p3'], ['p2', 'p4']]);
    assert.equal(r.matches[0].forced, true);
    assert.equal(r.matches[1].forced, undefined);
    assert.deepEqual(r.warnings, []);
  });

  test('fijado ignorado si el jugador no está disponible (baja, repetido, inexistente o contra sí mismo)', () => {
    const ps = grupo();
    ps[3].baja = true;
    const aviso = 'Emparejamiento fijado ignorado: jugador no disponible.';
    const r = M.generateRound(torneo(ps), [['p1', 'p4'], ['zz', 'p2'], ['p2', 'p2']], half);
    assert.deepEqual(r.warnings, [aviso, aviso, aviso]);
    assert.deepEqual(pares(r), [['p1', 'p2'], ['p3', BYE]]);
  });

  test('fijado que ya jugó entre sí: se mantiene con aviso', () => {
    const s = torneo(grupo(), [[mesa('p1', 'p2', 'A'), mesa('p3', 'p4', 'A')]]);
    const r = M.generateRound(s, [['p1', 'p2']], half);
    // C y D ya habían jugado y quedan solos: también salta REPETIDO.
    assert.deepEqual(r.warnings, ['Fijado: A y B ya habian jugado entre si.', 'REPETIDO: C vs D ya habian jugado (no habia otra combinacion).']);
    assert.deepEqual(pares(r), [['p1', 'p2'], ['p3', 'p4']]);
  });

  test('BYE fijado con número par: se acepta y avisa de más de un descanso', () => {
    const r = M.generateRound(torneo(grupo()), [['p1', BYE]], half);
    // Ronda 1: primero las mesas sin BYE, luego los descansos (el fijado y el de la propia ronda).
    assert.deepEqual(pares(r), [['p2', 'p3'], ['p1', BYE], ['p4', BYE]]);
    assert.deepEqual(r.warnings, ['Hay mas de un descanso en esta ronda (descanso fijado a mano con numero par de jugadores).']);
  });

  test('ronda 1 con rng sembrado: determinista', () => {
    const mk = seed => M.generateRound(torneo(makePlayers(8, mulberry32(5))), [], mulberry32(seed));
    assert.deepEqual(mk(9), mk(9));
  });

  /* ---------- 16 jugadores (H8) ---------- */

  function simular(nJug, rondas, seed) {
    const rng = mulberry32(seed);
    const s = torneo(makePlayers(nJug, mulberry32(seed + 1000)));
    const avisos = [];
    for (let r = 0; r < rondas; r++) {
      const g = M.generateRound(s, [], rng);
      avisos.push(g.warnings);
      const ids = g.matches.flatMap(m => (m.b === BYE ? [m.a] : [m.a, m.b]));
      assert.equal(new Set(ids).size, nJug, `ronda ${r + 1}: cada jugador exactamente una vez`);
      assert.equal(ids.length, nJug);
      g.matches.forEach(m => { m.res = m.b === BYE ? '' : 'ABE'[Math.floor(rng() * 3)]; });
      s.rounds.push({ matches: g.matches, locks: [] });
    }
    return avisos;
  }

  test('H8: 16 jugadores, 6 rondas: nunca se alcanza el tope de nodos', () => {
    for (const seed of [1, 2, 3]) {
      const avisos = simular(16, 6, seed).flat();
      assert.ok(!avisos.some(w => /aproximado|No se pudo/.test(w)), `semilla ${seed}: ${JSON.stringify(avisos)}`);
    }
  });

  test('H8: 15 jugadores (con BYE), 6 rondas: nunca se alcanza el tope de nodos', () => {
    const avisos = simular(15, 6, 4).flat();
    assert.ok(!avisos.some(w => /aproximado|No se pudo/.test(w)), JSON.stringify(avisos));
  });
}
