// Caracterización de AF §4.2 (L2459): computeStandings. Valores calculados a mano.
// Solo describe el comportamiento ACTUAL del prototipo (desempate lexicográfico, sin abandono).
import { makeTournament } from '../tools/synthetic.mjs';

export function suite(M, test, assert) {
  const BYE = M.BYE;

  const jug = (id, name, extra = {}) => ({ id, name, club: '', nacion: 'Alemania', baja: false, lista: {}, ...extra });
  const cuatro = () => [jug('p1', 'A'), jug('p2', 'B'), jug('p3', 'C'), jug('p4', 'D')];
  const mesa = (a, b, res, x = {}) => ({ a, b, res, ...x });
  const torneo = (players, rondas, settings = {}) => {
    const s = makeTournament(players);
    s.settings = { ...s.settings, ...settings };
    s.rounds = rondas.map(matches => ({ matches, locks: [] }));
    return s;
  };
  const resumen = st => st.map(x => [x.id, x.rank, x.pts]);

  test('sin rondas: todos a 0, orden alfabético', () => {
    const st = M.computeStandings(torneo(cuatro(), []));
    assert.deepEqual(resumen(st), [['p1', 1, 0], ['p2', 2, 0], ['p3', 3, 0], ['p4', 4, 0]]);
  });

  test('victoria 3, empate 1, derrota 0; dados a favor/contra y diferencia', () => {
    const s = torneo(cuatro(), [[mesa('p1', 'p2', 'A', { da: 5, db: 2 }), mesa('p3', 'p4', 'E', { da: 3, db: 3 })]]);
    const st = M.computeStandings(s);
    assert.deepEqual(resumen(st), [['p1', 1, 3], ['p3', 2, 1], ['p4', 3, 1], ['p2', 4, 0]]);
    const p1 = st[0], p2 = st[3];
    assert.deepEqual([p1.w, p1.d, p1.l, p1.favor, p1.contra, p1.diff], [1, 0, 0, 5, 2, 3]);
    assert.deepEqual([p2.w, p2.d, p2.l, p2.favor, p2.contra, p2.diff], [0, 0, 1, 2, 5, -3]);
    assert.deepEqual(p1.beat, ['p2']);
  });

  test('objetivo secundario suma ptsSec (+1) a quien lo marca', () => {
    const s = torneo(cuatro(), [[mesa('p1', 'p2', 'A', { sa: true, sb: true })]]);
    const st = Object.fromEntries(M.computeStandings(s).map(x => [x.id, x]));
    assert.equal(st.p1.pts, 4);
    assert.equal(st.p2.pts, 1);
    assert.equal(st.p1.sec, 1);
    assert.equal(st.p2.sec, 1);
  });

  test('BYE: byePts, byes++ y no cuenta victoria ni dados', () => {
    const s = torneo(cuatro(), [[mesa('p1', BYE, 'A', { da: 9 })]]);
    const p1 = M.computeStandings(s).find(x => x.id === 'p1');
    assert.deepEqual([p1.pts, p1.byes, p1.w, p1.favor, p1.contra], [3, 1, 0, 0, 0]);
  });

  test('puntos configurables (ptsWin, ptsDraw, ptsLoss, byePts)', () => {
    const s = torneo(cuatro(), [[mesa('p1', 'p2', 'A'), mesa('p3', 'p4', 'E')], [mesa('p1', BYE, '')]],
      { ptsWin: 5, ptsDraw: 2, ptsLoss: 1, byePts: 4 });
    const pts = Object.fromEntries(M.computeStandings(s).map(x => [x.id, x.pts]));
    assert.deepEqual(pts, { p1: 9, p2: 1, p3: 2, p4: 2 });
  });

  test('estadísticas de bajas, oficiales, blindados y FUBAR (propias y sufridas)', () => {
    const s = torneo(cuatro(), [[mesa('p1', 'p2', 'A', { oa: 2, ob: 1, ba: 3, bb: 0, fa: 1, fb: 4 })]]);
    const st = Object.fromEntries(M.computeStandings(s).map(x => [x.id, x]));
    assert.deepEqual([st.p1.ofi, st.p1.bli, st.p1.fub, st.p1.ofiSuf, st.p1.bliSuf], [2, 3, 1, 1, 0]);
    assert.deepEqual([st.p2.ofi, st.p2.bli, st.p2.fub, st.p2.ofiSuf, st.p2.bliSuf], [1, 0, 4, 2, 3]);
  });

  test('H14: una mesa SIN resultado ya suma dados, secundario y estadísticas', () => {
    const s = torneo(cuatro(), [[mesa('p1', 'p2', '', { da: 4, db: 1, sa: true, oa: 2 })]]);
    const st = Object.fromEntries(M.computeStandings(s).map(x => [x.id, x]));
    assert.deepEqual([st.p1.favor, st.p1.contra, st.p1.sec, st.p1.pts, st.p1.ofi, st.p1.w], [4, 1, 1, 1, 2, 0]);
    assert.deepEqual([st.p2.favor, st.p2.contra, st.p2.pts], [1, 4, 0]);
  });

  test('coef: Σ N / posición (1.ª pasada) de cada rival vencido; empate a coef se rompe por nombre', () => {
    // N=4. R1: p1>p2, p3>p4. R2: p1>p3, p2>p4.
    const s = torneo(cuatro(), [
      [mesa('p1', 'p2', 'A'), mesa('p3', 'p4', 'A')],
      [mesa('p1', 'p3', 'A'), mesa('p2', 'p4', 'A')],
    ]);
    const st = M.computeStandings(s);
    const coef = Object.fromEntries(st.map(x => [x.id, x.coef]));
    assert.ok(Math.abs(coef.p1 - (4 / 2 + 4 / 3)) < 1e-12);
    assert.equal(coef.p2, 1);
    assert.equal(coef.p3, 1);
    assert.equal(coef.p4, 0);
    assert.deepEqual(resumen(st), [['p1', 1, 6], ['p2', 2, 3], ['p3', 3, 3], ['p4', 4, 0]]);
  });

  test('coef decide cuando coinciden puntos y diferencia (invierte el orden alfabético)', () => {
    // Todos 3 pts, diff 0. 1.ª pasada por nombre: p1=1,p2=2,p3=3,p4=4.
    // R1: p1>p2, p3>p4. R2: p4>p1, p2>p3.
    const s = torneo(cuatro(), [
      [mesa('p1', 'p2', 'A'), mesa('p3', 'p4', 'A')],
      [mesa('p4', 'p1', 'A'), mesa('p2', 'p3', 'A')],
    ]);
    const st = M.computeStandings(s);
    const coef = Object.fromEntries(st.map(x => [x.id, x.coef]));
    assert.equal(coef.p4, 4 / 1);
    assert.equal(coef.p1, 4 / 2);
    assert.ok(Math.abs(coef.p2 - 4 / 3) < 1e-12);
    assert.equal(coef.p3, 4 / 4);
    assert.deepEqual(st.map(x => x.id), ['p4', 'p1', 'p2', 'p3']);
  });

  test('la diferencia de dados prima sobre el coef', () => {
    const s = torneo(cuatro(), [[mesa('p1', 'p2', 'A', { da: 1, db: 0 }), mesa('p3', 'p4', 'A', { da: 9, db: 0 })]]);
    assert.deepEqual(M.computeStandings(s).map(x => x.id), ['p3', 'p1', 'p2', 'p4']);
  });

  test('las bajas siguen en la clasificación y conservan sus puntos', () => {
    const ps = [jug('p1', 'A'), jug('p2', 'B', { baja: true })];
    const s = torneo(ps, [[mesa('p1', 'p2', 'B')]]);
    const st = M.computeStandings(s);
    assert.deepEqual(st.map(x => [x.id, x.baja, x.pts]), [['p2', true, 3], ['p1', false, 0]]);
  });

  test('nación desconocida se conserva tal cual, sin bando ni bandera; las conocidas se normalizan', () => {
    const ps = [jug('p1', 'A', { nacion: 'Marte' }), jug('p2', 'B', { nacion: 'eeuu' })];
    const st = Object.fromEntries(M.computeStandings(torneo(ps, [])).map(x => [x.id, x]));
    assert.deepEqual([st.p1.nacion, st.p1.bando, st.p1.flag], ['Marte', '', '']);
    assert.deepEqual([st.p2.nacion, st.p2.bando], ['USA', M.bandoOf('USA')]);
  });

  test('mesa con jugador inexistente se ignora sin fallar', () => {
    const s = torneo(cuatro(), [[mesa('p1', 'zz', 'A'), mesa('zz', BYE, '')]]);
    assert.deepEqual(M.computeStandings(s).map(x => x.pts), [0, 0, 0, 0]);
  });
}
