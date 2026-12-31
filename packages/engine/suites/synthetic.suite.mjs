import { mulberry32, makePlayers, makeTournament } from '../tools/synthetic.mjs';

export function suite(M, test, assert) {
  test('rng: misma semilla, misma secuencia; distinta semilla, distinta', () => {
    const a = mulberry32(42), b = mulberry32(42), c = mulberry32(43);
    const sa = Array.from({ length: 5 }, a), sb = Array.from({ length: 5 }, b), sc = Array.from({ length: 5 }, c);
    assert.deepEqual(sa, sb);
    assert.notDeepEqual(sa, sc);
    assert.ok(sa.every(x => x >= 0 && x < 1));
  });

  test('makePlayers: n jugadores con forma del prototipo, ids únicos y datos inventados', () => {
    const ps = makePlayers(16, mulberry32(1));
    assert.equal(ps.length, 16);
    assert.equal(new Set(ps.map(p => p.id)).size, 16);
    assert.equal(new Set(ps.map(p => M._norm(p.name))).size, 16, 'nombres únicos tras normalizar');
    for (const p of ps) {
      assert.ok(p.name && p.club !== undefined);
      assert.equal(p.baja, false);
      assert.ok(M.matchNation(p.nacion), `nación reconocida: ${p.nacion}`);
      assert.equal(Object.keys(p.lista).length, 10);
    }
  });

  test('makePlayers: determinista con la misma semilla', () => {
    assert.deepEqual(makePlayers(8, mulberry32(7)), makePlayers(8, mulberry32(7)));
  });

  test('makeTournament: sirve al motor del prototipo', () => {
    const s = makeTournament(makePlayers(6, mulberry32(3)));
    assert.deepEqual(s.settings, { ptsWin: 3, ptsDraw: 1, ptsLoss: 0, ptsSec: 1, byePts: 3, avoidClubLater: false });
    assert.deepEqual(s.rounds, []);
    const st = M.computeStandings(s);
    assert.equal(st.length, 6);
  });
}
